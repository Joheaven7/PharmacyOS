import { PaymentMethod, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AppError } from '../middleware/errorHandler';
import { InventoryService } from './inventoryService';
import { CompleteSaleInput } from '../validators/salesValidators';
import { logger } from '../utils/logger';
import { prisma } from '../lib/prisma';

export class SaleService {
  private static async generateSaleNumber(organizationId: string): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `SALE-${year}-`;

    const lastSale = await prisma.sale.findFirst({
      where: {
        organizationId,
        saleNumber: { startsWith: prefix },
      },
      orderBy: { createdAt: 'desc' },
      select: { saleNumber: true },
    });

    if (!lastSale) {
      return `${prefix}00001`;
    }

    const lastNumStr = lastSale.saleNumber.replace(prefix, '');
    const lastNum = parseInt(lastNumStr, 10);
    const nextNum = isNaN(lastNum) ? 1 : lastNum + 1;

    return `${prefix}${String(nextNum).padStart(5, '0')}`;
  }

  static async completeSale(organizationId: string, cashierId: string, input: CompleteSaleInput) {
    const saleId = randomUUID();
    const saleNumber = await this.generateSaleNumber(organizationId);

    // Atomic database transaction executing FEFO deductions, SaleItems, and Sale record creation
    const saleResult = await prisma.$transaction(async (tx) => {
      let subtotalSum = 0;
      const saleItemsToCreate: {
        medicineId: string;
        batchId: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }[] = [];

      for (const item of input.items) {
        // Execute FEFO stock deduction in transaction with immutable saleId
        const allocations = await InventoryService.deductStockFEFOInTransaction(
          tx,
          organizationId,
          cashierId,
          item.medicineId,
          item.quantity,
          'SALE',
          saleId, // DIRECT REFERENCE: Immutable link established upon creation (TD-06)
          `POS Sale ${saleNumber}`
        );

        for (const alloc of allocations) {
          const lineSubtotal = alloc.quantityToDeduct * alloc.sellingPrice;
          subtotalSum += lineSubtotal;

          saleItemsToCreate.push({
            medicineId: item.medicineId,
            batchId: alloc.batchId,
            quantity: alloc.quantityToDeduct,
            unitPrice: alloc.sellingPrice,
            subtotal: lineSubtotal,
          });
        }
      }

      const discount = input.discount || 0;
      const total = Math.max(0, subtotalSum - discount);

      // Create Sale Header with pre-generated UUID
      const sale = await tx.sale.create({
        data: {
          id: saleId,
          organizationId,
          saleNumber,
          cashierId,
          subtotal: subtotalSum,
          discount,
          total,
          paymentMethod: input.paymentMethod as PaymentMethod,
          status: 'COMPLETED',
        },
        include: {
          organization: true,
          cashier: { select: { id: true, fullName: true, username: true } },
        },
      });

      // Create Sale Items linked to created Sale
      const createdSaleItems = [];
      for (const sItem of saleItemsToCreate) {
        const itemCreated = await tx.saleItem.create({
          data: {
            saleId: sale.id,
            medicineId: sItem.medicineId,
            batchId: sItem.batchId,
            quantity: sItem.quantity,
            unitPrice: sItem.unitPrice,
            subtotal: sItem.subtotal,
          },
          include: {
            medicine: { select: { id: true, name: true, strength: true, dosageForm: true, barcode: true, unit: true } },
            batch: { select: { id: true, batchNumber: true, expiryDate: true } },
          },
        });
        createdSaleItems.push(itemCreated);
      }

      // Record Audit Log
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: cashierId,
          action: 'POS_SALE_COMPLETED',
          entity: 'Sale',
          entityId: sale.id,
          metadata: {
            saleNumber: sale.saleNumber,
            total: sale.total,
            paymentMethod: sale.paymentMethod,
            itemCount: input.items.length,
          },
        },
      });

      return {
        ...sale,
        items: createdSaleItems,
      };
    });

    logger.info(`POS Sale Completed: ${saleNumber} [Total: $${saleResult.total}]`);

    return saleResult;
  }

  static async listSales(
    organizationId: string,
    options?: {
      page?: number;
      limit?: number;
      search?: string;
      paymentMethod?: string;
      startDate?: string;
      endDate?: string;
    }
  ) {
    const where: Prisma.SaleWhereInput = { organizationId };

    if (options?.search?.trim()) {
      const search = options.search.trim();
      where.OR = [
        { saleNumber: { contains: search, mode: 'insensitive' } },
        { cashier: { OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { username: { contains: search, mode: 'insensitive' } },
        ] } },
      ];
    }

    if (options?.paymentMethod && ['CASH', 'CARD', 'DIGITAL'].includes(options.paymentMethod.toUpperCase())) {
      where.paymentMethod = options.paymentMethod.toUpperCase() as PaymentMethod;
    }

    if (options?.startDate || options?.endDate) {
      const createdAt: Prisma.DateTimeFilter = {};
      if (options.startDate) {
        const start = new Date(`${options.startDate}T00:00:00.000Z`);
        if (!Number.isNaN(start.getTime())) createdAt.gte = start;
      }
      if (options.endDate) {
        const end = new Date(`${options.endDate}T23:59:59.999Z`);
        if (!Number.isNaN(end.getTime())) createdAt.lte = end;
      }
      if (createdAt.gte || createdAt.lte) where.createdAt = createdAt;
    }

    if (!options) {
      return prisma.sale.findMany({
        where,
        include: {
          cashier: { select: { id: true, fullName: true, username: true } },
          items: {
            include: {
              medicine: { select: { id: true, name: true, barcode: true } },
              batch: { select: { id: true, batchNumber: true, expiryDate: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const [sales, total, aggregate] = await prisma.$transaction([
      prisma.sale.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
      include: {
        cashier: { select: { id: true, fullName: true, username: true } },
        items: {
          include: {
            medicine: { select: { id: true, name: true, barcode: true } },
            batch: { select: { id: true, batchNumber: true, expiryDate: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      }),
      prisma.sale.count({ where }),
      prisma.sale.aggregate({
        where,
        _sum: { total: true },
        _count: { _all: true },
      }),
    ]);

    return {
      sales,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalRevenue: aggregate._sum.total ? Number(aggregate._sum.total) : 0,
        totalSales: aggregate._count._all,
      },
    };
  }

  static async getSaleById(organizationId: string, id: string) {
    const sale = await prisma.sale.findFirst({
      where: { id, organizationId },
      include: {
        organization: true,
        cashier: { select: { id: true, fullName: true, username: true } },
        items: {
          include: {
            medicine: { select: { id: true, name: true, strength: true, dosageForm: true, barcode: true, unit: true } },
            batch: { select: { id: true, batchNumber: true, expiryDate: true } },
          },
        },
      },
    });

    if (!sale) {
      throw new AppError('Sale transaction record not found.', 404);
    }

    return sale;
  }
}

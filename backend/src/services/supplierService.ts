import { Prisma } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';
import { CreateSupplierInput, UpdateSupplierInput } from '../validators/purchasingValidators';
import { prisma } from '../lib/prisma';

export class SupplierService {
  static async listSuppliers(organizationId: string, search?: string) {
    const where: Prisma.SupplierWhereInput = {
      organizationId,
      active: true,
    };

    if (search && search.trim().length > 0) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { contactPerson: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    return prisma.supplier.findMany({
      where,
      include: {
        purchases: {
          select: { id: true, invoiceNumber: true, total: true, purchaseDate: true, status: true },
          orderBy: { purchaseDate: 'desc' },
          take: 5,
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  static async createSupplier(organizationId: string, input: CreateSupplierInput) {
    const existing = await prisma.supplier.findUnique({
      where: {
        organizationId_name: {
          organizationId,
          name: input.name,
        },
      },
    });

    if (existing) {
      throw new AppError(`Supplier '${input.name}' already exists.`, 409);
    }

    return prisma.supplier.create({
      data: {
        organizationId,
        name: input.name,
        contactPerson: input.contactPerson,
        phone: input.phone,
        email: input.email,
        address: input.address,
        notes: input.notes,
        active: true,
      },
    });
  }

  static async updateSupplier(organizationId: string, id: string, input: UpdateSupplierInput) {
    const existing = await prisma.supplier.findFirst({
      where: { id, organizationId },
    });

    if (!existing) {
      throw new AppError('Supplier not found.', 404);
    }

    if (input.name && input.name !== existing.name) {
      const duplicate = await prisma.supplier.findUnique({
        where: {
          organizationId_name: {
            organizationId,
            name: input.name,
          },
        },
      });

      if (duplicate && duplicate.id !== id) {
        throw new AppError(`Supplier name '${input.name}' is already in use.`, 409);
      }
    }

    return prisma.supplier.update({
      where: { id },
      data: {
        ...input,
      },
    });
  }

  static async deactivateSupplier(organizationId: string, id: string) {
    const existing = await prisma.supplier.findFirst({
      where: { id, organizationId },
    });

    if (!existing) {
      throw new AppError('Supplier not found.', 404);
    }

    return prisma.supplier.update({
      where: { id },
      data: {
        active: false,
      },
    });
  }

  static async getSupplierById(organizationId: string, id: string) {
    const supplier = await prisma.supplier.findFirst({
      where: { id, organizationId },
      include: {
        purchases: {
          orderBy: { purchaseDate: 'desc' },
        },
      },
    });

    if (!supplier) {
      throw new AppError('Supplier not found.', 404);
    }

    return supplier;
  }

  static async getSupplierBalanceSummary(organizationId: string, supplierId: string) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, organizationId },
    });

    if (!supplier) {
      throw new AppError('Supplier not found.', 404);
    }

    const purchases = await prisma.purchase.findMany({
      where: {
        organizationId,
        supplierId,
        status: { not: 'CANCELLED' },
      },
      select: {
        id: true,
        invoiceNumber: true,
        purchaseDate: true,
        total: true,
        paidAmount: true,
        status: true,
      } as any,
      orderBy: { purchaseDate: 'desc' },
    });

    const totalPurchased =
      Math.round(purchases.reduce((sum: number, p: any) => sum + Number(p.total), 0) * 100) / 100;
    const totalPaid =
      Math.round(purchases.reduce((sum: number, p: any) => sum + Number(p.paidAmount ?? 0), 0) * 100) / 100;
    const outstandingBalance = Math.max(0, Math.round((totalPurchased - totalPaid) * 100) / 100);

    return {
      supplier: { id: supplier.id, name: supplier.name },
      totalPurchased,
      totalPaid,
      outstandingBalance,
      purchaseCount: purchases.length,
      purchases,
    };
  }
}

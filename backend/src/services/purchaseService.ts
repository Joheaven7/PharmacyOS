import { Prisma, PurchaseStatus } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';
import { CreatePurchaseInput } from '../validators/purchasingValidators';
import { logger } from '../utils/logger';
import { prisma } from '../lib/prisma';
import { calculateWeightedAverageCost } from '../utils/pricing';

export class PurchaseService {
  /**
   * Phase 4.1: Two-Step Purchase Workflow
   * Step 1: Create Purchase Draft (No inventory changes, status = DRAFT)
   */
  static async createPurchaseDraft(
    organizationId: string,
    userId: string,
    input: CreatePurchaseInput
  ) {
    // 1. Verify supplier exists in organization
    const supplier = await prisma.supplier.findFirst({
      where: { id: input.supplierId, organizationId, active: true },
    });

    if (!supplier) {
      throw new AppError('Supplier not found or inactive.', 404);
    }

    // 2. Check duplicate invoice number per supplier
    const existingInvoice = await prisma.purchase.findUnique({
      where: {
        organizationId_supplierId_invoiceNumber: {
          organizationId,
          supplierId: input.supplierId,
          invoiceNumber: input.invoiceNumber,
        },
      },
    });

    if (existingInvoice) {
      throw new AppError(
        `Invoice number '${input.invoiceNumber}' already exists for supplier '${supplier.name}'.`,
        409
      );
    }

    // Calculate subtotal & total
    const subtotal = input.items.reduce((acc, item) => acc + item.quantity * item.purchasePrice, 0);
    const discount = input.discount || 0;
    const total = Math.max(0, subtotal - discount);

    // 3. Atomic Database Transaction: Create Header and Items as DRAFT without altering stock
    const purchaseResult = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.create({
        data: {
          organizationId,
          supplierId: input.supplierId,
          invoiceNumber: input.invoiceNumber,
          purchaseDate: new Date(input.purchaseDate || Date.now()),
          subtotal,
          discount,
          total,
          status: 'DRAFT',
          createdById: userId,
        },
      });

      const createdItems = [];

      for (const item of input.items) {
        const expiryDateObj = new Date(item.expiryDate);

        const purchaseItem = await tx.purchaseItem.create({
          data: {
            purchaseId: purchase.id,
            medicineId: item.medicineId,
            batchId: null, // Unallocated until received
            batchNumber: item.batchNumber,
            expiryDate: expiryDateObj,
            quantity: item.quantity,
            purchasePrice: item.purchasePrice,
            sellingPrice: item.sellingPrice,
            subtotal: item.quantity * item.purchasePrice,
          },
        });

        createdItems.push(purchaseItem);
      }

      // Record Audit Log
      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'CREATE_PURCHASE_DRAFT',
          entity: 'Purchase',
          entityId: purchase.id,
          metadata: {
            invoiceNumber: purchase.invoiceNumber,
            supplierName: supplier.name,
            total,
            itemCount: input.items.length,
          },
        },
      });

      return { purchase, items: createdItems };
    });

    logger.info(`Purchase draft created: Invoice ${input.invoiceNumber} from ${supplier.name} (Total: $${total})`);

    return purchaseResult;
  }

  /**
   * Phase 4.1: Two-Step Purchase Workflow
   * Step 2: Receive Stock for a Draft Purchase Order
   * Transitions status to COMPLETED, creates/updates batches with WAC, and writes immutable StockMovements.
   */
  static async receivePurchase(
    organizationId: string,
    userId: string,
    purchaseId: string
  ) {
    const purchase = await prisma.purchase.findFirst({
      where: { id: purchaseId, organizationId },
      include: {
        supplier: true,
        items: true,
      },
    });

    if (!purchase) {
      throw new AppError('Purchase record not found.', 404);
    }

    if (purchase.status === 'COMPLETED') {
      throw new AppError('Purchase order has already been received into stock.', 400);
    }

    if (purchase.status === 'CANCELLED') {
      throw new AppError('Cannot receive a cancelled purchase order.', 400);
    }

    const receiveResult = await prisma.$transaction(async (tx) => {
      const updatedItems = [];

      for (const item of purchase.items) {
        const itemPurchasePrice = Number(item.purchasePrice);
        const itemSellingPrice = Number(item.sellingPrice);

        // A. Find existing batch or create new
        let batch = await tx.batch.findUnique({
          where: {
            organizationId_medicineId_batchNumber: {
              organizationId,
              medicineId: item.medicineId,
              batchNumber: item.batchNumber,
            },
          },
        });

        if (batch) {
          // Calculate Weighted Average Cost (WAC) to preserve historical cost basis (TD-14)
          const weightedCost = calculateWeightedAverageCost(
            batch.quantity,
            Number(batch.purchasePrice),
            item.quantity,
            itemPurchasePrice
          );

          batch = await tx.batch.update({
            where: { id: batch.id },
            data: {
              quantity: { increment: item.quantity },
              purchasePrice: weightedCost,
              sellingPrice: itemSellingPrice,
              supplierId: purchase.supplierId,
              status: 'ACTIVE',
            },
          });
        } else {
          batch = await tx.batch.create({
            data: {
              organizationId,
              medicineId: item.medicineId,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate,
              quantity: item.quantity,
              purchasePrice: itemPurchasePrice,
              sellingPrice: itemSellingPrice,
              supplierId: purchase.supplierId,
              status: 'ACTIVE',
            },
          });
        }

        // B. Update PurchaseItem with batchId
        const updatedItem = await tx.purchaseItem.update({
          where: { id: item.id },
          data: { batchId: batch.id },
        });
        updatedItems.push(updatedItem);

        // C. CRITICAL INVENTORY RULE: Write immutable StockMovement
        await tx.stockMovement.create({
          data: {
            organizationId,
            medicineId: item.medicineId,
            batchId: batch.id,
            type: 'PURCHASE',
            quantity: item.quantity,
            referenceType: 'PURCHASE_RECEIVE',
            referenceId: purchase.id,
            reason: `Purchase Invoice ${purchase.invoiceNumber} received from ${purchase.supplier.name}`,
            userId,
          },
        });
      }

      // D. Update Purchase Status to COMPLETED
      const completedPurchase = await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: 'COMPLETED' },
      });

      // E. Record Audit Log
      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'RECEIVE_PURCHASE_ORDER',
          entity: 'Purchase',
          entityId: purchase.id,
          metadata: {
            invoiceNumber: purchase.invoiceNumber,
            supplierName: purchase.supplier.name,
            total: purchase.total,
            itemCount: purchase.items.length,
          },
        },
      });

      return { purchase: completedPurchase, items: updatedItems };
    });

    logger.info(`Purchase order received: Invoice ${purchase.invoiceNumber} from ${purchase.supplier.name}`);

    return receiveResult;
  }

  /**
   * Cancel a Draft Purchase Order
   * Cannot cancel already COMPLETED purchases (reversals/returns required).
   */
  static async cancelPurchase(
    organizationId: string,
    userId: string,
    purchaseId: string,
    reason?: string
  ) {
    const purchase = await prisma.purchase.findFirst({
      where: { id: purchaseId, organizationId },
      include: { supplier: true },
    });

    if (!purchase) {
      throw new AppError('Purchase record not found.', 404);
    }

    if (purchase.status === 'COMPLETED') {
      throw new AppError('Cannot cancel an already completed purchase order. Use supplier returns/adjustments.', 400);
    }

    if (purchase.status === 'CANCELLED') {
      throw new AppError('Purchase order is already cancelled.', 400);
    }

    const cancelledPurchase = await prisma.$transaction(async (tx) => {
      const updated = await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: 'CANCELLED' },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'CANCEL_PURCHASE_ORDER',
          entity: 'Purchase',
          entityId: purchase.id,
          metadata: {
            invoiceNumber: purchase.invoiceNumber,
            supplierName: purchase.supplier.name,
            reason: reason || 'Cancelled by user',
          },
        },
      });

      return updated;
    });

    logger.info(`Purchase order cancelled: Invoice ${purchase.invoiceNumber}`);

    return cancelledPurchase;
  }

  /**
   * Single-Step Receive Convenience Method (Draft + Receive in sequence)
   */
  static async createAndReceivePurchase(
    organizationId: string,
    userId: string,
    input: CreatePurchaseInput
  ) {
    const { purchase } = await this.createPurchaseDraft(organizationId, userId, input);
    return this.receivePurchase(organizationId, userId, purchase.id);
  }

  static async listPurchases(organizationId: string, status?: string) {
    const where: Prisma.PurchaseWhereInput = { organizationId };

    if (status && ['DRAFT', 'COMPLETED', 'CANCELLED'].includes(status.toUpperCase())) {
      where.status = status.toUpperCase() as PurchaseStatus;
    }

    return prisma.purchase.findMany({
      where,
      include: {
        supplier: { select: { id: true, name: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
        items: {
          include: {
            medicine: { select: { id: true, name: true, barcode: true } },
          },
        },
      },
      orderBy: { purchaseDate: 'desc' },
    });
  }

  static async getPurchaseById(organizationId: string, id: string) {
    const purchase = await prisma.purchase.findFirst({
      where: { id, organizationId },
      include: {
        supplier: true,
        createdBy: { select: { id: true, fullName: true, username: true } },
        items: {
          include: {
            medicine: { select: { id: true, name: true, barcode: true, unit: true } },
          },
        },
      },
    });

    if (!purchase) {
      throw new AppError('Purchase record not found.', 404);
    }

    return purchase;
  }
}

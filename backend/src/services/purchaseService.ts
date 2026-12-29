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

    if (status && ['DRAFT', 'SUBMITTED', 'PARTIALLY_RECEIVED', 'COMPLETED', 'CANCELLED'].includes(status.toUpperCase())) {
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

  /**
   * Milestone 4: Submit a Draft Purchase Order (DRAFT -> SUBMITTED, zero stock impact)
   */
  static async submitPurchase(organizationId: string, userId: string, purchaseId: string) {
    const purchase = await prisma.purchase.findFirst({
      where: { id: purchaseId, organizationId },
      include: { supplier: true },
    });

    if (!purchase) {
      throw new AppError('Purchase record not found.', 404);
    }

    if (purchase.status !== 'DRAFT') {
      throw new AppError(`Only DRAFT purchase orders can be submitted. Current status: ${purchase.status}.`, 400);
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: 'SUBMITTED' as any },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'SUBMIT_PURCHASE_ORDER',
          entity: 'Purchase',
          entityId: purchase.id,
          metadata: { invoiceNumber: purchase.invoiceNumber, supplierName: purchase.supplier.name },
        },
      });

      return updated;
    });
  }

  /**
   * Milestone 4: Partial Goods Receiving
   * Receives actual quantities per line item, prevents over-receiving, updates WAC,
   * writes immutable StockMovements, and transitions PO to PARTIALLY_RECEIVED or COMPLETED.
   */
  static async receivePurchasePartial(
    organizationId: string,
    userId: string,
    purchaseId: string,
    receivedLines: Array<{
      purchaseItemId: string;
      receivedQty: number;
      batchNumber?: string;
      expiryDate?: string;
      purchasePrice?: number;
      sellingPrice?: number;
    }>
  ) {
    if (!Array.isArray(receivedLines) || receivedLines.length === 0) {
      throw new AppError('At least one line item with received quantity is required.', 400);
    }

    const purchase = await prisma.purchase.findFirst({
      where: { id: purchaseId, organizationId },
      include: { supplier: true, items: true },
    });

    if (!purchase) {
      throw new AppError('Purchase record not found.', 404);
    }

    if (purchase.status === 'COMPLETED') {
      throw new AppError('Purchase order has already been fully received.', 400);
    }
    if (purchase.status === 'CANCELLED') {
      throw new AppError('Cannot receive a cancelled purchase order.', 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      for (const line of receivedLines) {
        const qty = Number(line.receivedQty);
        if (!Number.isInteger(qty) || qty <= 0) {
          throw new AppError('Received quantity must be a positive integer.', 400);
        }

        const item = purchase.items.find((i) => i.id === line.purchaseItemId);
        if (!item) {
          throw new AppError(`Purchase item '${line.purchaseItemId}' not found in this order.`, 404);
        }

        const alreadyReceived = Number((item as any).receivedQuantity ?? 0);
        const remaining = item.quantity - alreadyReceived;
        if (qty > remaining) {
          throw new AppError(
            `Cannot receive ${qty} units for batch '${item.batchNumber}'. Remaining expected: ${remaining}.`,
            400
          );
        }

        const targetBatchNumber = (line.batchNumber || item.batchNumber).trim().toUpperCase();
        const targetExpiry = line.expiryDate ? new Date(line.expiryDate) : item.expiryDate;
        const unitCost = line.purchasePrice !== undefined ? Number(line.purchasePrice) : Number(item.purchasePrice);
        const unitSell = line.sellingPrice !== undefined ? Number(line.sellingPrice) : Number(item.sellingPrice);

        let batch = await tx.batch.findUnique({
          where: {
            organizationId_medicineId_batchNumber: {
              organizationId,
              medicineId: item.medicineId,
              batchNumber: targetBatchNumber,
            },
          },
        });

        if (batch) {
          const weightedCost = calculateWeightedAverageCost(
            batch.quantity,
            Number(batch.purchasePrice),
            qty,
            unitCost
          );
          batch = await tx.batch.update({
            where: { id: batch.id },
            data: {
              quantity: { increment: qty },
              receivedQuantity: { increment: qty },
              purchasePrice: weightedCost,
              sellingPrice: unitSell,
              supplierId: purchase.supplierId,
              status: 'ACTIVE',
            } as any,
          });
        } else {
          batch = await tx.batch.create({
            data: {
              organizationId,
              medicineId: item.medicineId,
              batchNumber: targetBatchNumber,
              expiryDate: targetExpiry,
              receivedQuantity: qty,
              quantity: qty,
              purchasePrice: unitCost,
              sellingPrice: unitSell,
              supplierId: purchase.supplierId,
              status: 'ACTIVE',
            } as any,
          });
        }

        await tx.purchaseItem.update({
          where: { id: item.id },
          data: {
            batchId: batch.id,
            receivedQuantity: { increment: qty },
          } as any,
        });

        await tx.stockMovement.create({
          data: {
            organizationId,
            medicineId: item.medicineId,
            batchId: batch.id,
            type: 'PURCHASE',
            quantity: qty,
            referenceType: 'PURCHASE_PARTIAL_RECEIVE',
            referenceId: purchase.id,
            reason: `Partial receipt for PO ${purchase.invoiceNumber} from ${purchase.supplier.name}`,
            userId,
          },
        });
      }

      const refreshedItems = await tx.purchaseItem.findMany({ where: { purchaseId: purchase.id } });
      const allReceived = refreshedItems.every(
        (ri) => Number((ri as any).receivedQuantity ?? 0) >= ri.quantity
      );
      const nextStatus = allReceived ? 'COMPLETED' : 'PARTIALLY_RECEIVED';

      const updatedPurchase = await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: nextStatus as any },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: allReceived ? 'RECEIVE_PURCHASE_COMPLETE' : 'RECEIVE_PURCHASE_PARTIAL',
          entity: 'Purchase',
          entityId: purchase.id,
          metadata: {
            invoiceNumber: purchase.invoiceNumber,
            nextStatus,
            linesReceived: receivedLines.length,
          },
        },
      });

      return { purchase: updatedPurchase, items: refreshedItems };
    });

    return result;
  }

  /**
   * Milestone 4: Record Supplier Payment against a Purchase Order
   */
  static async recordSupplierPayment(
    organizationId: string,
    userId: string,
    purchaseId: string,
    input: { amount: number; paymentMethod?: string; reference?: string; notes?: string }
  ) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError('Payment amount must be greater than 0.', 400);
    }

    const method = (input.paymentMethod || 'CASH').toUpperCase();
    if (!['CASH', 'CARD', 'DIGITAL'].includes(method)) {
      throw new AppError('Payment method must be CASH, CARD, or DIGITAL.', 400);
    }

    const purchase = await prisma.purchase.findFirst({
      where: { id: purchaseId, organizationId },
      include: { supplier: true },
    });

    if (!purchase) {
      throw new AppError('Purchase record not found.', 404);
    }
    if (purchase.status === 'CANCELLED') {
      throw new AppError('Cannot record payment for a cancelled purchase order.', 400);
    }

    const totalAmount = Number(purchase.total);
    const currentPaid = Number((purchase as any).paidAmount ?? 0);
    const remaining = Math.round((totalAmount - currentPaid) * 100) / 100;

    if (amount > remaining + 0.001) {
      throw new AppError(
        `Payment amount (${amount}) exceeds remaining balance (${remaining}).`,
        400
      );
    }

    return prisma.$transaction(async (tx) => {
      const payment = await (tx as any).supplierPayment.create({
        data: {
          organizationId,
          supplierId: purchase.supplierId,
          purchaseId: purchase.id,
          amount,
          paymentMethod: method,
          reference: input.reference?.trim() || null,
          notes: input.notes?.trim() || null,
          paidById: userId,
        },
      });

      const updatedPurchase = await tx.purchase.update({
        where: { id: purchase.id },
        data: { paidAmount: { increment: amount } } as any,
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'SUPPLIER_PAYMENT_RECORDED',
          entity: 'SupplierPayment',
          entityId: payment.id,
          metadata: {
            purchaseId: purchase.id,
            invoiceNumber: purchase.invoiceNumber,
            supplierName: purchase.supplier.name,
            amount,
            paymentMethod: method,
          },
        },
      });

      return { payment, purchase: updatedPurchase };
    });
  }
}

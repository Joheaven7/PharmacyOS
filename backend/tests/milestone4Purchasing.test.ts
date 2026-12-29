import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PurchaseService } from '../src/services/purchaseService';
import { SupplierService } from '../src/services/supplierService';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Milestone 4: Purchasing & Suppliers Upgrades', () => {
  const orgId = 'org-1';
  const userId = 'user-1';
  const supplierId = 'sup-1';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('PO Submit Transition (DRAFT -> SUBMITTED)', () => {
    it('should transition DRAFT PO to SUBMITTED without changing inventory', async () => {
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: 'po-1',
        organizationId: orgId,
        invoiceNumber: 'PO-001',
        status: 'DRAFT',
        supplier: { name: 'MedSupply' },
      } as any);

      const mockTx = {
        purchase: { update: vi.fn().mockResolvedValue({ id: 'po-1', status: 'SUBMITTED' }) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const updated = await PurchaseService.submitPurchase(orgId, userId, 'po-1');
      expect(updated.status).toBe('SUBMITTED');
      expect(mockTx.auditLog.create).toHaveBeenCalled();
    });

    it('should reject submitting a non-DRAFT PO', async () => {
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: 'po-2',
        organizationId: orgId,
        status: 'COMPLETED',
        supplier: { name: 'MedSupply' },
      } as any);

      await expect(PurchaseService.submitPurchase(orgId, userId, 'po-2')).rejects.toThrow(
        /Only DRAFT purchase orders can be submitted/
      );
    });
  });

  describe('Partial Goods Receiving', () => {
    it('should transition to PARTIALLY_RECEIVED when only part of expected qty is received', async () => {
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: 'po-1',
        organizationId: orgId,
        supplierId,
        invoiceNumber: 'PO-001',
        status: 'SUBMITTED',
        supplier: { id: supplierId, name: 'MedSupply' },
        items: [
          {
            id: 'pi-1',
            medicineId: 'med-1',
            batchNumber: 'B100',
            expiryDate: new Date('2028-06-01'),
            quantity: 100,
            receivedQuantity: 0,
            purchasePrice: new Prisma.Decimal(5),
            sellingPrice: new Prisma.Decimal(10),
          },
        ],
      } as any);

      const movements: any[] = [];
      const mockTx = {
        batch: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'batch-1', batchNumber: 'B100', quantity: 40 }),
        },
        purchaseItem: {
          update: vi.fn().mockResolvedValue({}),
          findMany: vi.fn().mockResolvedValue([{ id: 'pi-1', quantity: 100, receivedQuantity: 40 }]),
        },
        stockMovement: {
          create: vi.fn().mockImplementation((args) => {
            movements.push(args.data);
            return Promise.resolve({ id: 'sm-1' });
          }),
        },
        purchase: {
          update: vi.fn().mockResolvedValue({ id: 'po-1', status: 'PARTIALLY_RECEIVED' }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const res = await PurchaseService.receivePurchasePartial(orgId, userId, 'po-1', [
        { purchaseItemId: 'pi-1', receivedQty: 40 },
      ]);

      expect(res.purchase.status).toBe('PARTIALLY_RECEIVED');
      expect(movements).toHaveLength(1);
      expect(movements[0].quantity).toBe(40);
    });

    it('should reject over-receiving beyond remaining expected quantity', async () => {
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: 'po-1',
        organizationId: orgId,
        supplierId,
        invoiceNumber: 'PO-001',
        status: 'PARTIALLY_RECEIVED',
        supplier: { id: supplierId, name: 'MedSupply' },
        items: [
          {
            id: 'pi-1',
            medicineId: 'med-1',
            batchNumber: 'B100',
            expiryDate: new Date('2028-06-01'),
            quantity: 100,
            receivedQuantity: 80,
            purchasePrice: new Prisma.Decimal(5),
            sellingPrice: new Prisma.Decimal(10),
          },
        ],
      } as any);

      await expect(
        PurchaseService.receivePurchasePartial(orgId, userId, 'po-1', [
          { purchaseItemId: 'pi-1', receivedQty: 25 },
        ])
      ).rejects.toThrow(/Remaining expected: 20/);
    });
  });

  describe('Supplier Payments & Balance Summary', () => {
    it('should record supplier payment and reject overpayment', async () => {
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: 'po-1',
        organizationId: orgId,
        supplierId,
        invoiceNumber: 'PO-001',
        status: 'COMPLETED',
        total: new Prisma.Decimal(500),
        paidAmount: new Prisma.Decimal(300),
        supplier: { name: 'MedSupply' },
      } as any);

      await expect(
        PurchaseService.recordSupplierPayment(orgId, userId, 'po-1', { amount: 250 })
      ).rejects.toThrow(/exceeds remaining balance \(200\)/);

      const mockTx = {
        supplierPayment: {
          create: vi.fn().mockResolvedValue({ id: 'pay-1', amount: 200 }),
        },
        purchase: {
          update: vi.fn().mockResolvedValue({ id: 'po-1', paidAmount: 500 }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const res = await PurchaseService.recordSupplierPayment(orgId, userId, 'po-1', {
        amount: 200,
        paymentMethod: 'CARD',
        reference: 'TXN-99',
      });
      expect(res.payment.amount).toBe(200);
      expect(mockTx.purchase.update).toHaveBeenCalled();
    });

    it('should calculate supplier outstanding balance accurately', async () => {
      vi.spyOn(prisma.supplier, 'findFirst').mockResolvedValue({
        id: supplierId,
        organizationId: orgId,
        name: 'MedSupply',
      } as any);

      vi.spyOn(prisma.purchase, 'findMany').mockResolvedValue([
        { id: 'po-1', total: new Prisma.Decimal(1000), paidAmount: new Prisma.Decimal(400), status: 'COMPLETED' },
        { id: 'po-2', total: new Prisma.Decimal(500), paidAmount: new Prisma.Decimal(500), status: 'COMPLETED' },
      ] as any);

      const summary = await SupplierService.getSupplierBalanceSummary(orgId, supplierId);
      expect(summary.totalPurchased).toBe(1500);
      expect(summary.totalPaid).toBe(900);
      expect(summary.outstandingBalance).toBe(600);
    });
  });
});

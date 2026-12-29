import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InventoryService } from '../src/services/inventoryService';
import { InventoryValidators } from '../src/validators/inventoryValidators';
import { MedicineValidators } from '../src/validators/medicineValidators';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Milestone 3: Inventory & FEFO Upgrades', () => {
  const orgId = 'org-1';
  const userId = 'user-1';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Validators', () => {
    it('should validate medicine description, prescriptionRequired, and reorderLevel', () => {
      const valid = MedicineValidators.validateCreateMedicine({
        name: 'Amoxicillin',
        description: 'Broad-spectrum antibiotic',
        prescriptionRequired: true,
        reorderLevel: 25,
      });
      expect(valid.description).toBe('Broad-spectrum antibiotic');
      expect(valid.prescriptionRequired).toBe(true);
      expect(valid.reorderLevel).toBe(25);

      expect(() =>
        MedicineValidators.validateCreateMedicine({ name: 'Bad', reorderLevel: -5 })
      ).toThrow(/non-negative integer/);
    });

    it('should reject manufacturing date >= expiry date when receiving stock', () => {
      expect(() =>
        InventoryValidators.validateReceiveStock({
          medicineId: 'med-1',
          batchNumber: 'B1',
          manufacturingDate: '2029-01-01',
          expiryDate: '2028-01-01',
          quantity: 10,
          purchasePrice: 5,
          sellingPrice: 10,
        })
      ).toThrow(/Manufacturing date must be earlier than expiry date/);
    });

    it('should validate physical count and batch status reason', () => {
      expect(() => InventoryValidators.validatePhysicalCount({ countedQuantity: -1 })).toThrow(
        /non-negative integer/
      );
      expect(() => InventoryValidators.validateBatchStatusAction({ reason: '   ' })).toThrow(
        /reason is required/
      );
      expect(InventoryValidators.validatePhysicalCount({ countedQuantity: 42 }).countedQuantity).toBe(42);
    });
  });

  describe('Quarantine & Recall Blocking', () => {
    it('should mark batch QUARANTINED and record audit log', async () => {
      vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({
        id: 'b-1',
        batchNumber: 'B001',
        organizationId: orgId,
        status: 'ACTIVE',
        quantity: 30,
      } as any);

      const mockTx = {
        batch: {
          update: vi.fn().mockResolvedValue({ id: 'b-1', batchNumber: 'B001', status: 'QUARANTINED' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({}),
        },
      };
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const result = await InventoryService.setBatchBlockedStatus(
        orgId,
        userId,
        'b-1',
        'QUARANTINED',
        'Broken seal observed during inspection'
      );

      expect(result.status).toBe('QUARANTINED');
      expect(mockTx.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'BATCH_QUARANTINED' }),
        })
      );
    });

    it('should mark batch RECALLED and reject redundant recall', async () => {
      vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({
        id: 'b-2',
        batchNumber: 'B002',
        organizationId: orgId,
        status: 'RECALLED',
        quantity: 50,
      } as any);

      await expect(
        InventoryService.setBatchBlockedStatus(orgId, userId, 'b-2', 'RECALLED', 'Manufacturer recall')
      ).rejects.toThrow(/already RECALLED/);
    });
  });

  describe('Physical Stock Count Reconciliation', () => {
    it('should create ADJUSTMENT_OUT StockMovement when physical count < system quantity', async () => {
      vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({
        id: 'b-1',
        medicineId: 'med-1',
        batchNumber: 'B001',
        organizationId: orgId,
        quantity: 100,
      } as any);

      const mockTx = {
        batch: {
          update: vi.fn().mockResolvedValue({ id: 'b-1', quantity: 94 }),
        },
        stockMovement: {
          create: vi.fn().mockResolvedValue({ id: 'sm-1', type: 'ADJUSTMENT_OUT', quantity: -6 }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({}),
        },
      };
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const res = await InventoryService.recordPhysicalCount(orgId, userId, 'b-1', {
        countedQuantity: 94,
        reason: 'Quarterly physical count',
      });

      expect(res.variance).toBe(-6);
      expect(mockTx.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'ADJUSTMENT_OUT',
            quantity: -6,
            referenceType: 'PHYSICAL_COUNT',
          }),
        })
      );
    });

    it('should skip stock mutation when physical count matches system quantity', async () => {
      vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({
        id: 'b-1',
        medicineId: 'med-1',
        batchNumber: 'B001',
        organizationId: orgId,
        quantity: 50,
      } as any);
      const auditSpy = vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

      const res = await InventoryService.recordPhysicalCount(orgId, userId, 'b-1', {
        countedQuantity: 50,
      });

      expect(res.variance).toBe(0);
      expect(res.movement).toBeNull();
      expect(auditSpy).toHaveBeenCalled();
    });
  });

  describe('Expiry Overview (Configurable Window)', () => {
    it('should categorize expired, expiring soon, and blocked batches with cost value', async () => {
      const now = Date.now();
      const day = 86400000;

      vi.spyOn(prisma.batch, 'findMany').mockResolvedValue([
        {
          id: 'b-exp',
          medicineId: 'm-1',
          batchNumber: 'EXP1',
          quantity: 10,
          expiryDate: new Date(now - 5 * day),
          purchasePrice: new Prisma.Decimal(4),
          sellingPrice: new Prisma.Decimal(8),
          status: 'ACTIVE',
          medicine: { id: 'm-1', name: 'Med A', genericName: null, barcode: null, unit: 'BOX' },
        },
        {
          id: 'b-soon',
          medicineId: 'm-1',
          batchNumber: 'SOON1',
          quantity: 20,
          expiryDate: new Date(now + 15 * day),
          purchasePrice: new Prisma.Decimal(5),
          sellingPrice: new Prisma.Decimal(10),
          status: 'ACTIVE',
          medicine: { id: 'm-1', name: 'Med A', genericName: null, barcode: null, unit: 'BOX' },
        },
        {
          id: 'b-quar',
          medicineId: 'm-2',
          batchNumber: 'QUAR1',
          quantity: 5,
          expiryDate: new Date(now + 200 * day),
          purchasePrice: new Prisma.Decimal(10),
          sellingPrice: new Prisma.Decimal(20),
          status: 'QUARANTINED',
          medicine: { id: 'm-2', name: 'Med B', genericName: null, barcode: null, unit: 'BOX' },
        },
      ] as any);

      const overview = await InventoryService.getExpiryOverview(orgId, 30);

      expect(overview.summary.expiredCount).toBe(1);
      expect(overview.summary.expiredValueAtCost).toBe(40);
      expect(overview.summary.expiringSoonCount).toBe(1);
      expect(overview.summary.expiringSoonValueAtCost).toBe(100);
      expect(overview.summary.blockedCount).toBe(1);
    });
  });
});

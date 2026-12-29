import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReturnService } from '../src/services/returnService';
import { ReturnsValidators } from '../src/validators/returnsValidators';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Milestone 6: Returns, Disposals & Supplier Returns', () => {
  const orgId = 'org-1';
  const userId = 'user-1';
  const supplierId = 'sup-1';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Supplier Return Validation & Processing', () => {
    it('should validate supplier return payload and reject invalid quantity or missing reason', () => {
      const valid = ReturnsValidators.validateSupplierReturn({
        supplierId,
        medicineId: 'med-1',
        batchId: 'batch-1',
        quantity: 5,
        reason: 'Near-expiry stock returned per agreement',
      });
      expect(valid.quantity).toBe(5);
      expect(valid.supplierId).toBe(supplierId);

      expect(() =>
        ReturnsValidators.validateSupplierReturn({
          supplierId,
          medicineId: 'med-1',
          batchId: 'batch-1',
          quantity: 0,
          reason: 'Zero qty',
        })
      ).toThrow(/positive integer/);

      expect(() =>
        ReturnsValidators.validateSupplierReturn({
          supplierId,
          medicineId: 'med-1',
          batchId: 'batch-1',
          quantity: 2,
          reason: '   ',
        })
      ).toThrow(/reason is required/);
    });

    it('should decrement batch, write SUPPLIER_RETURN StockMovement, and audit log atomically', async () => {
      vi.spyOn(prisma.supplier, 'findFirst').mockResolvedValue({
        id: supplierId,
        organizationId: orgId,
        name: 'EthioMed Distributors',
      } as any);

      vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({
        id: 'batch-1',
        organizationId: orgId,
        medicineId: 'med-1',
        batchNumber: 'B-SUP-1',
        quantity: 20,
        purchasePrice: new Prisma.Decimal(12),
      } as any);

      const mockTx = {
        batch: {
          update: vi.fn().mockResolvedValue({ id: 'batch-1', batchNumber: 'B-SUP-1', quantity: 14 }),
        },
        stockMovement: {
          create: vi.fn().mockResolvedValue({ id: 'sm-sup-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'al-sup-1' }),
        },
      };
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const res = await ReturnService.processSupplierReturn(orgId, userId, {
        supplierId,
        medicineId: 'med-1',
        batchId: 'batch-1',
        quantity: 6,
        reason: 'Damaged outer cartons on delivery',
      });

      expect(res.batch.quantity).toBe(14);
      expect(mockTx.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'ADJUSTMENT_OUT',
            quantity: -6,
            referenceType: 'SUPPLIER_RETURN',
            referenceId: supplierId,
          }),
        })
      );
      expect(mockTx.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'SUPPLIER_RETURN_PROCESSED' }),
        })
      );
    });

    it('should reject returning more units than available in the batch', async () => {
      vi.spyOn(prisma.supplier, 'findFirst').mockResolvedValue({
        id: supplierId,
        organizationId: orgId,
        name: 'EthioMed Distributors',
      } as any);

      vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({
        id: 'batch-1',
        organizationId: orgId,
        medicineId: 'med-1',
        batchNumber: 'B-SUP-1',
        quantity: 3,
      } as any);

      await expect(
        ReturnService.processSupplierReturn(orgId, userId, {
          supplierId,
          medicineId: 'med-1',
          batchId: 'batch-1',
          quantity: 5,
          reason: 'Exceeds stock',
        })
      ).rejects.toThrow(/Available in batch: 3/);
    });
  });
});

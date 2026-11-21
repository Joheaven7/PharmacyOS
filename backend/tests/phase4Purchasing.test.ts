import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PurchaseService } from '../src/services/purchaseService';
import { SupplierService } from '../src/services/supplierService';
import { PurchasingValidators } from '../src/validators/purchasingValidators';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Phase 4: Purchase Workflow & Supplier Management', () => {
  const orgId = 'org-pharmacy-1';
  const userId = 'user-manager-1';
  const supplierId = 'supplier-wholesaler-1';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('TD-07: Two-Step Purchase Workflow (Draft -> Received)', () => {
    it('should create a Purchase in DRAFT status with unallocated items and zero stock impact', async () => {
      // Mock supplier lookup
      vi.spyOn(prisma.supplier, 'findFirst').mockResolvedValue({
        id: supplierId,
        name: 'Abyssinia Pharmaceuticals',
        organizationId: orgId,
        active: true,
      } as any);

      // Mock duplicate invoice check
      vi.spyOn(prisma.purchase, 'findUnique').mockResolvedValue(null);

      const createdItems: any[] = [];
      const batchCreates: any[] = [];
      const stockMovements: any[] = [];

      const mockTx = {
        purchase: {
          create: vi.fn().mockImplementation((args) =>
            Promise.resolve({
              id: 'purchase-draft-101',
              status: args.data.status,
              ...args.data,
            })
          ),
        },
        purchaseItem: {
          create: vi.fn().mockImplementation((args) => {
            createdItems.push(args.data);
            return Promise.resolve({ id: 'pi-' + createdItems.length, ...args.data });
          }),
        },
        batch: {
          create: vi.fn().mockImplementation((args) => {
            batchCreates.push(args);
            return Promise.resolve({});
          }),
          update: vi.fn(),
        },
        stockMovement: {
          create: vi.fn().mockImplementation((args) => {
            stockMovements.push(args);
            return Promise.resolve({});
          }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'al-1' }),
        },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return callback(mockTx);
      });

      const result = await PurchaseService.createPurchaseDraft(orgId, userId, {
        supplierId,
        invoiceNumber: 'INV-2026-DRAFT-01',
        items: [
          {
            medicineId: 'med-amox-500',
            batchNumber: 'B-AMOX-2026',
            expiryDate: '2028-06-01',
            quantity: 200,
            purchasePrice: 4.0,
            sellingPrice: 8.0,
          },
        ],
      });

      // Assert draft state
      expect(result.purchase.status).toBe('DRAFT');
      expect(result.items).toHaveLength(1);
      expect(result.items[0].batchId).toBeNull(); // No batch linked yet!

      // CRITICAL INVARIANT: Zero stock changes on draft creation
      expect(batchCreates).toHaveLength(0);
      expect(mockTx.batch.update).not.toHaveBeenCalled();
      expect(stockMovements).toHaveLength(0);
    });

    it('should transition DRAFT to COMPLETED on receive, updating batches and writing stock movements', async () => {
      const draftPurchaseId = 'purchase-draft-101';

      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: draftPurchaseId,
        organizationId: orgId,
        supplierId,
        invoiceNumber: 'INV-2026-DRAFT-01',
        status: 'DRAFT',
        subtotal: new Prisma.Decimal(800),
        discount: new Prisma.Decimal(0),
        total: new Prisma.Decimal(800),
        supplier: { id: supplierId, name: 'Abyssinia Pharmaceuticals' },
        items: [
          {
            id: 'pi-1',
            purchaseId: draftPurchaseId,
            medicineId: 'med-amox-500',
            batchId: null,
            batchNumber: 'B-AMOX-2026',
            expiryDate: new Date('2028-06-01'),
            quantity: 200,
            purchasePrice: new Prisma.Decimal(4.0),
            sellingPrice: new Prisma.Decimal(8.0),
            subtotal: new Prisma.Decimal(800),
          },
        ],
      } as any);

      const movementsRecorded: any[] = [];
      const updatedBatches: any[] = [];
      const updatedPurchaseItems: any[] = [];

      const mockTx = {
        batch: {
          findUnique: vi.fn().mockResolvedValue(null), // New batch
          create: vi.fn().mockImplementation((args) => {
            const b = { id: 'batch-created-1', ...args.data };
            updatedBatches.push(b);
            return Promise.resolve(b);
          }),
          update: vi.fn(),
        },
        purchaseItem: {
          update: vi.fn().mockImplementation((args) => {
            updatedPurchaseItems.push(args);
            return Promise.resolve(args);
          }),
        },
        stockMovement: {
          create: vi.fn().mockImplementation((args) => {
            movementsRecorded.push(args.data);
            return Promise.resolve({ id: 'sm-1', ...args.data });
          }),
        },
        purchase: {
          update: vi.fn().mockImplementation((args) =>
            Promise.resolve({ id: draftPurchaseId, ...args.data })
          ),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'al-2' }),
        },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return callback(mockTx);
      });

      const receiveResult = await PurchaseService.receivePurchase(orgId, userId, draftPurchaseId);

      // Verify status updated to COMPLETED
      expect(receiveResult.purchase.status).toBe('COMPLETED');

      // Verify batch created
      expect(updatedBatches).toHaveLength(1);
      expect(updatedBatches[0].batchNumber).toBe('B-AMOX-2026');
      expect(updatedBatches[0].quantity).toBe(200);

      // Verify purchase item linked to batch
      expect(updatedPurchaseItems).toHaveLength(1);
      expect(updatedPurchaseItems[0].data.batchId).toBe('batch-created-1');

      // Verify immutable stock movement written
      expect(movementsRecorded).toHaveLength(1);
      expect(movementsRecorded[0].type).toBe('PURCHASE');
      expect(movementsRecorded[0].quantity).toBe(200);
      expect(movementsRecorded[0].referenceType).toBe('PURCHASE_RECEIVE');
      expect(movementsRecorded[0].referenceId).toBe(draftPurchaseId);
    });

    it('should reject double-receiving when a purchase order is already COMPLETED', async () => {
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValue({
        id: 'p-already-completed',
        organizationId: orgId,
        status: 'COMPLETED',
        supplier: { name: 'Supplier' },
        items: [],
      } as any);

      await expect(
        PurchaseService.receivePurchase(orgId, userId, 'p-already-completed')
      ).rejects.toThrow(/already been received into stock/);
    });

    it('should allow cancelling a DRAFT purchase but reject cancelling a COMPLETED purchase', async () => {
      // 1. Cancel DRAFT
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValueOnce({
        id: 'p-draft-cancel',
        organizationId: orgId,
        status: 'DRAFT',
        invoiceNumber: 'INV-001',
        supplier: { name: 'Supplier' },
      } as any);

      const mockTx = {
        purchase: {
          update: vi.fn().mockResolvedValue({ id: 'p-draft-cancel', status: 'CANCELLED' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({}),
        },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      const cancelled = await PurchaseService.cancelPurchase(orgId, userId, 'p-draft-cancel', 'Wrong quantities');
      expect(cancelled.status).toBe('CANCELLED');

      // 2. Reject cancelling COMPLETED
      vi.spyOn(prisma.purchase, 'findFirst').mockResolvedValueOnce({
        id: 'p-completed-no-cancel',
        organizationId: orgId,
        status: 'COMPLETED',
        invoiceNumber: 'INV-002',
        supplier: { name: 'Supplier' },
      } as any);

      await expect(
        PurchaseService.cancelPurchase(orgId, userId, 'p-completed-no-cancel')
      ).rejects.toThrow(/Cannot cancel an already completed purchase order/);
    });
  });

  describe('Supplier Management: Search, Update & Deactivate', () => {
    it('should search active suppliers by query string across fields', async () => {
      const findManySpy = vi.spyOn(prisma.supplier, 'findMany').mockResolvedValue([
        {
          id: 'sup-1',
          name: 'MedPharma Wholesale Ltd',
          contactPerson: 'Sarah Jenkins',
          phone: '+251911223344',
          email: 'sarah@medpharma.com',
          active: true,
          purchases: [],
        } as any,
      ]);

      const results = await SupplierService.listSuppliers(orgId, 'MedPharma');
      expect(results).toHaveLength(1);
      expect(findManySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizationId: orgId,
            active: true,
            OR: expect.arrayContaining([
              { name: { contains: 'MedPharma', mode: 'insensitive' } },
            ]),
          }),
        })
      );
    });

    it('should update supplier details and prevent duplicate name conflict', async () => {
      vi.spyOn(prisma.supplier, 'findFirst').mockResolvedValue({
        id: 'sup-1',
        organizationId: orgId,
        name: 'MedPharma Old',
      } as any);

      vi.spyOn(prisma.supplier, 'findUnique').mockResolvedValue({
        id: 'sup-other',
        organizationId: orgId,
        name: 'MedPharma Taken',
      } as any);

      // Conflicting name
      await expect(
        SupplierService.updateSupplier(orgId, 'sup-1', { name: 'MedPharma Taken' })
      ).rejects.toThrow(/already in use/);

      // Non-conflicting update
      vi.spyOn(prisma.supplier, 'findUnique').mockResolvedValue(null);
      vi.spyOn(prisma.supplier, 'update').mockResolvedValue({
        id: 'sup-1',
        name: 'MedPharma New',
        phone: '+251999888777',
      } as any);

      const updated = await SupplierService.updateSupplier(orgId, 'sup-1', {
        name: 'MedPharma New',
        phone: '+251999888777',
      });
      expect(updated.name).toBe('MedPharma New');
      expect(updated.phone).toBe('+251999888777');
    });

    it('should soft-deactivate supplier (active: false)', async () => {
      vi.spyOn(prisma.supplier, 'findFirst').mockResolvedValue({
        id: 'sup-1',
        organizationId: orgId,
        active: true,
      } as any);

      const updateSpy = vi.spyOn(prisma.supplier, 'update').mockResolvedValue({
        id: 'sup-1',
        active: false,
      } as any);

      const deactivated = await SupplierService.deactivateSupplier(orgId, 'sup-1');
      expect(deactivated.active).toBe(false);
      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: 'sup-1' },
        data: { active: false },
      });
    });

    it('should validate supplier update payload and reject invalid email', () => {
      expect(() =>
        PurchasingValidators.validateUpdateSupplier({ email: 'not-an-email' })
      ).toThrow(/Invalid supplier email format/);

      expect(() =>
        PurchasingValidators.validateUpdateSupplier({ name: '   ' })
      ).toThrow(/Supplier name cannot be empty/);

      const valid = PurchasingValidators.validateUpdateSupplier({
        name: 'Valid Name Ltd',
        phone: '+251912345678',
        email: 'info@valid.com',
      });
      expect(valid.name).toBe('Valid Name Ltd');
      expect(valid.email).toBe('info@valid.com');
    });
  });
});

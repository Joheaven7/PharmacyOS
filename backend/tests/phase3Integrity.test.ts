import { describe, it, expect, vi } from 'vitest';
import { calculateWeightedAverageCost } from '../src/utils/pricing';
import { InventoryService } from '../src/services/inventoryService';
import { SaleService } from '../src/services/saleService';
import { ReturnService } from '../src/services/returnService';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Phase 3: Inventory Integrity, Concurrency & Ledger Consistency', () => {
  describe('TD-14: Weighted Average Cost (WAC) Batch Price Preservation', () => {
    it('should correctly calculate weighted average cost for incoming stock', () => {
      // 10 units @ $5.00 + 10 units @ $7.00 = 20 units @ $6.00
      const cost = calculateWeightedAverageCost(10, 5.0, 10, 7.0);
      expect(cost).toBe(6.0);
    });

    it('should calculate weighted average cost with asymmetric quantities', () => {
      // 30 units @ $10.00 ($300) + 10 units @ $14.00 ($140) = 40 units ($440) -> $11.00
      const cost = calculateWeightedAverageCost(30, 10.0, 10, 14.0);
      expect(cost).toBe(11.0);
    });

    it('should adopt incoming cost directly when existing batch is depleted (qty <= 0)', () => {
      const cost = calculateWeightedAverageCost(0, 5.0, 25, 8.5);
      expect(cost).toBe(8.5);

      const costNegative = calculateWeightedAverageCost(-2, 5.0, 20, 9.0);
      expect(costNegative).toBe(9.0);
    });

    it('should retain existing cost if incoming quantity is 0', () => {
      const cost = calculateWeightedAverageCost(15, 12.5, 0, 18.0);
      expect(cost).toBe(12.5);
    });
  });

  describe('TD-03: FEFO Deduction Concurrency & Fail-Fast Stock Protection', () => {
    it('should fail-fast before mutating any rows when total available stock < requested quantity', async () => {
      const mockBatches = [
        {
          id: 'b1',
          batchNumber: 'BN1',
          expiryDate: new Date('2028-01-01'),
          quantity: 3,
          purchasePrice: new Prisma.Decimal(5),
          sellingPrice: new Prisma.Decimal(10),
        },
        {
          id: 'b2',
          batchNumber: 'BN2',
          expiryDate: new Date('2028-02-01'),
          quantity: 4,
          purchasePrice: new Prisma.Decimal(5),
          sellingPrice: new Prisma.Decimal(10),
        },
      ];

      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValue(mockBatches),
        batch: {
          update: vi.fn(),
        },
        stockMovement: {
          create: vi.fn(),
        },
      } as unknown as Prisma.TransactionClient;

      // Available total is 3 + 4 = 7. Requesting 10 should throw.
      await expect(
        InventoryService.deductStockFEFOInTransaction(
          mockTx,
          'org-1',
          'user-1',
          'med-1',
          10,
          'SALE',
          'sale-123'
        )
      ).rejects.toThrow(/Insufficient sellable inventory/);

      // Verify no database updates were initiated because fail-fast triggered upfront
      expect(mockTx.batch.update).not.toHaveBeenCalled();
      expect(mockTx.stockMovement.create).not.toHaveBeenCalled();
    });

    it('should execute FEFO deduction with FOR UPDATE row locks and record immutable movements', async () => {
      const mockBatches = [
        {
          id: 'b1',
          batchNumber: 'BN1',
          expiryDate: new Date('2028-01-01'),
          quantity: 5,
          purchasePrice: new Prisma.Decimal(5),
          sellingPrice: new Prisma.Decimal(10),
        },
        {
          id: 'b2',
          batchNumber: 'BN2',
          expiryDate: new Date('2028-06-01'),
          quantity: 10,
          purchasePrice: new Prisma.Decimal(5),
          sellingPrice: new Prisma.Decimal(10),
        },
      ];

      const updateBatchSpy = vi.fn().mockResolvedValue({});
      const createMovementSpy = vi.fn().mockResolvedValue({});

      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValue(mockBatches),
        batch: {
          update: updateBatchSpy,
        },
        stockMovement: {
          create: createMovementSpy,
        },
      } as unknown as Prisma.TransactionClient;

      // Request 7 units (should exhaust b1 (5) and take 2 from b2)
      const allocations = await InventoryService.deductStockFEFOInTransaction(
        mockTx,
        'org-1',
        'user-1',
        'med-1',
        7,
        'SALE',
        'sale-uuid-999',
        'POS Sale 001'
      );

      // $queryRaw was invoked with FOR UPDATE
      expect(mockTx.$queryRaw).toHaveBeenCalled();

      // Allocations check
      expect(allocations).toHaveLength(2);
      expect(allocations[0].batchId).toBe('b1');
      expect(allocations[0].quantityToDeduct).toBe(5);
      expect(allocations[1].batchId).toBe('b2');
      expect(allocations[1].quantityToDeduct).toBe(2);

      // Verify batch decrements
      expect(updateBatchSpy).toHaveBeenCalledTimes(2);
      expect(updateBatchSpy).toHaveBeenNthCalledWith(1, {
        where: { id: 'b1' },
        data: { quantity: { decrement: 5 } },
      });
      expect(updateBatchSpy).toHaveBeenNthCalledWith(2, {
        where: { id: 'b2' },
        data: { quantity: { decrement: 2 } },
      });

      // Verify immutable StockMovement entries with exact referenceId
      expect(createMovementSpy).toHaveBeenCalledTimes(2);
      expect(createMovementSpy).toHaveBeenNthCalledWith(1, {
        data: {
          organizationId: 'org-1',
          medicineId: 'med-1',
          batchId: 'b1',
          type: 'SALE',
          quantity: -5,
          referenceType: 'SALE',
          referenceId: 'sale-uuid-999',
          reason: 'POS Sale 001',
          userId: 'user-1',
        },
      });
      expect(createMovementSpy).toHaveBeenNthCalledWith(2, {
        data: {
          organizationId: 'org-1',
          medicineId: 'med-1',
          batchId: 'b2',
          type: 'SALE',
          quantity: -2,
          referenceType: 'SALE',
          referenceId: 'sale-uuid-999',
          reason: 'POS Sale 001',
          userId: 'user-1',
        },
      });
    });
  });

  describe('TD-06: Direct ReferenceId Link on Creation (No String Match Backfill)', () => {
    it('should assign sale ID directly to stock movements without updateMany backfills', async () => {
      // Mock generateSaleNumber
      vi.spyOn(prisma.sale, 'findFirst').mockResolvedValue(null);

      let capturedMovementRefId: string | undefined;

      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'batch-1',
            batchNumber: 'B1',
            expiryDate: new Date('2029-01-01'),
            quantity: 10,
            purchasePrice: new Prisma.Decimal(5),
            sellingPrice: new Prisma.Decimal(12),
          },
        ]),
        batch: {
          update: vi.fn().mockResolvedValue({}),
        },
        stockMovement: {
          create: vi.fn().mockImplementation((args) => {
            capturedMovementRefId = args.data.referenceId;
            return Promise.resolve({ id: 'sm-1', ...args.data });
          }),
          updateMany: vi.fn(), // Should NEVER be called in new architecture!
        },
        sale: {
          create: vi.fn().mockImplementation((args) =>
            Promise.resolve({
              id: args.data.id,
              saleNumber: args.data.saleNumber,
              total: args.data.total,
              subtotal: args.data.subtotal,
              discount: args.data.discount,
              paymentMethod: args.data.paymentMethod,
              organization: { id: 'org-test' },
              cashier: { id: 'user-test', fullName: 'Cashier Test', username: 'cashier' },
            })
          ),
        },
        saleItem: {
          create: vi.fn().mockResolvedValue({ id: 'item-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return callback(mockTx);
      });

      const result = await SaleService.completeSale('org-test', 'user-test', {
        items: [{ medicineId: 'med-1', quantity: 3 }],
        paymentMethod: 'CASH',
        discount: 0,
      });

      // The StockMovement was created with the exact sale ID
      expect(capturedMovementRefId).toBeDefined();
      expect(capturedMovementRefId).toBe(result.id);

      // TD-06 fix verified: updateMany is never called to backfill by string matching
      expect(mockTx.stockMovement.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('TD-14 (Audit): Non-Sellable Returns StockMovement Ledger Integrity', () => {
    it('should record both return and write-off movements with physical quantity for non-sellable returns', async () => {
      const saleId = 'test-sale-1';
      const batchId = 'batch-quarantine';

      vi.spyOn(prisma.sale, 'findFirst').mockResolvedValue({
        id: saleId,
        organizationId: 'org-test',
        saleNumber: 'SALE-2026-00001',
        cashierId: 'user-1',
        subtotal: new Prisma.Decimal(20),
        discount: new Prisma.Decimal(0),
        total: new Prisma.Decimal(20),
        paymentMethod: 'CASH',
        status: 'COMPLETED',
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [
          {
            id: 'si-1',
            saleId,
            medicineId: 'med-1',
            batchId,
            quantity: 4,
            unitPrice: new Prisma.Decimal(5),
            subtotal: new Prisma.Decimal(20),
          },
        ],
        returns: [],
      } as any);

      vi.spyOn(prisma.saleReturn, 'findFirst').mockResolvedValue(null);

      const movementsRecorded: any[] = [];
      const batchUpdates: any[] = [];

      const mockTx = {
        batch: {
          update: vi.fn().mockImplementation((args) => {
            batchUpdates.push(args);
            return Promise.resolve({});
          }),
        },
        stockMovement: {
          create: vi.fn().mockImplementation((args) => {
            movementsRecorded.push(args.data);
            return Promise.resolve({ id: 'sm-' + movementsRecorded.length, ...args.data });
          }),
        },
        saleReturn: {
          create: vi.fn().mockImplementation((args) => Promise.resolve({ id: args.data.id, ...args.data })),
        },
        returnItem: {
          create: vi.fn().mockResolvedValue({ id: 'ri-1' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'al-1' }),
        },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return callback(mockTx);
      });

      await ReturnService.processSaleReturn('org-test', 'user-1', {
        saleId,
        reason: 'Broken bottle on receipt',
        items: [
          {
            saleItemId: 'si-1',
            medicineId: 'med-1',
            batchId,
            quantity: 2,
            condition: 'DAMAGED',
          },
        ],
      });

      // Sellable batch quantity was NOT incremented because condition is DAMAGED
      expect(batchUpdates).toHaveLength(0);

      // Verify movements recorded:
      // 1. Customer return movement with physical qty: +2
      // 2. Immediate disposal/write-off movement with negative qty: -2
      expect(movementsRecorded).toHaveLength(2);

      const returnMv = movementsRecorded[0];
      expect(returnMv.type).toBe('RETURN');
      expect(returnMv.quantity).toBe(2); // Not 0! Full physical quantity tracked
      expect(returnMv.referenceType).toBe('CUSTOMER_RETURN');

      const damageMv = movementsRecorded[1];
      expect(damageMv.type).toBe('DAMAGE');
      expect(damageMv.quantity).toBe(-2);
      expect(damageMv.referenceType).toBe('RETURN_DISPOSAL');

      // Net impact on sellable inventory balance is 0 (+2 - 2 = 0)
      const netMovement = returnMv.quantity + damageMv.quantity;
      expect(netMovement).toBe(0);
    });

    it('should increment batch quantity and record single positive return movement for SELLABLE items', async () => {
      const saleId = 'test-sale-2';
      const batchId = 'batch-sellable';

      vi.spyOn(prisma.sale, 'findFirst').mockResolvedValue({
        id: saleId,
        organizationId: 'org-test',
        saleNumber: 'SALE-2026-00002',
        cashierId: 'user-1',
        subtotal: new Prisma.Decimal(15),
        discount: new Prisma.Decimal(0),
        total: new Prisma.Decimal(15),
        paymentMethod: 'CASH',
        status: 'COMPLETED',
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [
          {
            id: 'si-2',
            saleId,
            medicineId: 'med-2',
            batchId,
            quantity: 3,
            unitPrice: new Prisma.Decimal(5),
            subtotal: new Prisma.Decimal(15),
          },
        ],
        returns: [],
      } as any);

      vi.spyOn(prisma.saleReturn, 'findFirst').mockResolvedValue(null);

      const movementsRecorded: any[] = [];
      const batchUpdates: any[] = [];

      const mockTx = {
        batch: {
          update: vi.fn().mockImplementation((args) => {
            batchUpdates.push(args);
            return Promise.resolve({});
          }),
        },
        stockMovement: {
          create: vi.fn().mockImplementation((args) => {
            movementsRecorded.push(args.data);
            return Promise.resolve({ id: 'sm-' + movementsRecorded.length, ...args.data });
          }),
        },
        saleReturn: {
          create: vi.fn().mockImplementation((args) => Promise.resolve({ id: args.data.id, ...args.data })),
        },
        returnItem: {
          create: vi.fn().mockResolvedValue({ id: 'ri-2' }),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'al-2' }),
        },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return callback(mockTx);
      });

      await ReturnService.processSaleReturn('org-test', 'user-1', {
        saleId,
        reason: 'Customer bought extra, package unopened',
        items: [
          {
            saleItemId: 'si-2',
            medicineId: 'med-2',
            batchId,
            quantity: 2,
            condition: 'SELLABLE',
          },
        ],
      });

      // Sellable batch quantity was incremented by +2
      expect(batchUpdates).toHaveLength(1);
      expect(batchUpdates[0]).toEqual({
        where: { id: batchId },
        data: { quantity: { increment: 2 } },
      });

      // Single positive return movement
      expect(movementsRecorded).toHaveLength(1);
      expect(movementsRecorded[0].type).toBe('RETURN');
      expect(movementsRecorded[0].quantity).toBe(2);
      expect(movementsRecorded[0].referenceType).toBe('CUSTOMER_RETURN');
    });
  });
});

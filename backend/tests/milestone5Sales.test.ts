import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SalesValidators } from '../src/validators/salesValidators';
import { SaleService } from '../src/services/saleService';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Milestone 5: POS & Atomic Sales', () => {
  const orgId = 'org-1';
  const cashierId = 'user-cashier-1';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Validators', () => {
    it('should validate split payments, tax, discount, and idempotencyKey', () => {
      const result = SalesValidators.validateCompleteSale({
        items: [{ medicineId: 'med-1', quantity: 2 }],
        discount: 2,
        tax: 1.5,
        paymentMethod: 'CASH',
        idempotencyKey: 'idem-abc-123',
        payments: [
          { method: 'CASH', amount: 10 },
          { method: 'CARD', amount: 9.5, reference: 'POS-42' },
        ],
      });

      expect(result.tax).toBe(1.5);
      expect(result.discount).toBe(2);
      expect(result.idempotencyKey).toBe('idem-abc-123');
      expect(result.payments).toHaveLength(2);
    });

    it('should reject negative tax or invalid split payment entry', () => {
      expect(() =>
        SalesValidators.validateCompleteSale({
          items: [{ medicineId: 'med-1', quantity: 1 }],
          tax: -1,
          paymentMethod: 'CASH',
        })
      ).toThrow(/Tax must be a non-negative number/);

      expect(() =>
        SalesValidators.validateCompleteSale({
          items: [{ medicineId: 'med-1', quantity: 1 }],
          paymentMethod: 'CASH',
          payments: [{ method: 'CASH', amount: 0 }],
        })
      ).toThrow(/amount must be greater than 0/);
    });
  });

  describe('Idempotency & Split Payments', () => {
    it('should replay existing sale without deducting stock when idempotencyKey already exists', async () => {
      const existing = {
        id: 'sale-existing',
        saleNumber: 'SALE-2026-00010',
        total: new Prisma.Decimal(25),
      };
      vi.spyOn(prisma.sale, 'findFirst').mockResolvedValue(existing as any);
      const txSpy = vi.spyOn(prisma, '$transaction');

      const result = await SaleService.completeSale(orgId, cashierId, {
        items: [{ medicineId: 'med-1', quantity: 2 }],
        paymentMethod: 'CASH',
        idempotencyKey: 'dup-key-1',
      });

      expect(result.id).toBe('sale-existing');
      expect(txSpy).not.toHaveBeenCalled();
    });

    it('should reject split payments whose sum does not match authoritative sale total', async () => {
      vi.spyOn(prisma.sale, 'findFirst').mockResolvedValue(null);

      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'b-1',
            batchNumber: 'B1',
            expiryDate: new Date('2029-01-01'),
            quantity: 10,
            purchasePrice: new Prisma.Decimal(5),
            sellingPrice: new Prisma.Decimal(10),
          },
        ]),
        batch: { update: vi.fn().mockResolvedValue({}) },
        stockMovement: { create: vi.fn().mockResolvedValue({}) },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      await expect(
        SaleService.completeSale(orgId, cashierId, {
          items: [{ medicineId: 'med-1', quantity: 2 }], // total = 20.00
          paymentMethod: 'CASH',
          payments: [{ method: 'CASH', amount: 15 }], // mismatch!
        })
      ).rejects.toThrow(/does not match sale total \(20\.00\)/);
    });

    it('should record authoritative tax, discount, and multiple Payment rows atomically', async () => {
      vi.spyOn(prisma.sale, 'findFirst').mockResolvedValue(null);

      const recordedPayments: any[] = [];
      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'b-1',
            batchNumber: 'B1',
            expiryDate: new Date('2029-01-01'),
            quantity: 10,
            purchasePrice: new Prisma.Decimal(5),
            sellingPrice: new Prisma.Decimal(10),
          },
        ]),
        batch: { update: vi.fn().mockResolvedValue({}) },
        stockMovement: { create: vi.fn().mockResolvedValue({}) },
        sale: {
          create: vi.fn().mockImplementation((args) =>
            Promise.resolve({ id: args.data.id, ...args.data })
          ),
        },
        saleItem: { create: vi.fn().mockResolvedValue({ id: 'si-1' }) },
        payment: {
          create: vi.fn().mockImplementation((args) => {
            recordedPayments.push(args.data);
            return Promise.resolve({ id: 'pay-' + recordedPayments.length, ...args.data });
          }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(mockTx));

      // 2 * 10 = 20 subtotal - 2 discount + 1.5 tax = 19.50 total
      const sale = await SaleService.completeSale(orgId, cashierId, {
        items: [{ medicineId: 'med-1', quantity: 2 }],
        discount: 2,
        tax: 1.5,
        paymentMethod: 'CASH',
        payments: [
          { method: 'CASH', amount: 10 },
          { method: 'DIGITAL', amount: 9.5, reference: 'TELEBIRR-1' },
        ],
      });

      expect(sale.total).toBe(19.5);
      expect(recordedPayments).toHaveLength(2);
      expect(recordedPayments[0].method).toBe('CASH');
      expect(recordedPayments[1].method).toBe('DIGITAL');
      expect(recordedPayments[1].reference).toBe('TELEBIRR-1');
    });
  });
});

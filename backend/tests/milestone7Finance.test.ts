import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FinanceService } from '../src/services/financeService';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

describe('Milestone 7: Finance & Expense Tracking', () => {
  const orgId = 'org-1';
  const userId = 'user-1';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should compute net revenue, actual batch-cost COGS, gross profit, net profit & supplier balances using integer cents', async () => {
    vi.spyOn(prisma.sale, 'findMany').mockResolvedValue([
      {
        total: new Prisma.Decimal(100),
        paymentMethod: 'CASH',
        items: [
          { quantity: 4, batch: { purchasePrice: new Prisma.Decimal(10) } }, // COGS = 40
        ],
      },
      {
        total: new Prisma.Decimal(50),
        paymentMethod: 'DIGITAL',
        items: [
          { quantity: 2, batch: { purchasePrice: new Prisma.Decimal(12.5) } }, // COGS = 25
        ],
      },
    ] as any);

    vi.spyOn(prisma.saleReturn, 'findMany').mockResolvedValue([
      { totalRefund: new Prisma.Decimal(15) },
    ] as any);

    // Mock expense delegate (added in Milestone 7 migration)
    (prisma as any).expense = {
      findMany: vi.fn().mockResolvedValue([{ amount: new Prisma.Decimal(20) }]),
    };

    vi.spyOn(prisma.purchase, 'findMany').mockResolvedValue([
      { total: new Prisma.Decimal(800), paidAmount: new Prisma.Decimal(500) },
      { total: new Prisma.Decimal(200), paidAmount: new Prisma.Decimal(200) },
    ] as any);

    const summary = await FinanceService.getFinancialSummary(orgId);

    expect(summary.salesRevenue).toBe(150);
    expect(summary.customerRefunds).toBe(15);
    expect(summary.netRevenue).toBe(135);
    expect(summary.costOfGoodsSold).toBe(65); // Actual consumed batch cost (40 + 25), NOT purchases (1000)!
    expect(summary.grossProfit).toBe(70); // 135 - 65
    expect(summary.totalExpenses).toBe(20);
    expect(summary.netProfit).toBe(50); // 70 - 20
    expect(summary.outstandingSupplierBalance).toBe(300); // 1000 - 700
    expect(summary.paymentBreakdown).toEqual({ cash: 100, card: 0, digital: 50 });
  });

  it('should reject creating an expense with non-positive amount', async () => {
    await expect(
      FinanceService.createExpense(orgId, userId, {
        categoryId: 'cat-1',
        amount: 0,
        description: 'Invalid',
      })
    ).rejects.toThrow(/greater than 0/);
  });

  it('should reject duplicate expense category names within the same tenant', async () => {
    (prisma as any).expenseCategory = {
      findFirst: vi.fn().mockResolvedValue({ id: 'cat-1', name: 'Rent' }),
    };

    await expect(
      FinanceService.createExpenseCategory(orgId, { name: 'Rent' })
    ).rejects.toThrow(/already exists/);
  });
});

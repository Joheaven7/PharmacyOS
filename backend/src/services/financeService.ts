import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

const toCents = (value: unknown): number => Math.round(Number(value ?? 0) * 100);
const fromCents = (cents: number): number => Math.round(cents) / 100;

export interface CreateExpenseCategoryInput {
  name: string;
  description?: string;
}

export interface CreateExpenseInput {
  categoryId: string;
  amount: number;
  description: string;
  expenseDate?: string;
  paymentMethod?: 'CASH' | 'CARD' | 'DIGITAL';
  reference?: string;
}

export class FinanceService {
  static async listExpenseCategories(organizationId: string) {
    return (prisma as any).expenseCategory.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  static async createExpenseCategory(organizationId: string, input: CreateExpenseCategoryInput) {
    const name = input.name?.trim();
    if (!name) {
      throw new AppError('Expense category name is required.', 400);
    }

    const existing = await (prisma as any).expenseCategory.findFirst({
      where: { organizationId, name },
    });
    if (existing) {
      throw new AppError(`Expense category '${name}' already exists.`, 409);
    }

    return (prisma as any).expenseCategory.create({
      data: {
        organizationId,
        name,
        description: input.description?.trim() || null,
      },
    });
  }

  static async listExpenses(organizationId: string, startDate?: Date, endDate?: Date) {
    const where: Record<string, unknown> = { organizationId };
    if (startDate || endDate) {
      where.expenseDate = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {}),
      };
    }

    return (prisma as any).expense.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        recordedBy: { select: { id: true, fullName: true, username: true } },
      },
      orderBy: { expenseDate: 'desc' },
    });
  }

  static async createExpense(organizationId: string, userId: string, input: CreateExpenseInput) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError('Expense amount must be greater than 0.', 400);
    }
    if (!input.description || !input.description.trim()) {
      throw new AppError('Expense description is required.', 400);
    }

    const category = await (prisma as any).expenseCategory.findFirst({
      where: { id: input.categoryId, organizationId },
    });
    if (!category) {
      throw new AppError('Expense category not found in this organization.', 404);
    }

    const method = (input.paymentMethod || 'CASH').toUpperCase();
    if (!['CASH', 'CARD', 'DIGITAL'].includes(method)) {
      throw new AppError('Payment method must be CASH, CARD, or DIGITAL.', 400);
    }

    const expenseDate = input.expenseDate ? new Date(input.expenseDate) : new Date();
    if (isNaN(expenseDate.getTime())) {
      throw new AppError('Invalid expense date.', 400);
    }

    return prisma.$transaction(async (tx) => {
      const expense = await (tx as any).expense.create({
        data: {
          organizationId,
          categoryId: category.id,
          amount: Math.round(amount * 100) / 100,
          description: input.description.trim(),
          expenseDate,
          paymentMethod: method,
          reference: input.reference?.trim() || null,
          recordedById: userId,
        },
        include: {
          category: { select: { id: true, name: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'EXPENSE_RECORDED',
          entity: 'Expense',
          entityId: expense.id,
          metadata: {
            categoryName: category.name,
            amount: Number(expense.amount),
            paymentMethod: method,
            description: expense.description,
          },
        },
      });

      return expense;
    });
  }

  /**
   * Authoritative financial summary using exact integer-cent arithmetic.
   * Gross Profit uses ACTUAL consumed batch cost (batch.purchasePrice * saleItem.quantity),
   * never purchase order totals.
   */
  static async getFinancialSummary(organizationId: string, startDate?: Date, endDate?: Date) {
    const dateRange =
      startDate || endDate
        ? {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          }
        : undefined;

    const [sales, returns, expenses, purchases] = await Promise.all([
      prisma.sale.findMany({
        where: {
          organizationId,
          status: 'COMPLETED',
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        include: {
          items: {
            include: {
              batch: { select: { purchasePrice: true } },
            },
          },
        },
      }),
      prisma.saleReturn.findMany({
        where: {
          organizationId,
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        select: { totalRefund: true },
      }),
      (prisma as any).expense.findMany({
        where: {
          organizationId,
          ...(dateRange ? { expenseDate: dateRange } : {}),
        },
        select: { amount: true },
      }),
      prisma.purchase.findMany({
        where: {
          organizationId,
          status: { not: 'CANCELLED' },
        },
        select: { total: true, paidAmount: true } as any,
      }),
    ]);

    let salesRevenueCents = 0;
    let cogsCents = 0;
    let cashCents = 0;
    let cardCents = 0;
    let digitalCents = 0;

    for (const sale of sales) {
      const totalCents = toCents(sale.total);
      salesRevenueCents += totalCents;

      if (sale.paymentMethod === 'CASH') cashCents += totalCents;
      else if (sale.paymentMethod === 'CARD') cardCents += totalCents;
      else if (sale.paymentMethod === 'DIGITAL') digitalCents += totalCents;

      for (const item of sale.items) {
        const unitCostCents = item.batch ? toCents(item.batch.purchasePrice) : 0;
        cogsCents += unitCostCents * item.quantity;
      }
    }

    const refundsCents = returns.reduce((sum, r) => sum + toCents(r.totalRefund), 0);
    const expensesCents = (expenses as Array<{ amount: unknown }>).reduce(
      (sum, e) => sum + toCents(e.amount),
      0
    );

    const netRevenueCents = salesRevenueCents - refundsCents;
    const grossProfitCents = netRevenueCents - cogsCents;
    const netProfitCents = grossProfitCents - expensesCents;

    const totalPurchasedCents = (purchases as any[]).reduce((sum, p) => sum + toCents(p.total), 0);
    const totalSupplierPaidCents = (purchases as any[]).reduce(
      (sum, p) => sum + toCents(p.paidAmount ?? 0),
      0
    );
    const outstandingSupplierBalanceCents = Math.max(0, totalPurchasedCents - totalSupplierPaidCents);

    return {
      period: {
        startDate: startDate?.toISOString() ?? null,
        endDate: endDate?.toISOString() ?? null,
      },
      transactionCount: sales.length,
      salesRevenue: fromCents(salesRevenueCents),
      customerRefunds: fromCents(refundsCents),
      netRevenue: fromCents(netRevenueCents),
      costOfGoodsSold: fromCents(cogsCents),
      grossProfit: fromCents(grossProfitCents),
      totalExpenses: fromCents(expensesCents),
      netProfit: fromCents(netProfitCents),
      outstandingSupplierBalance: fromCents(outstandingSupplierBalanceCents),
      paymentBreakdown: {
        cash: fromCents(cashCents),
        card: fromCents(cardCents),
        digital: fromCents(digitalCents),
      },
    };
  }
}

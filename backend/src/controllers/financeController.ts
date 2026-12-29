import { Request, Response, NextFunction } from 'express';
import { FinanceService } from '../services/financeService';

function parseDateParam(val: unknown, endOfDay = false): Date | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  const iso = val.includes('T') ? val : `${val}${endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}`;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? undefined : d;
}

export class FinanceController {
  static getSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const startDate = parseDateParam(req.query.startDate, false);
      const endDate = parseDateParam(req.query.endDate, true);

      const summary = await FinanceService.getFinancialSummary(organizationId, startDate, endDate);
      res.status(200).json({ status: 'success', data: summary });
    } catch (error) {
      next(error);
    }
  };

  static listExpenseCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const categories = await FinanceService.listExpenseCategories(organizationId);
      res.status(200).json({ status: 'success', data: { categories } });
    } catch (error) {
      next(error);
    }
  };

  static createExpenseCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const category = await FinanceService.createExpenseCategory(organizationId, req.body);
      res.status(201).json({
        status: 'success',
        message: `Expense category '${category.name}' created.`,
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  static listExpenses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const startDate = parseDateParam(req.query.startDate, false);
      const endDate = parseDateParam(req.query.endDate, true);
      const expenses = await FinanceService.listExpenses(organizationId, startDate, endDate);
      res.status(200).json({ status: 'success', data: { expenses } });
    } catch (error) {
      next(error);
    }
  };

  static createExpense = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const expense = await FinanceService.createExpense(organizationId, userId, req.body);
      res.status(201).json({
        status: 'success',
        message: 'Expense recorded successfully.',
        data: { expense },
      });
    } catch (error) {
      next(error);
    }
  };
}

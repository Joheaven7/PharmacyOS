import { Request, Response, NextFunction } from 'express';
import { SaleService } from '../services/saleService';
import { SalesValidators } from '../validators/salesValidators';
import { AppError } from '../middleware/errorHandler';

export class SaleController {
  static completeSale = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const cashierId = req.context.userId!;

      const validatedInput = SalesValidators.validateCompleteSale(req.body);

      // Enforce granular discount permission on the backend
      if ((validatedInput.discount || 0) > 0) {
        const isOwner = req.context.roles.includes('OWNER');
        const canDiscount = req.context.permissions.includes('sales.discount');
        if (!isOwner && !canDiscount) {
          throw new AppError('Access denied. Missing required permission: sales.discount', 403);
        }
      }

      const sale = await SaleService.completeSale(organizationId, cashierId, validatedInput);

      res.status(201).json({
        status: 'success',
        message: `Sale ${sale.saleNumber} completed successfully. Total: $${sale.total}.`,
        data: { sale },
      });
    } catch (error) {
      next(error);
    }
  };

  static listSales = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const hasPagination = ['page', 'limit', 'search', 'paymentMethod', 'startDate', 'endDate'].some(
        (key) => typeof req.query[key] === 'string'
      );

      if (!hasPagination) {
        const sales = await SaleService.listSales(organizationId);
        res.status(200).json({ status: 'success', data: { sales } });
        return;
      }

      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 20;
      const result = await SaleService.listSales(organizationId, {
        page,
        limit,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        paymentMethod: typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static getSaleById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const { id } = req.params;

      const sale = await SaleService.getSaleById(organizationId, id);

      res.status(200).json({
        status: 'success',
        data: { sale },
      });
    } catch (error) {
      next(error);
    }
  };
}

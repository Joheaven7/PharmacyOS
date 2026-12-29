import { Request, Response, NextFunction } from 'express';
import { PurchaseService } from '../services/purchaseService';
import { PurchasingValidators } from '../validators/purchasingValidators';

export class PurchaseController {
  static listPurchases = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const purchases = await PurchaseService.listPurchases(organizationId, status);

      res.status(200).json({
        status: 'success',
        data: { purchases },
      });
    } catch (error) {
      next(error);
    }
  };

  static getPurchaseById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const { id } = req.params;

      const purchase = await PurchaseService.getPurchaseById(organizationId, id);

      res.status(200).json({
        status: 'success',
        data: { purchase },
      });
    } catch (error) {
      next(error);
    }
  };

  static createPurchase = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;

      const validatedInput = PurchasingValidators.validateCreatePurchase(req.body);
      const isDraft = req.body.asDraft === true || req.body.status === 'DRAFT' || req.query.status === 'DRAFT';

      if (isDraft) {
        const result = await PurchaseService.createPurchaseDraft(organizationId, userId, validatedInput);
        res.status(201).json({
          status: 'success',
          message: `Purchase draft '${result.purchase.invoiceNumber}' created successfully.`,
          data: result,
        });
      } else {
        const result = await PurchaseService.createAndReceivePurchase(organizationId, userId, validatedInput);
        res.status(201).json({
          status: 'success',
          message: `Purchase invoice '${result.purchase.invoiceNumber}' received successfully. Total: $${result.purchase.total}.`,
          data: result,
        });
      }
    } catch (error) {
      next(error);
    }
  };

  static createPurchaseDraft = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;

      const validatedInput = PurchasingValidators.validateCreatePurchase(req.body);
      const result = await PurchaseService.createPurchaseDraft(organizationId, userId, validatedInput);

      res.status(201).json({
        status: 'success',
        message: `Purchase draft '${result.purchase.invoiceNumber}' created successfully.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static receivePurchase = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { id } = req.params;

      const result = await PurchaseService.receivePurchase(organizationId, userId, id);

      res.status(200).json({
        status: 'success',
        message: `Purchase invoice '${result.purchase.invoiceNumber}' received into inventory successfully.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static cancelPurchase = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { id } = req.params;
      const reason = typeof req.body.reason === 'string' ? req.body.reason : undefined;

      const purchase = await PurchaseService.cancelPurchase(organizationId, userId, id, reason);

      res.status(200).json({
        status: 'success',
        message: `Purchase invoice '${purchase.invoiceNumber}' cancelled successfully.`,
        data: { purchase },
      });
    } catch (error) {
      next(error);
    }
  };

  static submitPurchase = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { id } = req.params;

      const purchase = await PurchaseService.submitPurchase(organizationId, userId, id);

      res.status(200).json({
        status: 'success',
        message: `Purchase order '${purchase.invoiceNumber}' submitted successfully.`,
        data: { purchase },
      });
    } catch (error) {
      next(error);
    }
  };

  static receivePurchasePartial = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { id } = req.params;
      const { items } = req.body;

      const result = await PurchaseService.receivePurchasePartial(organizationId, userId, id, items);

      res.status(200).json({
        status: 'success',
        message: `Goods receipt processed. Order status: ${result.purchase.status}.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static recordPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { id } = req.params;

      const result = await PurchaseService.recordSupplierPayment(organizationId, userId, id, req.body);

      res.status(201).json({
        status: 'success',
        message: `Supplier payment of ${req.body.amount} recorded successfully.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}

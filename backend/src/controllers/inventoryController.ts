import { Request, Response, NextFunction } from 'express';
import { InventoryService } from '../services/inventoryService';
import { InventoryValidators } from '../validators/inventoryValidators';

export class InventoryController {
  static getSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const { search } = req.query;

      const summary = await InventoryService.getInventorySummary(
        organizationId,
        search ? String(search) : undefined
      );

      res.status(200).json({
        status: 'success',
        data: { inventory: summary },
      });
    } catch (error) {
      next(error);
    }
  };

  static getBatches = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const { medicineId } = req.params;

      const batches = await InventoryService.getMedicineBatches(organizationId, medicineId);

      res.status(200).json({
        status: 'success',
        data: { batches },
      });
    } catch (error) {
      next(error);
    }
  };

  static getMovements = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const { limit } = req.query;

      const movements = await InventoryService.getStockMovements(
        organizationId,
        limit ? parseInt(String(limit), 10) : 100
      );

      res.status(200).json({
        status: 'success',
        data: { movements },
      });
    } catch (error) {
      next(error);
    }
  };

  static receiveStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;

      const validatedInput = InventoryValidators.validateReceiveStock(req.body);
      const result = await InventoryService.receiveStockBatch(organizationId, userId, validatedInput);

      res.status(201).json({
        status: 'success',
        message: `Stock received successfully. Batch ${result.batch.batchNumber} updated to ${result.batch.quantity} units.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static adjustStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;

      const validatedInput = InventoryValidators.validateAdjustStock(req.body);
      const result = await InventoryService.adjustStock(organizationId, userId, validatedInput);

      res.status(200).json({
        status: 'success',
        message: `Stock adjustment completed. New batch quantity: ${result.batch.quantity}.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static quarantineBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { batchId } = req.params;
      const { reason } = InventoryValidators.validateBatchStatusAction(req.body);

      const batch = await InventoryService.setBatchBlockedStatus(
        organizationId,
        userId,
        batchId,
        'QUARANTINED',
        reason
      );

      res.status(200).json({
        status: 'success',
        message: `Batch '${batch.batchNumber}' has been quarantined.`,
        data: { batch },
      });
    } catch (error) {
      next(error);
    }
  };

  static recallBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { batchId } = req.params;
      const { reason } = InventoryValidators.validateBatchStatusAction(req.body);

      const batch = await InventoryService.setBatchBlockedStatus(
        organizationId,
        userId,
        batchId,
        'RECALLED',
        reason
      );

      res.status(200).json({
        status: 'success',
        message: `Batch '${batch.batchNumber}' has been marked as recalled.`,
        data: { batch },
      });
    } catch (error) {
      next(error);
    }
  };

  static recordPhysicalCount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const userId = req.context.userId!;
      const { batchId } = req.params;
      const input = InventoryValidators.validatePhysicalCount(req.body);

      const result = await InventoryService.recordPhysicalCount(organizationId, userId, batchId, input);

      res.status(200).json({
        status: 'success',
        message:
          result.variance === 0
            ? `Physical count matches system quantity (${result.countedQuantity}).`
            : `Physical count reconciled. Variance: ${result.variance > 0 ? '+' : ''}${result.variance}.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static getExpiryOverview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId!;
      const daysParam = req.query.days ? parseInt(String(req.query.days), 10) : 90;
      const warningDays = Number.isFinite(daysParam) && daysParam > 0 ? daysParam : 90;

      const overview = await InventoryService.getExpiryOverview(organizationId, warningDays);

      res.status(200).json({
        status: 'success',
        data: overview,
      });
    } catch (error) {
      next(error);
    }
  };
}

import { Request, Response, NextFunction } from 'express';
import { PlatformService, OrgStatusType, PlatformRoleType } from '../services/platformService';

export class PlatformController {
  static getOverview = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const overview = await PlatformService.getOverview();
      res.status(200).json({ status: 'success', data: overview });
    } catch (error) {
      next(error);
    }
  };

  static listPharmacies = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.listPharmacies({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        isDemo: typeof req.query.isDemo === 'string' ? req.query.isDemo : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        page: req.query.page ? parseInt(String(req.query.page), 10) : 1,
        limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 10,
      });
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  };

  static getPharmacyById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await PlatformService.getPharmacyById(req.params.id);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  };

  static createPharmacy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.createPharmacyByAdmin(
        req.context.userId!,
        req.context.organizationId!,
        req.body
      );
      res.status(201).json({
        status: 'success',
        message: `Pharmacy '${result.pharmacy.name}' registered successfully.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static updatePharmacy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pharmacy = await PlatformService.updatePharmacyInfo(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        req.body
      );
      res.status(200).json({
        status: 'success',
        message: `Pharmacy '${pharmacy.name}' updated successfully.`,
        data: { pharmacy },
      });
    } catch (error) {
      next(error);
    }
  };

  static updatePharmacyStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.updatePharmacyStatus(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.status || '').toUpperCase() as OrgStatusType,
        typeof req.body.reason === 'string' ? req.body.reason : undefined
      );
      res.status(200).json({
        status: 'success',
        message: `Pharmacy '${result.name}' updated to ${result.status}.`,
        data: { pharmacy: result },
      });
    } catch (error) {
      next(error);
    }
  };

  static deletePharmacy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.deletePharmacy(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.confirmName || '')
      );
      res.status(200).json({
        status: 'success',
        message: `Pharmacy '${result.name}' deleted.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static listUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const users = await PlatformService.listAllUsers({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        platformOnly: req.query.platformOnly === 'true',
      });
      res.status(200).json({ status: 'success', data: { users } });
    } catch (error) {
      next(error);
    }
  };

  static updateUserStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await PlatformService.updateUserStatus(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.status || '').toUpperCase() as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
      );
      res.status(200).json({
        status: 'success',
        message: `User '${user.email}' status updated to ${user.status}.`,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  static updateUserPlatformRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await PlatformService.updateUserPlatformRole(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.platformRole || '').toUpperCase() as PlatformRoleType
      );
      res.status(200).json({
        status: 'success',
        message: `Platform role for '${user.email}' updated to ${user.platformRole}.`,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  static revokeUserSessions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.revokeUserSessions(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id
      );
      res.status(200).json({
        status: 'success',
        message: `Revoked ${result.revokedCount} active session(s).`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static resetUserPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.resetUserPassword(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.newPassword || '')
      );
      res.status(200).json({
        status: 'success',
        message: `Password reset for '${result.email}'. Active sessions revoked.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  static listAuditLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 100;
      const logs = await PlatformService.listPlatformAuditLogs(limit);
      res.status(200).json({ status: 'success', data: { logs } });
    } catch (error) {
      next(error);
    }
  };

  static listDemoPharmacies = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const demos = await PlatformService.listDemoPharmacies();
      res.status(200).json({ status: 'success', data: { demos } });
    } catch (error) {
      next(error);
    }
  };

  static resetDemoPharmacy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PlatformService.resetDemoPharmacy(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id
      );
      res.status(200).json({
        status: 'success',
        message: `Demo environment '${result.name}' has been reset and re-seeded.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}

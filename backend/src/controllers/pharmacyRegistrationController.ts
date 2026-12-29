import { Request, Response, NextFunction } from 'express';
import { PharmacyRegistrationService } from '../services/pharmacyRegistrationService';

export class PharmacyRegistrationController {
  // Public self-registration submission
  static submit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await PharmacyRegistrationService.submitRequest(
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json({
        status: 'success',
        message: 'Registration request submitted and is awaiting Platform Super Admin approval.',
        data: { request },
      });
    } catch (error) {
      next(error);
    }
  };

  // Public status lookup by email
  static checkStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const email = typeof req.query.email === 'string' ? req.query.email : '';
      const request = await PharmacyRegistrationService.getStatusByEmail(email);
      res.status(200).json({ status: 'success', data: { request } });
    } catch (error) {
      next(error);
    }
  };

  // Platform admin: list all registration requests
  static list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await PharmacyRegistrationService.listRequests({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        page: req.query.page ? parseInt(String(req.query.page), 10) : 1,
        limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 15,
      });
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  };

  // Platform admin: get single request with notifications
  static getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await PharmacyRegistrationService.getRequestById(req.params.id);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  };

  // Platform Super Admin: approve request
  static approve = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await PharmacyRegistrationService.approveRequest(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id
      );
      res.status(200).json({
        status: 'success',
        message: `Pharmacy '${result.pharmacy.name}' approved and activated.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  // Platform Super Admin: reject request
  static reject = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await PharmacyRegistrationService.rejectRequest(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.reason || '')
      );
      res.status(200).json({
        status: 'success',
        message: `Registration request for '${request.pharmacyName}' rejected.`,
        data: { request },
      });
    } catch (error) {
      next(error);
    }
  };

  // Platform Super Admin: request more information
  static requestInfo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await PharmacyRegistrationService.requestMoreInfo(
        req.context.userId!,
        req.context.organizationId!,
        req.params.id,
        String(req.body.notes || '')
      );
      res.status(200).json({
        status: 'success',
        message: `Requested additional information for '${request.pharmacyName}'.`,
        data: { request },
      });
    } catch (error) {
      next(error);
    }
  };
}

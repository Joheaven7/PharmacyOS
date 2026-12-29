import { randomUUID } from 'crypto';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { PasswordUtil } from '../utils/password';
import { logger } from '../utils/logger';
import { PLATFORM_ADMIN_ORG_ID } from '../seed/bootstrapSuperAdmin';
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_DEFINITIONS,
  DEFAULT_ROLE_PERMISSIONS,
} from './authService';
import { NotificationService } from './notificationService';

export type ApprovalStatusType = 'PENDING' | 'NEEDS_INFORMATION' | 'APPROVED' | 'REJECTED';

export interface SubmitRegistrationRequestInput {
  pharmacyName: string;
  legalName?: string;
  licenseNumber?: string;
  pharmacyEmail: string;
  pharmacyPhone?: string;
  address?: string;
  city?: string;
  country?: string;
  ownerFullName: string;
  ownerEmail: string;
  ownerUsername?: string;
  ownerPhone?: string;
  password: string;
}

const SANITIZED_SELECT = {
  id: true,
  pharmacyName: true,
  legalName: true,
  licenseNumber: true,
  pharmacyEmail: true,
  pharmacyPhone: true,
  address: true,
  city: true,
  country: true,
  ownerFullName: true,
  ownerEmail: true,
  ownerUsername: true,
  ownerPhone: true,
  status: true,
  reviewNotes: true,
  rejectionReason: true,
  reviewedById: true,
  reviewedAt: true,
  approvedOrganizationId: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PharmacyRegistrationService {
  static async submitRequest(
    input: SubmitRegistrationRequestInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (!input.pharmacyName?.trim()) {
      throw new AppError('Pharmacy name is required.', 400);
    }
    if (!input.pharmacyEmail?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.pharmacyEmail)) {
      throw new AppError('Valid pharmacy email is required.', 400);
    }
    if (!input.ownerFullName?.trim()) {
      throw new AppError('Owner full name is required.', 400);
    }
    if (!input.ownerEmail?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.ownerEmail)) {
      throw new AppError('Valid owner email is required.', 400);
    }

    const pharmacyEmail = input.pharmacyEmail.trim().toLowerCase();
    const ownerEmail = input.ownerEmail.trim().toLowerCase();
    const rawUsername =
      input.ownerUsername?.trim() || ownerEmail.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '');
    const ownerUsername = rawUsername.toLowerCase();

    if (ownerUsername.length < 3) {
      throw new AppError('Owner username must be at least 3 characters.', 400);
    }

    const strength = PasswordUtil.validateStrength(input.password || '');
    if (!strength.valid) {
      throw new AppError(strength.message || 'Password does not meet security requirements.', 400);
    }

    // Check existing active/registered users
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email: ownerEmail }, { username: ownerUsername }] },
    });
    if (existingUser) {
      throw new AppError('An account with this owner email or username already exists.', 409);
    }

    // Check duplicate active/pending pharmacy registration requests
    const existingReq = await prisma.pharmacyRegistrationRequest.findFirst({
      where: {
        status: { in: ['PENDING', 'NEEDS_INFORMATION', 'APPROVED'] },
        OR: [
          { ownerEmail },
          { ownerUsername },
          { pharmacyEmail },
          ...(input.licenseNumber?.trim()
            ? [{ licenseNumber: input.licenseNumber.trim() }]
            : []),
        ],
      },
    });
    if (existingReq) {
      throw new AppError(
        `A registration request matching this email, username, or license already exists (status: ${existingReq.status}).`,
        409
      );
    }

    // Check duplicate existing organization by license or name+city
    if (input.licenseNumber?.trim()) {
      const existingOrgByLicense = await prisma.organization.findFirst({
        where: { licenseNumber: input.licenseNumber.trim() },
      });
      if (existingOrgByLicense) {
        throw new AppError('A pharmacy with this license number is already registered.', 409);
      }
    }

    const passwordHash = await PasswordUtil.hash(input.password);

    const request = await prisma.pharmacyRegistrationRequest.create({
      data: {
        pharmacyName: input.pharmacyName.trim(),
        legalName: input.legalName?.trim() || input.pharmacyName.trim(),
        licenseNumber: input.licenseNumber?.trim() || null,
        pharmacyEmail,
        pharmacyPhone: input.pharmacyPhone?.trim() || null,
        address: input.address?.trim() || null,
        city: input.city?.trim() || null,
        country: input.country?.trim() || 'Ethiopia',
        ownerFullName: input.ownerFullName.trim(),
        ownerEmail,
        ownerUsername,
        ownerPhone: input.ownerPhone?.trim() || null,
        passwordHash,
        status: 'PENDING',
        invitationToken: randomUUID(),
      },
      select: SANITIZED_SELECT,
    });

    await NotificationService.send({
      recipientEmail: ownerEmail,
      recipientName: input.ownerFullName.trim(),
      type: 'REGISTRATION_RECEIVED',
      title: 'Pharmacy Registration Received',
      message: `Your registration request for "${request.pharmacyName}" has been received and is awaiting Platform Super Admin approval.`,
      entity: 'PharmacyRegistrationRequest',
      entityId: request.id,
      metadata: { pharmacyName: request.pharmacyName, status: 'PENDING' },
    });

    // Record audit log in platform system org if present
    const platformOrg = await prisma.organization.findUnique({ where: { id: PLATFORM_ADMIN_ORG_ID } });
    if (platformOrg) {
      await prisma.auditLog.create({
        data: {
          organizationId: PLATFORM_ADMIN_ORG_ID,
          action: 'PHARMACY_REGISTRATION_SUBMITTED',
          entity: 'PharmacyRegistrationRequest',
          entityId: request.id,
          metadata: { pharmacyName: request.pharmacyName, ownerEmail },
          ipAddress,
          userAgent,
        },
      });
    }

    logger.info(`[Registration] New request submitted: '${request.pharmacyName}' (${ownerEmail})`);
    return request;
  }

  static async getStatusByEmail(email: string) {
    if (!email?.trim()) {
      throw new AppError('Email is required.', 400);
    }
    const normalized = email.trim().toLowerCase();
    const request = await prisma.pharmacyRegistrationRequest.findFirst({
      where: {
        OR: [{ ownerEmail: normalized }, { pharmacyEmail: normalized }],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        pharmacyName: true,
        status: true,
        reviewNotes: true,
        rejectionReason: true,
        createdAt: true,
        updatedAt: true,
        reviewedAt: true,
      },
    });
    if (!request) {
      throw new AppError('No registration request found for that email.', 404);
    }
    return request;
  }

  static async listRequests(filters?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const all = await prisma.pharmacyRegistrationRequest.findMany({
      orderBy: { createdAt: 'desc' },
      select: SANITIZED_SELECT,
    });

    const stats = {
      total: all.length,
      pending: all.filter((r) => r.status === 'PENDING').length,
      needsInformation: all.filter((r) => r.status === 'NEEDS_INFORMATION').length,
      approved: all.filter((r) => r.status === 'APPROVED').length,
      rejected: all.filter((r) => r.status === 'REJECTED').length,
    };

    let filtered = all;
    if (
      filters?.status &&
      ['PENDING', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED'].includes(filters.status.toUpperCase())
    ) {
      filtered = filtered.filter((r) => r.status === filters.status!.toUpperCase());
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.pharmacyName.toLowerCase().includes(q) ||
          r.ownerFullName.toLowerCase().includes(q) ||
          r.ownerEmail.toLowerCase().includes(q) ||
          r.pharmacyEmail.toLowerCase().includes(q) ||
          (r.licenseNumber && r.licenseNumber.toLowerCase().includes(q)) ||
          (r.city && r.city.toLowerCase().includes(q))
      );
    }

    const total = filtered.length;
    const page = filters?.page && filters.page > 0 ? filters.page : 1;
    const limit = filters?.limit && filters.limit > 0 ? Math.min(100, filters.limit) : 15;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;

    return {
      requests: filtered.slice(startIdx, startIdx + limit),
      stats,
      pagination: { total, page: safePage, limit, totalPages },
    };
  }

  static async getRequestById(id: string) {
    const request = await prisma.pharmacyRegistrationRequest.findUnique({
      where: { id },
      select: SANITIZED_SELECT,
    });
    if (!request) {
      throw new AppError('Registration request not found.', 404);
    }

    const notifications = await NotificationService.listForEntity(
      'PharmacyRegistrationRequest',
      id
    );

    let reviewedBy: { id: string; fullName: string; email: string } | null = null;
    if (request.reviewedById) {
      reviewedBy = await prisma.user.findUnique({
        where: { id: request.reviewedById },
        select: { id: true, fullName: true, email: true },
      });
    }

    return { request, notifications, reviewedBy };
  }

  static async approveRequest(actorId: string, actorOrgId: string, id: string) {
    const existing = await prisma.pharmacyRegistrationRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Registration request not found.', 404);
    }
    if (existing.status === 'APPROVED') {
      throw new AppError('This registration request has already been approved.', 409);
    }
    if (existing.status === 'REJECTED') {
      throw new AppError('Cannot approve a rejected registration request.', 400);
    }

    // Check duplicate user before opening transaction
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: existing.ownerEmail }, { username: existing.ownerUsername }],
      },
    });
    if (existingUser) {
      throw new AppError(
        'Cannot approve: an account with the applicant email or username already exists.',
        409
      );
    }

    // Ensure global default permissions exist outside transaction
    await prisma.permission.createMany({
      data: DEFAULT_PERMISSIONS,
      skipDuplicates: true,
    });
    const allPermissions = await prisma.permission.findMany();
    const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));
    const now = new Date();

    const result = await prisma.$transaction(
      async (tx) => {
        // Re-check inside transaction to guard against concurrent duplicate approval
        const current = await tx.pharmacyRegistrationRequest.findUnique({ where: { id } });
        if (!current || current.status === 'APPROVED') {
          throw new AppError('This registration request has already been approved.', 409);
        }

        const org = await tx.organization.create({
          data: {
            name: current.pharmacyName,
            legalName: current.legalName || current.pharmacyName,
            licenseNumber: current.licenseNumber,
            email: current.pharmacyEmail,
            phone: current.pharmacyPhone,
            address: current.address,
            city: current.city,
            country: current.country || 'Ethiopia',
            currency: 'ETB',
            timezone: 'Africa/Addis_Ababa',
            status: 'ACTIVE',
            approvalStatus: 'APPROVED',
            approvedById: actorId,
            approvedAt: now,
            isDemo: false,
          },
        });

        await tx.role.createMany({
          data: DEFAULT_ROLE_DEFINITIONS.map((r) => ({
            organizationId: org.id,
            name: r.name,
            code: r.code,
            description: r.description,
            isSystem: true,
          })),
        });

        const orgRoles = await tx.role.findMany({ where: { organizationId: org.id } });
        const ownerRole = orgRoles.find((r) => r.code === 'OWNER')!;

        const rpRows: { roleId: string; permissionId: string }[] = [];
        for (const role of orgRoles) {
          for (const code of DEFAULT_ROLE_PERMISSIONS[role.code] || []) {
            const permissionId = permByCode.get(code);
            if (permissionId) rpRows.push({ roleId: role.id, permissionId });
          }
        }
        if (rpRows.length > 0) {
          await tx.rolePermission.createMany({ data: rpRows, skipDuplicates: true });
        }

        const owner = await tx.user.create({
          data: {
            organizationId: org.id,
            email: current.ownerEmail,
            username: current.ownerUsername,
            passwordHash: current.passwordHash,
            fullName: current.ownerFullName,
            phone: current.ownerPhone || current.pharmacyPhone || null,
            status: 'ACTIVE',
          },
        });

        await tx.userRole.create({
          data: { userId: owner.id, roleId: ownerRole.id },
        });

        const updatedRequest = await tx.pharmacyRegistrationRequest.update({
          where: { id },
          data: {
            status: 'APPROVED',
            reviewedById: actorId,
            reviewedAt: now,
            approvedOrganizationId: org.id,
          },
          select: SANITIZED_SELECT,
        });

        await tx.auditLog.create({
          data: {
            organizationId: actorOrgId,
            userId: actorId,
            action: 'PLATFORM_REGISTRATION_APPROVED',
            entity: 'PharmacyRegistrationRequest',
            entityId: id,
            metadata: {
              pharmacyName: org.name,
              organizationId: org.id,
              ownerEmail: owner.email,
            },
          },
        });

        return { org, owner, request: updatedRequest };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    await NotificationService.send({
      organizationId: result.org.id,
      recipientEmail: result.owner.email,
      recipientName: result.owner.fullName,
      type: 'REGISTRATION_APPROVED',
      title: 'Pharmacy Registration Approved',
      message: `Congratulations! Your pharmacy "${result.org.name}" has been approved by the Platform Super Admin. You can now sign in with your account.`,
      entity: 'PharmacyRegistrationRequest',
      entityId: id,
      metadata: { organizationId: result.org.id, status: 'APPROVED' },
    });

    logger.info(`[Platform] Approved registration request '${result.org.name}' -> Org ${result.org.id}`);
    return {
      request: result.request,
      pharmacy: result.org,
      owner: {
        id: result.owner.id,
        fullName: result.owner.fullName,
        email: result.owner.email,
        username: result.owner.username,
      },
    };
  }

  static async rejectRequest(actorId: string, actorOrgId: string, id: string, reason: string) {
    if (!reason?.trim() || reason.trim().length < 5) {
      throw new AppError('A rejection reason (at least 5 characters) is required.', 400);
    }

    const existing = await prisma.pharmacyRegistrationRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Registration request not found.', 404);
    }
    if (existing.status === 'APPROVED') {
      throw new AppError('Cannot reject an already approved registration request.', 409);
    }
    if (existing.status === 'REJECTED') {
      throw new AppError('This registration request has already been rejected.', 409);
    }

    const now = new Date();
    const updated = await prisma.pharmacyRegistrationRequest.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: reason.trim(),
        reviewedById: actorId,
        reviewedAt: now,
      },
      select: SANITIZED_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_REGISTRATION_REJECTED',
        entity: 'PharmacyRegistrationRequest',
        entityId: id,
        metadata: { pharmacyName: updated.pharmacyName, reason: reason.trim() },
      },
    });

    await NotificationService.send({
      recipientEmail: updated.ownerEmail,
      recipientName: updated.ownerFullName,
      type: 'REGISTRATION_REJECTED',
      title: 'Pharmacy Registration Declined',
      message: `Your registration request for "${updated.pharmacyName}" was rejected. Reason: ${reason.trim()}`,
      entity: 'PharmacyRegistrationRequest',
      entityId: id,
      metadata: { status: 'REJECTED', reason: reason.trim() },
    });

    return updated;
  }

  static async requestMoreInfo(actorId: string, actorOrgId: string, id: string, notes: string) {
    if (!notes?.trim() || notes.trim().length < 5) {
      throw new AppError('Please describe the additional information required (at least 5 characters).', 400);
    }

    const existing = await prisma.pharmacyRegistrationRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Registration request not found.', 404);
    }
    if (existing.status === 'APPROVED') {
      throw new AppError('Cannot request more info for an already approved registration request.', 409);
    }
    if (existing.status === 'REJECTED') {
      throw new AppError('Cannot request more info for a rejected registration request.', 400);
    }

    const now = new Date();
    const updated = await prisma.pharmacyRegistrationRequest.update({
      where: { id },
      data: {
        status: 'NEEDS_INFORMATION',
        reviewNotes: notes.trim(),
        reviewedById: actorId,
        reviewedAt: now,
      },
      select: SANITIZED_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_REGISTRATION_INFO_REQUESTED',
        entity: 'PharmacyRegistrationRequest',
        entityId: id,
        metadata: { pharmacyName: updated.pharmacyName, notes: notes.trim() },
      },
    });

    await NotificationService.send({
      recipientEmail: updated.ownerEmail,
      recipientName: updated.ownerFullName,
      type: 'REGISTRATION_NEEDS_INFORMATION',
      title: 'Additional Information Required for Registration',
      message: `Action required for "${updated.pharmacyName}": ${notes.trim()}`,
      entity: 'PharmacyRegistrationRequest',
      entityId: id,
      metadata: { status: 'NEEDS_INFORMATION', notes: notes.trim() },
    });

    return updated;
  }
}

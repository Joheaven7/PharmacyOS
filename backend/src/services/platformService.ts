import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { PasswordUtil } from '../utils/password';
import { seedDemoPharmacy } from '../seed/demoSeed';
import { PLATFORM_ADMIN_ORG_ID } from '../seed/bootstrapSuperAdmin';
import { NotificationService } from './notificationService';
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_DEFINITIONS,
  DEFAULT_ROLE_PERMISSIONS,
} from './authService';

export type OrgStatusType = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE' | 'ARCHIVED';
export type PlatformRoleType = 'NONE' | 'PLATFORM_SUPER_ADMIN' | 'PLATFORM_SUPPORT';

export interface CreatePharmacyByAdminInput {
  name: string;
  legalName?: string;
  licenseNumber?: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  status?: OrgStatusType;
  isDemo?: boolean;
  ownerFullName: string;
  ownerEmail: string;
  ownerPhone?: string;
  ownerUsername?: string;
  ownerPassword: string;
}

export interface UpdatePharmacyByAdminInput {
  name?: string;
  legalName?: string;
  licenseNumber?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  isDemo?: boolean;
}

export class PlatformService {
  static async getOverview() {
    const [orgStats, userStats, recentRegistrations, recentAuditLogs] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          total: bigint;
          active: bigint;
          suspended: bigint;
          inactive: bigint;
          archived: bigint;
          demo: bigint;
        }>
      >`
        SELECT
          COUNT(*)::bigint AS total,
          COUNT(*) FILTER (WHERE "status"::text = 'ACTIVE')::bigint AS active,
          COUNT(*) FILTER (WHERE "status"::text = 'SUSPENDED')::bigint AS suspended,
          COUNT(*) FILTER (WHERE "status"::text = 'INACTIVE')::bigint AS inactive,
          COUNT(*) FILTER (WHERE "status"::text = 'ARCHIVED')::bigint AS archived,
          COUNT(*) FILTER (WHERE "isDemo" = true)::bigint AS demo
        FROM "organizations"
        WHERE "id" <> ${PLATFORM_ADMIN_ORG_ID}
      `,
      prisma.$queryRaw<Array<{ totalUsers: bigint; platformAdmins: bigint }>>`
        SELECT
          COUNT(*)::bigint AS "totalUsers",
          COUNT(*) FILTER (WHERE "platformRole"::text IN ('PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'))::bigint AS "platformAdmins"
        FROM "users"
      `,
      prisma.$queryRaw<
        Array<{ id: string; name: string; city: string | null; status: string; isDemo: boolean; createdAt: Date }>
      >`
        SELECT "id", "name", "city", "status"::text AS "status", "isDemo", "createdAt"
        FROM "organizations"
        WHERE "id" <> ${PLATFORM_ADMIN_ORG_ID}
        ORDER BY "createdAt" DESC
        LIMIT 6
      `,
      prisma.auditLog.findMany({
        include: {
          user: { select: { fullName: true, email: true } },
          organization: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
    ]);

    const os = orgStats[0] || { total: 0n, active: 0n, suspended: 0n, inactive: 0n, archived: 0n, demo: 0n };
    const us = userStats[0] || { totalUsers: 0n, platformAdmins: 0n };

    return {
      pharmacies: {
        total: Number(os.total),
        active: Number(os.active),
        suspended: Number(os.suspended),
        inactive: Number(os.inactive),
        archived: Number(os.archived),
        demo: Number(os.demo),
      },
      users: {
        total: Number(us.totalUsers),
        platformAdmins: Number(us.platformAdmins),
      },
      recentRegistrations,
      recentAuditLogs,
    };
  }

  static async listPharmacies(filters?: {
    search?: string;
    status?: string;
    isDemo?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        legalName: string | null;
        licenseNumber: string | null;
        email: string | null;
        phone: string | null;
        address: string | null;
        city: string | null;
        country: string | null;
        currency: string;
        timezone: string;
        status: string;
        approvalStatus: string;
        approvedById: string | null;
        approvedAt: Date | null;
        isDemo: boolean;
        createdAt: Date;
        ownerName: string | null;
        ownerEmail: string | null;
        userCount: bigint;
        medicineCount: bigint;
        saleCount: bigint;
        purchaseCount: bigint;
      }>
    >`
      SELECT
        o."id",
        o."name",
        o."legalName",
        o."licenseNumber",
        o."email",
        o."phone",
        o."address",
        o."city",
        o."country",
        o."currency",
        o."timezone",
        o."status"::text AS "status",
        o."approvalStatus"::text AS "approvalStatus",
        o."approvedById",
        o."approvedAt",
        o."isDemo",
        o."createdAt",
        (
          SELECT u."fullName" FROM "users" u
          JOIN "user_roles" ur ON ur."userId" = u."id"
          JOIN "roles" r ON r."id" = ur."roleId"
          WHERE u."organizationId" = o."id" AND r."code" = 'OWNER'
          ORDER BY u."createdAt" ASC LIMIT 1
        ) AS "ownerName",
        (
          SELECT u."email" FROM "users" u
          JOIN "user_roles" ur ON ur."userId" = u."id"
          JOIN "roles" r ON r."id" = ur."roleId"
          WHERE u."organizationId" = o."id" AND r."code" = 'OWNER'
          ORDER BY u."createdAt" ASC LIMIT 1
        ) AS "ownerEmail",
        (SELECT COUNT(*) FROM "users" u WHERE u."organizationId" = o."id")::bigint AS "userCount",
        (SELECT COUNT(*) FROM "medicines" m WHERE m."organizationId" = o."id")::bigint AS "medicineCount",
        (SELECT COUNT(*) FROM "sales" s WHERE s."organizationId" = o."id")::bigint AS "saleCount",
        (SELECT COUNT(*) FROM "purchases" p WHERE p."organizationId" = o."id")::bigint AS "purchaseCount"
      FROM "organizations" o
      WHERE o."id" <> ${PLATFORM_ADMIN_ORG_ID}
      ORDER BY o."createdAt" DESC
    `;

    const allMapped = rows.map((r) => ({
      id: r.id,
      name: r.name,
      legalName: r.legalName,
      licenseNumber: r.licenseNumber,
      email: r.email,
      phone: r.phone,
      address: r.address,
      city: r.city,
      country: r.country,
      currency: r.currency,
      timezone: r.timezone,
      status: r.status,
      approvalStatus: r.approvalStatus,
      approvedById: r.approvedById,
      approvedAt: r.approvedAt,
      isDemo: r.isDemo,
      createdAt: r.createdAt,
      ownerName: r.ownerName,
      ownerEmail: r.ownerEmail,
      counts: {
        users: Number(r.userCount),
        medicines: Number(r.medicineCount),
        sales: Number(r.saleCount),
        purchases: Number(r.purchaseCount),
      },
    }));

    // Unfiltered global stats for KPI cards
    const pendingRequestsCount = await prisma.pharmacyRegistrationRequest.count({
      where: { status: { in: ['PENDING', 'NEEDS_INFORMATION'] } },
    });

    const stats = {
      total: allMapped.length,
      active: allMapped.filter((p) => p.status === 'ACTIVE').length,
      suspended: allMapped.filter((p) => p.status === 'SUSPENDED').length,
      inactive: allMapped.filter((p) => p.status === 'INACTIVE').length,
      archived: allMapped.filter((p) => p.status === 'ARCHIVED').length,
      demo: allMapped.filter((p) => p.isDemo).length,
      pendingRequests: pendingRequestsCount,
    };

    let filtered = allMapped;

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.legalName && p.legalName.toLowerCase().includes(q)) ||
          (p.licenseNumber && p.licenseNumber.toLowerCase().includes(q)) ||
          (p.email && p.email.toLowerCase().includes(q)) ||
          (p.phone && p.phone.toLowerCase().includes(q)) ||
          (p.city && p.city.toLowerCase().includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q)) ||
          (p.ownerName && p.ownerName.toLowerCase().includes(q)) ||
          (p.ownerEmail && p.ownerEmail.toLowerCase().includes(q))
      );
    }

    if (filters?.status && ['ACTIVE', 'SUSPENDED', 'INACTIVE', 'ARCHIVED'].includes(filters.status.toUpperCase())) {
      filtered = filtered.filter((p) => p.status === filters.status!.toUpperCase());
    }

    if (filters?.isDemo === 'true') {
      filtered = filtered.filter((p) => p.isDemo);
    } else if (filters?.isDemo === 'false') {
      filtered = filtered.filter((p) => !p.isDemo);
    }

    if (filters?.startDate) {
      const start = new Date(`${filters.startDate}T00:00:00.000Z`);
      if (!isNaN(start.getTime())) {
        filtered = filtered.filter((p) => new Date(p.createdAt) >= start);
      }
    }

    if (filters?.endDate) {
      const end = new Date(`${filters.endDate}T23:59:59.999Z`);
      if (!isNaN(end.getTime())) {
        filtered = filtered.filter((p) => new Date(p.createdAt) <= end);
      }
    }

    const total = filtered.length;
    const page = filters?.page && filters.page > 0 ? filters.page : 1;
    const limit = filters?.limit && filters.limit > 0 ? Math.min(100, filters.limit) : 10;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;
    const paged = filtered.slice(startIdx, startIdx + limit);

    return {
      pharmacies: paged,
      stats,
      pagination: {
        total,
        page: safePage,
        limit,
        totalPages,
      },
    };
  }

  static async getPharmacyById(pharmacyId: string) {
    if (pharmacyId === PLATFORM_ADMIN_ORG_ID) {
      throw new AppError('Not found.', 404);
    }

    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        legalName: string | null;
        licenseNumber: string | null;
        email: string | null;
        phone: string | null;
        address: string | null;
        city: string | null;
        country: string | null;
        currency: string;
        timezone: string;
        status: string;
        approvalStatus: string;
        approvedById: string | null;
        approvedAt: Date | null;
        isDemo: boolean;
        createdAt: Date;
        updatedAt: Date;
        medicineCount: bigint;
        batchCount: bigint;
        saleCount: bigint;
        purchaseCount: bigint;
      }>
    >`
      SELECT
        o."id", o."name", o."legalName", o."licenseNumber", o."email", o."phone",
        o."address", o."city", o."country", o."currency", o."timezone",
        o."status"::text AS "status", o."approvalStatus"::text AS "approvalStatus",
        o."approvedById", o."approvedAt", o."isDemo", o."createdAt", o."updatedAt",
        (SELECT COUNT(*) FROM "medicines" m WHERE m."organizationId" = o."id")::bigint AS "medicineCount",
        (SELECT COUNT(*) FROM "batches" b WHERE b."organizationId" = o."id")::bigint AS "batchCount",
        (SELECT COUNT(*) FROM "sales" s WHERE s."organizationId" = o."id")::bigint AS "saleCount",
        (SELECT COUNT(*) FROM "purchases" p WHERE p."organizationId" = o."id")::bigint AS "purchaseCount"
      FROM "organizations" o
      WHERE o."id" = ${pharmacyId}
      LIMIT 1
    `;

    const org = rows[0];
    if (!org) {
      throw new AppError('Pharmacy not found.', 404);
    }

    const [users, auditLogs] = await Promise.all([
      prisma.user.findMany({
        where: { organizationId: pharmacyId },
        select: {
          id: true,
          fullName: true,
          email: true,
          username: true,
          phone: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          userRoles: { select: { role: { select: { code: true, name: true } } } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { organizationId: pharmacyId },
            { entity: 'Organization', entityId: pharmacyId },
          ],
        },
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    return {
      pharmacy: {
        id: org.id,
        name: org.name,
        legalName: org.legalName,
        licenseNumber: org.licenseNumber,
        email: org.email,
        phone: org.phone,
        address: org.address,
        city: org.city,
        country: org.country,
        currency: org.currency,
        timezone: org.timezone,
        status: org.status,
        approvalStatus: org.approvalStatus,
        approvedById: org.approvedById,
        approvedAt: org.approvedAt,
        isDemo: org.isDemo,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
        counts: {
          users: users.length,
          medicines: Number(org.medicineCount),
          batches: Number(org.batchCount),
          sales: Number(org.saleCount),
          purchases: Number(org.purchaseCount),
        },
      },
      users: users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        username: u.username,
        phone: u.phone,
        status: u.status,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        roles: u.userRoles.map((ur) => ur.role.code),
      })),
      auditLogs,
    };
  }

  static async createPharmacyByAdmin(
    actorId: string,
    actorOrgId: string,
    input: CreatePharmacyByAdminInput
  ) {
    if (!input.name?.trim()) throw new AppError('Pharmacy name is required.', 400);
    if (!input.ownerFullName?.trim()) throw new AppError('Owner full name is required.', 400);
    if (!input.ownerEmail?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.ownerEmail)) {
      throw new AppError('Valid owner email is required.', 400);
    }
    if (!input.ownerUsername?.trim() || input.ownerUsername.trim().length < 3) {
      throw new AppError('Owner username must be at least 3 characters.', 400);
    }

    const strength = PasswordUtil.validateStrength(input.ownerPassword || '');
    if (!strength.valid) {
      throw new AppError(strength.message || 'Owner password does not meet requirements.', 400);
    }

    const ownerEmail = input.ownerEmail.trim().toLowerCase();
    const ownerUsername = (
      input.ownerUsername?.trim() || ownerEmail.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '')
    ).toLowerCase();
    if (ownerUsername.length < 3) {
      throw new AppError('Owner username must be at least 3 characters.', 400);
    }

    // Check duplicate pharmacy license or name+city
    if (input.licenseNumber?.trim()) {
      const dupLicense = await prisma.organization.findFirst({
        where: { licenseNumber: input.licenseNumber.trim() },
      });
      if (dupLicense) {
        throw new AppError('A pharmacy with this license number is already registered.', 409);
      }
    }
    if (input.city?.trim()) {
      const dupNameCity = await prisma.organization.findFirst({
        where: {
          name: { equals: input.name.trim(), mode: 'insensitive' },
          city: { equals: input.city.trim(), mode: 'insensitive' },
        },
      });
      if (dupNameCity) {
        throw new AppError(
          `A pharmacy named '${input.name.trim()}' in '${input.city.trim()}' already exists.`,
          409
        );
      }
    }

    const status: OrgStatusType =
      input.status && ['ACTIVE', 'SUSPENDED', 'INACTIVE', 'ARCHIVED'].includes(input.status)
        ? input.status
        : 'ACTIVE';

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email: ownerEmail }, { username: ownerUsername }] },
    });
    if (existingUser) {
      throw new AppError('An account with this owner email or username already exists.', 409);
    }

    const passwordHash = await PasswordUtil.hash(input.ownerPassword);
    const now = new Date();

    // Ensure global default permissions exist outside interactive transaction
    await prisma.permission.createMany({
      data: DEFAULT_PERMISSIONS,
      skipDuplicates: true,
    });
    const allPermissions = await prisma.permission.findMany();
    const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

    const result = await prisma.$transaction(
      async (tx) => {
        const org = await tx.organization.create({
          data: {
            name: input.name.trim(),
            legalName: input.legalName?.trim() || input.name.trim(),
            licenseNumber: input.licenseNumber?.trim() || null,
            email: (input.email || ownerEmail).trim().toLowerCase(),
            phone: input.phone?.trim() || null,
            address: input.address?.trim() || null,
            city: input.city?.trim() || null,
            country: input.country?.trim() || 'Ethiopia',
            currency: input.currency?.trim().toUpperCase() || 'ETB',
            timezone: input.timezone?.trim() || 'Africa/Addis_Ababa',
            status,
            approvalStatus: 'APPROVED',
            approvedById: actorId,
            approvedAt: now,
            isDemo: Boolean(input.isDemo),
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
            email: ownerEmail,
            username: ownerUsername,
            passwordHash,
            fullName: input.ownerFullName.trim(),
            phone: input.ownerPhone?.trim() || input.phone?.trim() || null,
            status: 'ACTIVE',
          },
        });

        await tx.userRole.create({
          data: { userId: owner.id, roleId: ownerRole.id },
        });

        await tx.auditLog.create({
          data: {
            organizationId: actorOrgId,
            userId: actorId,
            action: 'PLATFORM_PHARMACY_CREATED',
            entity: 'Organization',
            entityId: org.id,
            metadata: {
              pharmacyName: org.name,
              ownerEmail,
              isDemo: Boolean(input.isDemo),
              status,
            },
          },
        });

        return { org, owner };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    logger.info(`[Platform] Registered new pharmacy '${result.org.name}' (owner: ${ownerEmail})`);

    await NotificationService.send({
      organizationId: result.org.id,
      recipientEmail: ownerEmail,
      recipientName: input.ownerFullName.trim(),
      type: 'PHARMACY_INVITATION',
      title: 'Welcome to PharmacyOS',
      message: `Your pharmacy "${result.org.name}" has been created and approved by the Platform Super Admin. Your owner account (${ownerEmail}) is ready.`,
      entity: 'Organization',
      entityId: result.org.id,
      metadata: { status, approvalStatus: 'APPROVED' },
    });

    return {
      pharmacy: {
        ...result.org,
        licenseNumber: input.licenseNumber?.trim() || null,
        status,
        approvalStatus: 'APPROVED',
        approvedById: actorId,
        approvedAt: now,
        isDemo: Boolean(input.isDemo),
      },
      owner: {
        id: result.owner.id,
        fullName: result.owner.fullName,
        email: result.owner.email,
        username: result.owner.username,
      },
    };
  }

  static async updatePharmacyInfo(
    actorId: string,
    actorOrgId: string,
    pharmacyId: string,
    input: UpdatePharmacyByAdminInput
  ) {
    if (pharmacyId === PLATFORM_ADMIN_ORG_ID) {
      throw new AppError('Cannot modify the platform system organization.', 403);
    }

    const existing = await prisma.organization.findUnique({ where: { id: pharmacyId } });
    if (!existing) {
      throw new AppError('Pharmacy not found.', 404);
    }

    if (input.name !== undefined && !input.name.trim()) {
      throw new AppError('Pharmacy name cannot be empty.', 400);
    }
    if (input.email !== undefined && input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
      throw new AppError('Invalid email format.', 400);
    }

    const updated = await prisma.organization.update({
      where: { id: pharmacyId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.legalName !== undefined ? { legalName: input.legalName.trim() || null } : {}),
        ...(input.email !== undefined ? { email: input.email.trim().toLowerCase() || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone.trim() || null } : {}),
        ...(input.address !== undefined ? { address: input.address.trim() || null } : {}),
        ...(input.city !== undefined ? { city: input.city.trim() || null } : {}),
        ...(input.country !== undefined ? { country: input.country.trim() || null } : {}),
        ...(input.currency !== undefined ? { currency: input.currency.trim().toUpperCase() || 'ETB' } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone.trim() || 'Africa/Addis_Ababa' } : {}),
      },
    });

    if (input.licenseNumber !== undefined) {
      await prisma.$executeRaw`
        UPDATE "organizations" SET "licenseNumber" = ${input.licenseNumber.trim() || null} WHERE "id" = ${pharmacyId}
      `;
    }
    if (input.isDemo !== undefined) {
      await prisma.$executeRaw`
        UPDATE "organizations" SET "isDemo" = ${Boolean(input.isDemo)} WHERE "id" = ${pharmacyId}
      `;
    }

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_PHARMACY_UPDATED',
        entity: 'Organization',
        entityId: pharmacyId,
        metadata: { pharmacyName: updated.name, changes: input } as any,
      },
    });

    return updated;
  }

  static async updatePharmacyStatus(
    actorId: string,
    actorOrgId: string,
    pharmacyId: string,
    status: OrgStatusType,
    reason?: string
  ) {
    if (!['ACTIVE', 'SUSPENDED', 'INACTIVE', 'ARCHIVED'].includes(status)) {
      throw new AppError('Invalid pharmacy status. Must be ACTIVE, SUSPENDED, INACTIVE, or ARCHIVED.', 400);
    }

    if (pharmacyId === PLATFORM_ADMIN_ORG_ID) {
      throw new AppError('Cannot modify the platform system organization.', 403);
    }

    const existing = await prisma.organization.findUnique({ where: { id: pharmacyId } });
    if (!existing) {
      throw new AppError('Pharmacy not found.', 404);
    }

    await prisma.$executeRaw`
      UPDATE "organizations"
      SET "status" = ${status}::"OrganizationStatus",
          "updatedAt" = NOW()
      WHERE "id" = ${pharmacyId}
    `;

    // If suspended/inactive/archived, revoke all active sessions for users in that pharmacy
    if (status !== 'ACTIVE') {
      await prisma.session.updateMany({
        where: { organizationId: pharmacyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_PHARMACY_STATUS_UPDATED',
        entity: 'Organization',
        entityId: pharmacyId,
        metadata: { pharmacyName: existing.name, newStatus: status, reason: reason || null },
      },
    });

    logger.info(`[Platform] Pharmacy '${existing.name}' status set to ${status}`);
    return { id: pharmacyId, name: existing.name, status };
  }

  static async deletePharmacy(
    actorId: string,
    actorOrgId: string,
    pharmacyId: string,
    confirmName: string
  ) {
    if (pharmacyId === PLATFORM_ADMIN_ORG_ID || pharmacyId === actorOrgId) {
      throw new AppError('Cannot delete the platform system or your own organization.', 403);
    }

    const existing = await prisma.organization.findUnique({ where: { id: pharmacyId } });
    if (!existing) {
      throw new AppError('Pharmacy not found.', 404);
    }

    if (!confirmName || confirmName.trim() !== existing.name) {
      throw new AppError(`Confirmation failed. Please type '${existing.name}' exactly to delete.`, 400);
    }

    // Safeguard: prevent accidental deletion of real pharmacies with business records
    const metaRows = await prisma.$queryRaw<Array<{ isDemo: boolean; saleCount: bigint; purchaseCount: bigint }>>`
      SELECT
        o."isDemo",
        (SELECT COUNT(*) FROM "sales" s WHERE s."organizationId" = o."id")::bigint AS "saleCount",
        (SELECT COUNT(*) FROM "purchases" p WHERE p."organizationId" = o."id")::bigint AS "purchaseCount"
      FROM "organizations" o
      WHERE o."id" = ${pharmacyId}
      LIMIT 1
    `;
    const meta = metaRows[0];
    if (meta && !meta.isDemo && (Number(meta.saleCount) > 0 || Number(meta.purchaseCount) > 0)) {
      throw new AppError(
        `Cannot delete real pharmacy '${existing.name}' because it has ${Number(meta.saleCount)} sale(s) and ${Number(meta.purchaseCount)} purchase(s). Archive it instead to preserve historical records.`,
        409
      );
    }

    await prisma.organization.delete({ where: { id: pharmacyId } });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_PHARMACY_DELETED',
        entity: 'Organization',
        entityId: pharmacyId,
        metadata: { deletedPharmacyName: existing.name },
      },
    });

    logger.warn(`[Platform] Pharmacy permanently deleted: ${existing.name} (${pharmacyId})`);
    return { deletedId: pharmacyId, name: existing.name };
  }

  static async listAllUsers(filters?: { search?: string; platformOnly?: boolean }) {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        email: string;
        username: string;
        fullName: string;
        status: string;
        platformRole: string;
        organizationId: string;
        organizationName: string;
        isDemoOrg: boolean;
        lastLoginAt: Date | null;
        createdAt: Date;
      }>
    >`
      SELECT
        u."id",
        u."email",
        u."username",
        u."fullName",
        u."status"::text AS "status",
        u."platformRole"::text AS "platformRole",
        u."organizationId",
        o."name" AS "organizationName",
        o."isDemo" AS "isDemoOrg",
        u."lastLoginAt",
        u."createdAt"
      FROM "users" u
      JOIN "organizations" o ON o."id" = u."organizationId"
      ORDER BY u."createdAt" DESC
      LIMIT 200
    `;

    let results = rows;
    if (filters?.platformOnly) {
      results = results.filter((u) => u.platformRole !== 'NONE');
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      results = results.filter(
        (u) =>
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.organizationName.toLowerCase().includes(q)
      );
    }

    return results;
  }

  static async updateUserStatus(
    actorId: string,
    actorOrgId: string,
    targetUserId: string,
    status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
  ) {
    if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
      throw new AppError('Status must be ACTIVE, INACTIVE, or SUSPENDED.', 400);
    }
    if (actorId === targetUserId && status !== 'ACTIVE') {
      throw new AppError('You cannot suspend or deactivate your own administrator account.', 400);
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { status },
    });

    if (status !== 'ACTIVE') {
      await prisma.session.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_USER_STATUS_UPDATED',
        entity: 'User',
        entityId: targetUserId,
        metadata: { email: user.email, previousStatus: user.status, newStatus: status },
      },
    });

    return { id: updated.id, email: updated.email, status: updated.status };
  }

  static async updateUserPlatformRole(
    actorId: string,
    actorOrgId: string,
    targetUserId: string,
    platformRole: PlatformRoleType
  ) {
    if (!['NONE', 'PLATFORM_SUPER_ADMIN', 'PLATFORM_SUPPORT'].includes(platformRole)) {
      throw new AppError('Invalid platformRole.', 400);
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    // Prevent demoting the last remaining PLATFORM_SUPER_ADMIN
    if (platformRole !== 'PLATFORM_SUPER_ADMIN') {
      const admins = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "users" WHERE "platformRole"::text = 'PLATFORM_SUPER_ADMIN'
      `;
      if (admins.length <= 1 && admins.some((a) => a.id === targetUserId)) {
        throw new AppError('Cannot demote the last remaining Platform Super Admin.', 400);
      }
    }

    await prisma.$executeRaw`
      UPDATE "users"
      SET "platformRole" = ${platformRole}::"PlatformRole",
          "updatedAt" = NOW()
      WHERE "id" = ${targetUserId}
    `;

    // Force fresh token verification by revoking existing sessions
    await prisma.session.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_ROLE_UPDATED',
        entity: 'User',
        entityId: targetUserId,
        metadata: { email: user.email, newPlatformRole: platformRole },
      },
    });

    return { id: user.id, email: user.email, platformRole };
  }

  static async revokeUserSessions(actorId: string, actorOrgId: string, targetUserId: string) {
    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    const result = await prisma.session.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_USER_SESSIONS_REVOKED',
        entity: 'User',
        entityId: targetUserId,
        metadata: { email: user.email, revokedCount: result.count },
      },
    });

    return { userId: targetUserId, revokedCount: result.count };
  }

  static async resetUserPassword(
    actorId: string,
    actorOrgId: string,
    targetUserId: string,
    newPassword: string
  ) {
    const strength = PasswordUtil.validateStrength(newPassword);
    if (!strength.valid) {
      throw new AppError(strength.message || 'Password does not meet security requirements.', 400);
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    const passwordHash = await PasswordUtil.hash(newPassword);
    await prisma.user.update({
      where: { id: targetUserId },
      data: { passwordHash },
    });

    await prisma.session.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_USER_PASSWORD_RESET',
        entity: 'User',
        entityId: targetUserId,
        metadata: { email: user.email },
      },
    });

    return { userId: targetUserId, email: user.email };
  }

  static async listPlatformAuditLogs(limit = 100) {
    return prisma.auditLog.findMany({
      include: {
        user: { select: { fullName: true, email: true } },
        organization: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(250, Math.max(10, limit)),
    });
  }

  static async listDemoPharmacies() {
    const result = await this.listPharmacies({ isDemo: 'true', page: 1, limit: 100 });
    return result.pharmacies;
  }

  /**
   * Safely resets ONLY a verified demo pharmacy (isDemo === true).
   * Never touches any real pharmacy tenant.
   */
  static async resetDemoPharmacy(actorId: string, actorOrgId: string, demoOrgId: string) {
    const rows = await prisma.$queryRaw<Array<{ id: string; name: string; isDemo: boolean }>>`
      SELECT "id", "name", "isDemo" FROM "organizations" WHERE "id" = ${demoOrgId} LIMIT 1
    `;
    const org = rows[0];
    if (!org) {
      throw new AppError('Demo pharmacy not found.', 404);
    }
    if (!org.isDemo) {
      throw new AppError('Security violation blocked: cannot reset a real (non-demo) pharmacy.', 403);
    }

    // Delete transactional records scoped strictly to this demo organization
    await prisma.$transaction(async (tx) => {
      await tx.alert.deleteMany({ where: { organizationId: demoOrgId } });
      await (tx as any).payment.deleteMany({ where: { organizationId: demoOrgId } });
      await tx.saleReturn.deleteMany({ where: { organizationId: demoOrgId } });
      await tx.sale.deleteMany({ where: { organizationId: demoOrgId } });
      await tx.stockMovement.deleteMany({ where: { organizationId: demoOrgId } });
      await (tx as any).supplierPayment.deleteMany({ where: { organizationId: demoOrgId } });
      await tx.purchase.deleteMany({ where: { organizationId: demoOrgId } });
      await (tx as any).expense.deleteMany({ where: { organizationId: demoOrgId } });
      await tx.batch.deleteMany({ where: { organizationId: demoOrgId } });
    });

    const summary = await seedDemoPharmacy({ force: true });

    await prisma.auditLog.create({
      data: {
        organizationId: actorOrgId,
        userId: actorId,
        action: 'PLATFORM_DEMO_RESET',
        entity: 'Organization',
        entityId: demoOrgId,
        metadata: { pharmacyName: org.name, reseeded: !summary.skipped },
      },
    });

    return { demoOrgId, name: org.name, summary };
  }
}

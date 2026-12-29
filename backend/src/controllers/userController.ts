import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { PasswordUtil } from '../utils/password';

export class UserController {
  static listUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId;
      if (!organizationId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const users = await prisma.user.findMany({
        where: { organizationId },
        select: {
          id: true,
          email: true,
          username: true,
          fullName: true,
          phone: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          userRoles: {
            select: {
              role: {
                select: {
                  code: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const formattedUsers = users.map((u) => ({
        id: u.id,
        email: u.email,
        username: u.username,
        fullName: u.fullName,
        phone: u.phone,
        status: u.status,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        roles: u.userRoles.map((ur) => ur.role.code),
      }));

      res.status(200).json({
        status: 'success',
        data: { users: formattedUsers },
      });
    } catch (error) {
      next(error);
    }
  };

  static getRoles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId;
      if (!organizationId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const roles = await prisma.role.findMany({
        where: {
          OR: [{ organizationId }, { organizationId: null }],
        },
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      });

      res.status(200).json({
        status: 'success',
        data: { roles },
      });
    } catch (error) {
      next(error);
    }
  };

  static createStaffUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId;
      if (!organizationId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const { email, username, password, fullName, phone, roleCode } = req.body;

      if (!email || !username || !password || !fullName || !roleCode) {
        throw new AppError('Missing required fields (email, username, password, fullName, roleCode).', 400);
      }

      const passwordValidation = PasswordUtil.validateStrength(password);
      if (!passwordValidation.valid) {
        throw new AppError(passwordValidation.message || 'Invalid password.', 400);
      }

      const targetRole = await prisma.role.findFirst({
        where: {
          organizationId,
          code: roleCode.toUpperCase(),
        },
      });

      if (!targetRole) {
        throw new AppError(`Role '${roleCode}' not found for this pharmacy.`, 404);
      }

      // Cashiers or Managers cannot assign OWNER role
      if (roleCode.toUpperCase() === 'OWNER' && !req.context.roles.includes('OWNER')) {
        throw new AppError('Only pharmacy owners can assign the OWNER role.', 403);
      }

      const existing = await prisma.user.findFirst({
        where: {
          organizationId,
          OR: [{ email }, { username }],
        },
      });

      if (existing) {
        throw new AppError('A staff account with this email or username already exists.', 409);
      }

      const passwordHash = await PasswordUtil.hash(password);

      const newUser = await prisma.$transaction(async (tx) => {
        const u = await tx.user.create({
          data: {
            organizationId,
            email: email.trim().toLowerCase(),
            username: username.trim().toLowerCase(),
            passwordHash,
            fullName: fullName.trim(),
            phone: phone ? String(phone).trim() : null,
            status: 'ACTIVE',
          },
        });

        await tx.userRole.create({
          data: {
            userId: u.id,
            roleId: targetRole.id,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId,
            userId: req.context.userId,
            action: 'USER_CREATED',
            entity: 'User',
            entityId: u.id,
            metadata: { email: u.email, roleCode: targetRole.code },
          },
        });

        return u;
      });

      res.status(201).json({
        status: 'success',
        message: `Staff member '${newUser.fullName}' created successfully with role ${targetRole.code}.`,
        data: {
          user: {
            id: newUser.id,
            email: newUser.email,
            username: newUser.username,
            fullName: newUser.fullName,
            roles: [targetRole.code],
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };

  static updateUserStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context?.organizationId;
      const currentUserId = req.context?.userId;
      if (!organizationId || !currentUserId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const { id } = req.params;
      const { status } = req.body;

      if (!status || !['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
        throw new AppError('Valid status is required: ACTIVE, INACTIVE, or SUSPENDED.', 400);
      }

      if (id === currentUserId && status !== 'ACTIVE') {
        throw new AppError('You cannot deactivate or suspend your own account.', 400);
      }

      const user = await prisma.user.findFirst({
        where: { id, organizationId },
        include: { userRoles: { include: { role: true } } },
      });

      if (!user) {
        throw new AppError('User not found in this organization.', 404);
      }

      const isTargetOwner = user.userRoles.some((ur) => ur.role.code === 'OWNER');
      if (isTargetOwner && status !== 'ACTIVE') {
        throw new AppError('Cannot deactivate a pharmacy OWNER account.', 403);
      }

      const updated = await prisma.user.update({
        where: { id },
        data: { status },
      });

      // If status changed to INACTIVE or SUSPENDED, revoke all active sessions for this user (TD-04)
      if (status !== 'ACTIVE') {
        await prisma.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      // Record audit log
      await prisma.auditLog.create({
        data: {
          organizationId,
          userId: currentUserId,
          action: 'USER_STATUS_UPDATED',
          entity: 'User',
          entityId: id,
          metadata: { previousStatus: user.status, newStatus: status, targetEmail: user.email },
        },
      });

      res.status(200).json({
        status: 'success',
        message: `User '${user.fullName}' status updated to ${status}.`,
        data: {
          user: {
            id: updated.id,
            email: updated.email,
            status: updated.status,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };

  static listPermissions = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const permissions = await prisma.permission.findMany({
        orderBy: [{ module: 'asc' }, { code: 'asc' }],
      });

      res.status(200).json({
        status: 'success',
        data: { permissions },
      });
    } catch (error) {
      next(error);
    }
  };

  static createRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId;
      const actorId = req.context.userId;
      if (!organizationId || !actorId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const { name, code, description, permissionCodes } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        throw new AppError('Role name must be at least 2 characters.', 400);
      }

      const normalizedCode = (typeof code === 'string' && code.trim().length > 0 ? code : name)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '');

      if (!normalizedCode) {
        throw new AppError('Valid role code is required.', 400);
      }

      const existing = await prisma.role.findUnique({
        where: {
          organizationId_code: {
            organizationId,
            code: normalizedCode,
          },
        },
      });

      if (existing) {
        throw new AppError(`Role '${normalizedCode}' already exists in this pharmacy.`, 409);
      }

      const codes: string[] = Array.isArray(permissionCodes)
        ? permissionCodes.filter((c): c is string => typeof c === 'string')
        : [];

      const validPermissions = codes.length > 0
        ? await prisma.permission.findMany({ where: { code: { in: codes } } })
        : [];

      const role = await prisma.$transaction(async (tx) => {
        const created = await tx.role.create({
          data: {
            organizationId,
            name: name.trim(),
            code: normalizedCode,
            description: description ? String(description).trim() : null,
            isSystem: false,
          },
        });

        if (validPermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: validPermissions.map((p) => ({
              roleId: created.id,
              permissionId: p.id,
            })),
          });
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            userId: actorId,
            action: 'ROLE_CREATED',
            entity: 'Role',
            entityId: created.id,
            metadata: {
              name: created.name,
              code: created.code,
              permissionCodes: validPermissions.map((p) => p.code),
            },
          },
        });

        return created;
      });

      res.status(201).json({
        status: 'success',
        message: `Role '${role.name}' created successfully.`,
        data: { role },
      });
    } catch (error) {
      next(error);
    }
  };

  static updateRolePermissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId;
      const actorId = req.context.userId;
      if (!organizationId || !actorId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const { id } = req.params;
      const { permissionCodes } = req.body;

      if (!Array.isArray(permissionCodes)) {
        throw new AppError('permissionCodes must be an array of permission code strings.', 400);
      }

      const role = await prisma.role.findFirst({
        where: { id, organizationId },
        include: { permissions: { include: { permission: true } } },
      });

      if (!role) {
        throw new AppError('Role not found in this organization.', 404);
      }

      if (role.code === 'OWNER' && role.isSystem) {
        throw new AppError('Cannot modify permissions of the OWNER system role.', 403);
      }

      const requestedCodes = permissionCodes.filter((c): c is string => typeof c === 'string');
      const matchedPermissions = requestedCodes.length > 0
        ? await prisma.permission.findMany({ where: { code: { in: requestedCodes } } })
        : [];

      const previousCodes = role.permissions.map((rp) => rp.permission.code);
      const newCodes = matchedPermissions.map((p) => p.code);

      await prisma.$transaction(async (tx) => {
        await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
        if (matchedPermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: matchedPermissions.map((p) => ({
              roleId: role.id,
              permissionId: p.id,
            })),
          });
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            userId: actorId,
            action: 'ROLE_PERMISSIONS_UPDATED',
            entity: 'Role',
            entityId: role.id,
            metadata: {
              roleCode: role.code,
              previousPermissions: previousCodes,
              newPermissions: newCodes,
            },
          },
        });
      });

      res.status(200).json({
        status: 'success',
        message: `Permissions updated for role '${role.name}'.`,
        data: { roleId: role.id, permissionCodes: newCodes },
      });
    } catch (error) {
      next(error);
    }
  };

  static updateUserRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.context.organizationId;
      const actorId = req.context.userId;
      if (!organizationId || !actorId) {
        throw new AppError('Tenant context missing.', 400);
      }

      const { id } = req.params;
      const { roleCode } = req.body;

      if (!roleCode || typeof roleCode !== 'string') {
        throw new AppError('roleCode is required.', 400);
      }

      const normalizedCode = roleCode.trim().toUpperCase();
      if (normalizedCode === 'OWNER' && !req.context.roles.includes('OWNER')) {
        throw new AppError('Only pharmacy owners can assign the OWNER role.', 403);
      }

      const targetUser = await prisma.user.findFirst({
        where: { id, organizationId },
        include: { userRoles: { include: { role: true } } },
      });

      if (!targetUser) {
        throw new AppError('User not found in this organization.', 404);
      }

      const targetRole = await prisma.role.findFirst({
        where: { organizationId, code: normalizedCode },
      });

      if (!targetRole) {
        throw new AppError(`Role '${normalizedCode}' not found for this pharmacy.`, 404);
      }

      const currentlyOwner = targetUser.userRoles.some((ur) => ur.role.code === 'OWNER');
      if (currentlyOwner && normalizedCode !== 'OWNER') {
        const ownerCount = await prisma.userRole.count({
          where: {
            role: { organizationId, code: 'OWNER' },
            user: { status: 'ACTIVE' },
          },
        });
        if (ownerCount <= 1) {
          throw new AppError('Cannot demote the last active OWNER of the pharmacy.', 400);
        }
      }

      const previousRoles = targetUser.userRoles.map((ur) => ur.role.code);

      await prisma.$transaction(async (tx) => {
        await tx.userRole.deleteMany({ where: { userId: targetUser.id } });
        await tx.userRole.create({
          data: {
            userId: targetUser.id,
            roleId: targetRole.id,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId,
            userId: actorId,
            action: 'USER_ROLE_UPDATED',
            entity: 'User',
            entityId: targetUser.id,
            metadata: {
              targetEmail: targetUser.email,
              previousRoles,
              newRoles: [targetRole.code],
            },
          },
        });

        // Revoke active sessions so updated permissions take effect immediately
        await tx.session.updateMany({
          where: { userId: targetUser.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });

      res.status(200).json({
        status: 'success',
        message: `Role for '${targetUser.fullName}' updated to ${targetRole.code}. User will need to sign in again.`,
        data: { userId: targetUser.id, roles: [targetRole.code] },
      });
    } catch (error) {
      next(error);
    }
  };
}

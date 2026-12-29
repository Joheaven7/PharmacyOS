import { PasswordUtil } from '../utils/password';
import { JWTUtil, SessionPayload } from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';
import { RegisterOwnerInput, LoginInput, ChangePasswordInput } from '../validators/authValidators';
import { logger } from '../utils/logger';
import { prisma } from '../lib/prisma';

// System default roles & initial permission sets
export const DEFAULT_PERMISSIONS = [
  { code: 'products.view', module: 'PRODUCTS', description: 'View product catalog' },
  { code: 'products.create', module: 'PRODUCTS', description: 'Create new products' },
  { code: 'products.edit', module: 'PRODUCTS', description: 'Modify existing products' },
  { code: 'products.archive', module: 'PRODUCTS', description: 'Archive products' },

  { code: 'inventory.view', module: 'INVENTORY', description: 'View inventory batches & stock' },
  { code: 'inventory.adjust', module: 'INVENTORY', description: 'Perform stock adjustments' },
  { code: 'inventory.receive', module: 'INVENTORY', description: 'Receive purchase stock' },

  { code: 'sales.view', module: 'SALES', description: 'View sales history' },
  { code: 'sales.create', module: 'SALES', description: 'Create POS sale' },
  { code: 'sales.return', module: 'SALES', description: 'Process customer returns' },
  { code: 'sales.discount', module: 'SALES', description: 'Apply discounts on POS sales' },

  { code: 'purchases.view', module: 'PURCHASES', description: 'View purchase invoices' },
  { code: 'purchases.create', module: 'PURCHASES', description: 'Create purchase orders' },

  { code: 'finance.view', module: 'FINANCE', description: 'View financial summaries and expenses' },
  { code: 'finance.manage', module: 'FINANCE', description: 'Manage expenses, supplier payments, and reconciliation' },

  { code: 'reports.view', module: 'REPORTS', description: 'View sales and inventory reports' },

  { code: 'users.view', module: 'USERS', description: 'View staff members' },
  { code: 'users.manage', module: 'USERS', description: 'Manage staff accounts & roles' },

  { code: 'settings.view', module: 'SETTINGS', description: 'View pharmacy settings' },
  { code: 'settings.manage', module: 'SETTINGS', description: 'Update pharmacy settings' },
];

export const DEFAULT_ROLE_DEFINITIONS = [
  { code: 'OWNER', name: 'Owner', description: 'Full system access & business administration' },
  { code: 'MANAGER', name: 'Manager', description: 'Pharmacy manager with inventory, purchasing, sales & report controls' },
  { code: 'PHARMACIST', name: 'Pharmacist', description: 'Licensed pharmacist handling catalog, dispensing, returns & expiry' },
  { code: 'CASHIER', name: 'Cashier', description: 'POS sales cashier with receipt and permitted return access' },
  { code: 'INVENTORY_STAFF', name: 'Inventory Staff', description: 'Inventory receiving, stock counts, and batch movement tracking' },
  { code: 'ACCOUNTANT', name: 'Accountant', description: 'Financial reports, expenses, supplier payments & reconciliation' },
] as const;

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  OWNER: DEFAULT_PERMISSIONS.map((p) => p.code),
  MANAGER: [
    'products.view', 'products.create', 'products.edit', 'products.archive',
    'inventory.view', 'inventory.adjust', 'inventory.receive',
    'sales.view', 'sales.create', 'sales.return', 'sales.discount',
    'purchases.view', 'purchases.create',
    'finance.view',
    'reports.view',
    'users.view',
    'settings.view',
  ],
  PHARMACIST: [
    'products.view', 'products.create', 'products.edit',
    'inventory.view', 'inventory.adjust', 'inventory.receive',
    'sales.view', 'sales.create', 'sales.return',
    'purchases.view',
    'reports.view',
  ],
  CASHIER: [
    'products.view',
    'inventory.view',
    'sales.view', 'sales.create', 'sales.return',
  ],
  INVENTORY_STAFF: [
    'products.view',
    'inventory.view', 'inventory.adjust', 'inventory.receive',
    'purchases.view',
  ],
  ACCOUNTANT: [
    'sales.view',
    'purchases.view',
    'inventory.view',
    'finance.view', 'finance.manage',
    'reports.view',
  ],
};

export class AuthService {
  static async registerOwner(input: RegisterOwnerInput, ipAddress?: string, userAgent?: string) {
    const passwordValidation = PasswordUtil.validateStrength(input.password);
    if (!passwordValidation.valid) {
      throw new AppError(passwordValidation.message || 'Invalid password.', 400);
    }

    // Check duplicate accounts across global or pending orgs
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: input.email }, { username: input.username }],
      },
    });

    if (existingUser) {
      throw new AppError('An account with this email or username already exists.', 409);
    }

    const passwordHash = await PasswordUtil.hash(input.password);

    // Ensure global default system permissions exist outside the interactive transaction
    // to avoid timing out on remote PostgreSQL connections (17 sequential round-trips).
    await prisma.permission.createMany({
      data: DEFAULT_PERMISSIONS,
      skipDuplicates: true,
    });
    const allPermissions = await prisma.permission.findMany();

    // Atomic transaction creating Organization, Default Roles, User, and UserRole binding
    const result = await prisma.$transaction(
      async (tx) => {
        // 1. Create Organization
        const org = await tx.organization.create({
          data: {
            name: input.pharmacyName,
            legalName: input.legalName || input.pharmacyName,
            email: input.email,
            phone: input.phone,
          },
        });

        // 2. Create System Roles for the Organization and bind default permissions
        const permissionByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

        await tx.role.createMany({
          data: DEFAULT_ROLE_DEFINITIONS.map((r) => ({
            organizationId: org.id,
            name: r.name,
            code: r.code,
            description: r.description,
            isSystem: true,
          })),
        });

        const orgRoles = await tx.role.findMany({
          where: { organizationId: org.id },
        });
        const ownerRole = orgRoles.find((r) => r.code === 'OWNER')!;

        const rolePermissionRows: { roleId: string; permissionId: string }[] = [];
        for (const role of orgRoles) {
          const codes = DEFAULT_ROLE_PERMISSIONS[role.code] || [];
          for (const code of codes) {
            const permissionId = permissionByCode.get(code);
            if (permissionId) {
              rolePermissionRows.push({ roleId: role.id, permissionId });
            }
          }
        }

        if (rolePermissionRows.length > 0) {
          await tx.rolePermission.createMany({
            data: rolePermissionRows,
            skipDuplicates: true,
          });
        }

        // 3. Create Owner User
        const user = await tx.user.create({
          data: {
            organizationId: org.id,
            email: input.email,
            username: input.username,
            passwordHash,
            fullName: input.fullName,
            phone: input.phone,
            status: 'ACTIVE',
          },
        });

        // Bind user to OWNER role
        await tx.userRole.create({
          data: {
            userId: user.id,
            roleId: ownerRole.id,
          },
        });

        // 4. Audit log entry
        await tx.auditLog.create({
          data: {
            organizationId: org.id,
            userId: user.id,
            action: 'REGISTER_OWNER',
            entity: 'Organization',
            entityId: org.id,
            metadata: { pharmacyName: org.name, ownerEmail: user.email },
            ipAddress,
            userAgent,
          },
        });

        return { org, user, roles: ['OWNER'], permissions: allPermissions.map((p) => p.code) };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const sessionPayload: SessionPayload = {
      userId: result.user.id,
      organizationId: result.org.id,
      email: result.user.email,
      fullName: result.user.fullName,
      roles: result.roles,
      permissions: result.permissions,
    };

    const token = JWTUtil.generateToken(sessionPayload);

    // Track active server-side session (TD-04)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.session.create({
      data: {
        organizationId: result.org.id,
        userId: result.user.id,
        token,
        ipAddress,
        userAgent,
        expiresAt,
      },
    });

    logger.info(`Pharmacy Owner registered successfully: ${result.user.email} (${result.org.name})`);

    return {
      user: {
        id: result.user.id,
        organizationId: result.org.id,
        organizationName: result.org.name,
        email: result.user.email,
        username: result.user.username,
        fullName: result.user.fullName,
        roles: result.roles,
        permissions: result.permissions,
      },
      token,
    };
  }

  static async login(input: LoginInput, ipAddress?: string, userAgent?: string) {
    const whereClause: any = {
      OR: [{ email: input.emailOrUsername }, { username: input.emailOrUsername }],
    };

    // Tenant scoping (TD-05)
    if (input.organizationId) {
      whereClause.organizationId = input.organizationId;
    }

    const candidateUsers = await prisma.user.findMany({
      where: whereClause,
      include: {
        organization: true,
        userRoles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (candidateUsers.length === 0) {
      logger.warn(`Failed login attempt for identifier: ${input.emailOrUsername}`);
      throw new AppError('Invalid credentials.', 401);
    }

    let user = candidateUsers[0];

    // If multiple candidate users exist across different organizations, disambiguate
    if (candidateUsers.length > 1) {
      const activeCandidates = candidateUsers.filter((u) => u.status === 'ACTIVE');
      const passwordMatchingCandidates: typeof candidateUsers = [];

      for (const candidate of activeCandidates) {
        const match = await PasswordUtil.compare(input.password, candidate.passwordHash);
        if (match) {
          passwordMatchingCandidates.push(candidate);
        }
      }

      if (passwordMatchingCandidates.length === 1) {
        user = passwordMatchingCandidates[0];
      } else if (passwordMatchingCandidates.length > 1) {
        throw new AppError(
          'Multiple pharmacy accounts match your credentials. Please specify your Organization ID during login.',
          400
        );
      } else {
        logger.warn(`Failed login (wrong password) for identifier: ${input.emailOrUsername}`);
        throw new AppError('Invalid credentials.', 401);
      }
    } else {
      if (user.status !== 'ACTIVE') {
        throw new AppError('Account is inactive or suspended. Please contact administrator.', 403);
      }

      const isPasswordValid = await PasswordUtil.compare(input.password, user.passwordHash);
      if (!isPasswordValid) {
        await prisma.auditLog.create({
          data: {
            organizationId: user.organizationId,
            userId: user.id,
            action: 'LOGIN_FAILED',
            entity: 'User',
            entityId: user.id,
            metadata: { identifier: input.emailOrUsername, reason: 'Invalid password' },
            ipAddress,
            userAgent,
          },
        });

        logger.warn(`Failed login (wrong password) for user: ${user.email}`);
        throw new AppError('Invalid credentials.', 401);
      }
    }

    // Enforce organization status & approval status for pharmacy users (platform admins excluded)
    const userPlatformRole = (user as any).platformRole || 'NONE';
    if (userPlatformRole === 'NONE' && user.organization) {
      const orgStatus = (user.organization as any).status;
      const orgApproval = (user.organization as any).approvalStatus;
      if (orgApproval && orgApproval !== 'APPROVED') {
        throw new AppError(
          `Your pharmacy registration is currently ${orgApproval}. Please wait for Platform Super Admin approval.`,
          403
        );
      }
      if (orgStatus && orgStatus !== 'ACTIVE') {
        throw new AppError(
          `Your pharmacy account is currently ${orgStatus}. Please contact platform support.`,
          403
        );
      }
    }

    // Extract roles and fine-grained permissions
    const roles = user.userRoles.map((ur) => ur.role.code);
    const permissionSet = new Set<string>();

    user.userRoles.forEach((ur) => {
      ur.role.permissions.forEach((rp) => {
        permissionSet.add(rp.permission.code);
      });
    });

    const permissions = Array.from(permissionSet);

    // Update last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Record Audit Log
    await prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        action: 'LOGIN_SUCCESS',
        entity: 'User',
        entityId: user.id,
        metadata: { loginTime: new Date() },
        ipAddress,
        userAgent,
      },
    });

    let platformRole: 'NONE' | 'PLATFORM_SUPER_ADMIN' | 'PLATFORM_SUPPORT' = 'NONE';
    try {
      const prRows = await prisma.$queryRaw<Array<{ platformRole: string }>>`
        SELECT "platformRole"::text AS "platformRole" FROM "users" WHERE "id" = ${user.id} LIMIT 1
      `;
      if (prRows[0]?.platformRole === 'PLATFORM_SUPER_ADMIN' || prRows[0]?.platformRole === 'PLATFORM_SUPPORT') {
        platformRole = prRows[0].platformRole;
      }
    } catch {
      platformRole = 'NONE';
    }

    const sessionPayload: SessionPayload = {
      userId: user.id,
      organizationId: user.organizationId,
      email: user.email,
      fullName: user.fullName,
      roles,
      permissions,
      platformRole,
    };

    const token = JWTUtil.generateToken(sessionPayload);

    // Track active server-side session (TD-04)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.session.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        token,
        ipAddress,
        userAgent,
        expiresAt,
      },
    });

    logger.info(`User logged in successfully: ${user.email} [Org: ${user.organization.name}]`);

    return {
      user: {
        id: user.id,
        organizationId: user.organizationId,
        organizationName: user.organization.name,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        roles,
        permissions,
        platformRole,
      },
      token,
    };
  }

  static async changePassword(
    organizationId: string,
    userId: string,
    input: ChangePasswordInput
  ) {
    const strength = PasswordUtil.validateStrength(input.newPassword);
    if (!strength.valid) {
      throw new AppError(strength.message || 'Password does not meet security requirements.', 400);
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, organizationId },
    });

    if (!user) {
      throw new AppError('User not found.', 404);
    }

    const isCurrentValid = await PasswordUtil.compare(input.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw new AppError('Current password is incorrect.', 400);
    }

    const newHash = await PasswordUtil.hash(input.newPassword);

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    // Invalidate existing active sessions for this user (enforces re-login across all devices)
    await prisma.session.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId,
        action: 'PASSWORD_CHANGED',
        entity: 'User',
        entityId: user.id,
      },
    });

    logger.info(`Password changed for user ${user.email} in organization ${organizationId}`);

    return { success: true };
  }

  static async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        organization: true,
        userRoles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new AppError('User account not found.', 404);
    }

    const roles = user.userRoles.map((ur) => ur.role.code);
    const permissionSet = new Set<string>();

    user.userRoles.forEach((ur) => {
      ur.role.permissions.forEach((rp) => {
        permissionSet.add(rp.permission.code);
      });
    });

    let platformRole: 'NONE' | 'PLATFORM_SUPER_ADMIN' | 'PLATFORM_SUPPORT' = 'NONE';
    try {
      const prRows = await prisma.$queryRaw<Array<{ platformRole: string }>>`
        SELECT "platformRole"::text AS "platformRole" FROM "users" WHERE "id" = ${user.id} LIMIT 1
      `;
      if (prRows[0]?.platformRole === 'PLATFORM_SUPER_ADMIN' || prRows[0]?.platformRole === 'PLATFORM_SUPPORT') {
        platformRole = prRows[0].platformRole;
      }
    } catch {
      platformRole = 'NONE';
    }

    return {
      id: user.id,
      organizationId: user.organizationId,
      organizationName: user.organization.name,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      status: user.status,
      roles,
      permissions: Array.from(permissionSet),
      platformRole,
    };
  }

  static async recordLogout(
    organizationId: string,
    userId: string,
    token?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (token) {
      await prisma.session.updateMany({
        where: { token, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId,
        action: 'LOGOUT',
        entity: 'User',
        entityId: userId,
        ipAddress,
        userAgent,
      },
    });
  }
}

import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import { PasswordUtil } from '../utils/password';

export const PLATFORM_ADMIN_ORG_ID = '00000000-0000-4000-8000-00000000a001';

/**
 * Secure initial Platform Super Admin bootstrap mechanism.
 *
 * Security invariants:
 * - Reads initial credentials strictly from environment variables (no hardcoded defaults).
 * - Validates password strength and hashes with bcryptjs (12 rounds).
 * - Never creates duplicate initial super administrators.
 * - Never allows public registration of PLATFORM_SUPER_ADMIN accounts.
 */
export async function bootstrapSuperAdminFromEnv(): Promise<{ created: boolean; reason?: string; email?: string }> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const fullName = process.env.SUPER_ADMIN_FULL_NAME?.trim() || 'Platform Super Admin';
  const username = process.env.SUPER_ADMIN_USERNAME?.trim().toLowerCase() || 'superadmin';

  if (!email || !password) {
    return { created: false, reason: 'SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD not configured' };
  }

  const strength = PasswordUtil.validateStrength(password);
  if (!strength.valid) {
    throw new Error(`SUPER_ADMIN_PASSWORD does not meet strength requirements: ${strength.message}`);
  }

  // Prevent accidental creation of multiple initial super administrators
  const existingAdmins = await prisma.$queryRaw<Array<{ id: string; email: string }>>`
    SELECT "id", "email"
    FROM "users"
    WHERE "platformRole"::text = 'PLATFORM_SUPER_ADMIN'
    LIMIT 1
  `;

  if (existingAdmins.length > 0) {
    logger.info('[Bootstrap] Platform Super Admin already exists — skipping initial creation.', {
      existingEmail: existingAdmins[0].email,
    });
    return { created: false, reason: 'Platform Super Admin already exists', email: existingAdmins[0].email };
  }

  const passwordHash = await PasswordUtil.hash(password);

  // Ensure a dedicated platform system organization exists for the Super Admin user record
  await prisma.organization.upsert({
    where: { id: PLATFORM_ADMIN_ORG_ID },
    update: {},
    create: {
      id: PLATFORM_ADMIN_ORG_ID,
      name: 'PharmacyOS Platform',
      legalName: 'PharmacyOS Global Administration',
      email,
      currency: 'ETB',
      timezone: 'Africa/Addis_Ababa',
      settings: { isPlatformSystemOrg: true },
    },
  });

  const existingUser = await prisma.user.findFirst({
    where: { email },
  });

  if (existingUser) {
    // Promote existing account matching SUPER_ADMIN_EMAIL safely
    await prisma.$executeRaw`
      UPDATE "users"
      SET "platformRole" = 'PLATFORM_SUPER_ADMIN'::"PlatformRole",
          "passwordHash" = ${passwordHash},
          "status" = 'ACTIVE'
      WHERE "id" = ${existingUser.id}
    `;
    await prisma.auditLog.create({
      data: {
        organizationId: existingUser.organizationId,
        userId: existingUser.id,
        action: 'PLATFORM_SUPER_ADMIN_BOOTSTRAPPED',
        entity: 'User',
        entityId: existingUser.id,
        metadata: { email, mode: 'promoted_existing' },
      },
    });
    logger.info(`[Bootstrap] Existing user ${email} promoted to PLATFORM_SUPER_ADMIN.`);
    return { created: true, email };
  }

  const user = await prisma.user.create({
    data: {
      organizationId: PLATFORM_ADMIN_ORG_ID,
      email,
      username,
      passwordHash,
      fullName,
      status: 'ACTIVE',
    },
  });

  await prisma.$executeRaw`
    UPDATE "users"
    SET "platformRole" = 'PLATFORM_SUPER_ADMIN'::"PlatformRole"
    WHERE "id" = ${user.id}
  `;

  await prisma.auditLog.create({
    data: {
      organizationId: PLATFORM_ADMIN_ORG_ID,
      userId: user.id,
      action: 'PLATFORM_SUPER_ADMIN_BOOTSTRAPPED',
      entity: 'User',
      entityId: user.id,
      metadata: { email, mode: 'created_new' },
    },
  });

  logger.info(`[Bootstrap] Initial PLATFORM_SUPER_ADMIN created: ${email}`);
  return { created: true, email };
}

export async function runSuperAdminBootstrapIfConfigured(): Promise<void> {
  try {
    await bootstrapSuperAdminFromEnv();
  } catch (error) {
    logger.warn('[Bootstrap] Super Admin bootstrap skipped due to error', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

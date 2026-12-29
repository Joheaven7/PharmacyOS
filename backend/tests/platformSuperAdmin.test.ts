import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { requirePlatformRole } from '../src/middleware/authMiddleware';
import { PlatformService } from '../src/services/platformService';
import { bootstrapSuperAdminFromEnv, PLATFORM_ADMIN_ORG_ID } from '../src/seed/bootstrapSuperAdmin';
import { prisma } from '../src/lib/prisma';

describe('Platform Super Admin & Authorization Boundary', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('requirePlatformRole Middleware', () => {
    it('should block pharmacy OWNER accounts (platformRole = NONE) with 403', () => {
      const middleware = requirePlatformRole('PLATFORM_SUPER_ADMIN');
      const req: any = {
        context: {
          user: { id: 'u1' },
          roles: ['OWNER'],
          platformRole: 'NONE',
        },
      };
      const next = vi.fn();
      middleware(req, {} as any, next);

      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0][0];
      expect(err).toBeDefined();
      expect(err.statusCode).toBe(403);
    });

    it('should allow PLATFORM_SUPER_ADMIN and restrict PLATFORM_SUPPORT from mutating routes', () => {
      const superOnly = requirePlatformRole('PLATFORM_SUPER_ADMIN');
      const supportReq: any = {
        context: {
          user: { id: 'u2' },
          roles: [],
          platformRole: 'PLATFORM_SUPPORT',
        },
      };
      const nextSupport = vi.fn();
      superOnly(supportReq, {} as any, nextSupport);
      expect(nextSupport.mock.calls[0][0]?.statusCode).toBe(403);

      const superReq: any = {
        context: {
          user: { id: 'u3' },
          roles: [],
          platformRole: 'PLATFORM_SUPER_ADMIN',
        },
      };
      const nextSuper = vi.fn();
      superOnly(superReq, {} as any, nextSuper);
      expect(nextSuper).toHaveBeenCalledWith();
    });
  });

  describe('Pharmacy Lifecycle & Safeguards', () => {
    it('should block modifying the platform system organization', async () => {
      await expect(
        PlatformService.updatePharmacyStatus('admin-1', PLATFORM_ADMIN_ORG_ID, PLATFORM_ADMIN_ORG_ID, 'SUSPENDED')
      ).rejects.toThrow(/Cannot modify the platform system organization/);
    });

    it('should revoke sessions when suspending a pharmacy', async () => {
      vi.spyOn(prisma.organization, 'findUnique').mockResolvedValue({
        id: 'org-1',
        name: 'Care Pharmacy',
      } as any);
      vi.spyOn(prisma, '$executeRaw').mockResolvedValue(1);
      const revokeSpy = vi.spyOn(prisma.session, 'updateMany').mockResolvedValue({ count: 3 } as any);
      const auditSpy = vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

      const res = await PlatformService.updatePharmacyStatus('admin-1', PLATFORM_ADMIN_ORG_ID, 'org-1', 'SUSPENDED', 'Non-payment');
      expect(res.status).toBe('SUSPENDED');
      expect(revokeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: 'org-1', revokedAt: null },
        })
      );
      expect(auditSpy).toHaveBeenCalled();
    });

    it('should require exact pharmacy name confirmation before deleting', async () => {
      vi.spyOn(prisma.organization, 'findUnique').mockResolvedValue({
        id: 'org-1',
        name: 'Care Pharmacy',
      } as any);

      await expect(
        PlatformService.deletePharmacy('admin-1', PLATFORM_ADMIN_ORG_ID, 'org-1', 'Wrong Name')
      ).rejects.toThrow(/Confirmation failed/);
    });
  });

  describe('Global User & Demo Isolation Safeguards', () => {
    it('should prevent demoting the last remaining PLATFORM_SUPER_ADMIN', async () => {
      vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
        id: 'admin-1',
        email: 'root@platform.local',
      } as any);
      vi.spyOn(prisma, '$queryRaw').mockResolvedValue([{ id: 'admin-1' }]);

      await expect(
        PlatformService.updateUserPlatformRole('admin-1', PLATFORM_ADMIN_ORG_ID, 'admin-1', 'NONE')
      ).rejects.toThrow(/last remaining Platform Super Admin/);
    });

    it('should refuse to reset a real (non-demo) pharmacy', async () => {
      vi.spyOn(prisma, '$queryRaw').mockResolvedValue([
        { id: 'org-real', name: 'Real Pharmacy', isDemo: false },
      ]);

      await expect(
        PlatformService.resetDemoPharmacy('admin-1', PLATFORM_ADMIN_ORG_ID, 'org-real')
      ).rejects.toThrow(/cannot reset a real \(non-demo\) pharmacy/);
    });
  });

  describe('Super Admin Bootstrap Safeguards', () => {
    it('should skip bootstrap when env credentials are not configured', async () => {
      delete process.env.SUPER_ADMIN_EMAIL;
      delete process.env.SUPER_ADMIN_PASSWORD;

      const res = await bootstrapSuperAdminFromEnv();
      expect(res.created).toBe(false);
    });

    it('should skip bootstrap when a Platform Super Admin already exists', async () => {
      process.env.SUPER_ADMIN_EMAIL = 'new@platform.local';
      process.env.SUPER_ADMIN_PASSWORD = 'StrongPassword123!';
      vi.spyOn(prisma, '$queryRaw').mockResolvedValue([
        { id: 'admin-existing', email: 'existing@platform.local' },
      ]);

      const res = await bootstrapSuperAdminFromEnv();
      expect(res.created).toBe(false);
      expect(res.email).toBe('existing@platform.local');
    });
  });
});

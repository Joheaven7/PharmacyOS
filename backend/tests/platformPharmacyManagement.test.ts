import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PlatformService } from '../src/services/platformService';
import { PLATFORM_ADMIN_ORG_ID } from '../src/seed/bootstrapSuperAdmin';
import { prisma } from '../src/lib/prisma';

describe('Super Admin — Complete Pharmacy Management Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const sampleRows = [
    {
      id: 'org-real-1',
      name: 'Abyssinia Care Pharmacy',
      legalName: 'Abyssinia Care PLC',
      licenseNumber: 'EFDA-001',
      email: 'info@abyssinia.et',
      phone: '+251911000001',
      address: 'Bole Road',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      currency: 'ETB',
      timezone: 'Africa/Addis_Ababa',
      status: 'ACTIVE',
      isDemo: false,
      createdAt: new Date('2026-11-10T10:00:00Z'),
      ownerName: 'Dr. Dawit',
      ownerEmail: 'dawit@abyssinia.et',
      userCount: 4n,
      medicineCount: 120n,
      saleCount: 55n,
      purchaseCount: 10n,
    },
    {
      id: 'org-demo-1',
      name: 'Selam Care Pharmacy',
      legalName: 'Selam Care PLC',
      licenseNumber: null,
      email: 'info@selamcare.et',
      phone: '+251116634500',
      address: 'Cameroon St',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      currency: 'ETB',
      timezone: 'Africa/Addis_Ababa',
      status: 'ACTIVE',
      isDemo: true,
      createdAt: new Date('2026-12-01T10:00:00Z'),
      ownerName: 'Dr. Abebe Bekele',
      ownerEmail: 'owner@selamcare.et',
      userCount: 6n,
      medicineCount: 60n,
      saleCount: 60n,
      purchaseCount: 8n,
    },
    {
      id: 'org-susp-1',
      name: 'Blue Nile Pharmacy',
      legalName: 'Blue Nile PLC',
      licenseNumber: 'EFDA-009',
      email: 'owner@bluenile.et',
      phone: '+251922000009',
      address: 'Piassa',
      city: 'Bahir Dar',
      country: 'Ethiopia',
      currency: 'ETB',
      timezone: 'Africa/Addis_Ababa',
      status: 'SUSPENDED',
      isDemo: false,
      createdAt: new Date('2026-12-15T10:00:00Z'),
      ownerName: 'Meron Hailu',
      ownerEmail: 'meron@bluenile.et',
      userCount: 2n,
      medicineCount: 15n,
      saleCount: 0n,
      purchaseCount: 0n,
    },
  ];

  it('should return paginated list, stats, and distinguish real vs demo pharmacies', async () => {
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue(sampleRows);

    const res = await PlatformService.listPharmacies({ page: 1, limit: 2 });
    expect(res.stats).toEqual({
      total: 3,
      active: 2,
      suspended: 1,
      inactive: 0,
      archived: 0,
      demo: 1,
    });
    expect(res.pharmacies).toHaveLength(2);
    expect(res.pagination).toEqual({ total: 3, page: 1, limit: 2, totalPages: 2 });
  });

  it('should search across name, owner, email, phone, and city', async () => {
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue(sampleRows);

    const byOwner = await PlatformService.listPharmacies({ search: 'Meron Hailu' });
    expect(byOwner.pharmacies).toHaveLength(1);
    expect(byOwner.pharmacies[0].id).toBe('org-susp-1');

    const byCity = await PlatformService.listPharmacies({ search: 'Bahir Dar' });
    expect(byCity.pharmacies).toHaveLength(1);
    expect(byCity.pharmacies[0].name).toBe('Blue Nile Pharmacy');

    const byDemo = await PlatformService.listPharmacies({ isDemo: 'true' });
    expect(byDemo.pharmacies).toHaveLength(1);
    expect(byDemo.pharmacies[0].name).toBe('Selam Care Pharmacy');

    const byStatus = await PlatformService.listPharmacies({ status: 'SUSPENDED' });
    expect(byStatus.pharmacies).toHaveLength(1);
  });

  it('should prevent deleting a real pharmacy that has sales or purchases', async () => {
    vi.spyOn(prisma.organization, 'findUnique').mockResolvedValue({
      id: 'org-real-1',
      name: 'Abyssinia Care Pharmacy',
    } as any);
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue([
      { isDemo: false, saleCount: 55n, purchaseCount: 10n },
    ]);

    await expect(
      PlatformService.deletePharmacy('admin-1', PLATFORM_ADMIN_ORG_ID, 'org-real-1', 'Abyssinia Care Pharmacy')
    ).rejects.toThrow(/Archive it instead/);
  });

  it('should allow updating pharmacy info and write audit log', async () => {
    vi.spyOn(prisma.organization, 'findUnique').mockResolvedValue({
      id: 'org-real-1',
      name: 'Abyssinia Care Pharmacy',
    } as any);
    vi.spyOn(prisma.organization, 'update').mockResolvedValue({
      id: 'org-real-1',
      name: 'Abyssinia Care Main',
      city: 'Addis Ababa',
    } as any);
    vi.spyOn(prisma, '$executeRaw').mockResolvedValue(1);
    const auditSpy = vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

    const updated = await PlatformService.updatePharmacyInfo(
      'admin-1',
      PLATFORM_ADMIN_ORG_ID,
      'org-real-1',
      { name: 'Abyssinia Care Main', licenseNumber: 'EFDA-2026-999' }
    );

    expect(updated.name).toBe('Abyssinia Care Main');
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'PLATFORM_PHARMACY_UPDATED' }),
      })
    );
  });
});

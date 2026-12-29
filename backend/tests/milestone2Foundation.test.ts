import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_DEFINITIONS,
  DEFAULT_ROLE_PERMISSIONS,
} from '../src/services/authService';
import { MedicineService } from '../src/services/medicineService';
import { MedicineValidators } from '../src/validators/medicineValidators';
import { prisma } from '../src/lib/prisma';

describe('Milestone 2: Foundation, RBAC Seeding & Category CRUD', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Default RBAC Role & Permission Definitions', () => {
    it('should define all 6 required business roles', () => {
      const codes = DEFAULT_ROLE_DEFINITIONS.map((r) => r.code);
      expect(codes).toContain('OWNER');
      expect(codes).toContain('MANAGER');
      expect(codes).toContain('PHARMACIST');
      expect(codes).toContain('CASHIER');
      expect(codes).toContain('INVENTORY_STAFF');
      expect(codes).toContain('ACCOUNTANT');
    });

    it('should bind valid non-empty permissions to every default role', () => {
      const allValidCodes = new Set(DEFAULT_PERMISSIONS.map((p) => p.code));

      for (const role of DEFAULT_ROLE_DEFINITIONS) {
        const assigned = DEFAULT_ROLE_PERMISSIONS[role.code];
        expect(assigned).toBeDefined();
        expect(assigned.length).toBeGreaterThan(0);

        for (const code of assigned) {
          expect(allValidCodes.has(code)).toBe(true);
        }
      }
    });

    it('should enforce principle of least privilege for CASHIER, INVENTORY_STAFF, and ACCOUNTANT', () => {
      expect(DEFAULT_ROLE_PERMISSIONS.CASHIER).toContain('sales.create');
      expect(DEFAULT_ROLE_PERMISSIONS.CASHIER).not.toContain('users.manage');
      expect(DEFAULT_ROLE_PERMISSIONS.CASHIER).not.toContain('settings.manage');

      expect(DEFAULT_ROLE_PERMISSIONS.INVENTORY_STAFF).toContain('inventory.receive');
      expect(DEFAULT_ROLE_PERMISSIONS.INVENTORY_STAFF).not.toContain('sales.create');
      expect(DEFAULT_ROLE_PERMISSIONS.INVENTORY_STAFF).not.toContain('finance.manage');

      expect(DEFAULT_ROLE_PERMISSIONS.ACCOUNTANT).toContain('finance.view');
      expect(DEFAULT_ROLE_PERMISSIONS.ACCOUNTANT).toContain('finance.manage');
      expect(DEFAULT_ROLE_PERMISSIONS.ACCOUNTANT).not.toContain('inventory.adjust');
    });
  });

  describe('Category Update & Delete API Logic', () => {
    it('should validate category update input and reject empty names', () => {
      expect(() => MedicineValidators.validateUpdateCategory({ name: '   ' })).toThrow(
        /Category name cannot be empty/
      );

      const valid = MedicineValidators.validateUpdateCategory({
        name: 'Antibiotics',
        description: 'Prescription antibiotics',
      });
      expect(valid.name).toBe('Antibiotics');
      expect(valid.description).toBe('Prescription antibiotics');
    });

    it('should update category and reject duplicate names within same tenant', async () => {
      vi.spyOn(prisma.category, 'findFirst').mockResolvedValue({
        id: 'cat-1',
        organizationId: 'org-1',
        name: 'Painkillers',
      } as any);

      vi.spyOn(prisma.category, 'findUnique').mockResolvedValue({
        id: 'cat-2',
        organizationId: 'org-1',
        name: 'Antibiotics',
      } as any);

      await expect(
        MedicineService.updateCategory('org-1', 'cat-1', { name: 'Antibiotics' })
      ).rejects.toThrow(/already exists/);

      vi.spyOn(prisma.category, 'findUnique').mockResolvedValue(null);
      const updateSpy = vi.spyOn(prisma.category, 'update').mockResolvedValue({
        id: 'cat-1',
        name: 'Analgesics',
      } as any);

      const updated = await MedicineService.updateCategory('org-1', 'cat-1', { name: 'Analgesics' });
      expect(updated.name).toBe('Analgesics');
      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: 'cat-1' },
        data: { name: 'Analgesics' },
      });
    });

    it('should reject deleting a category from another organization', async () => {
      vi.spyOn(prisma.category, 'findFirst').mockResolvedValue(null);

      await expect(MedicineService.deleteCategory('org-other', 'cat-1')).rejects.toThrow(
        /Category not found/
      );
    });

    it('should safely delete an existing category in the same organization', async () => {
      vi.spyOn(prisma.category, 'findFirst').mockResolvedValue({
        id: 'cat-1',
        organizationId: 'org-1',
        name: 'Old Category',
      } as any);

      const deleteSpy = vi.spyOn(prisma.category, 'delete').mockResolvedValue({
        id: 'cat-1',
        name: 'Old Category',
      } as any);

      const deleted = await MedicineService.deleteCategory('org-1', 'cat-1');
      expect(deleted.id).toBe('cat-1');
      expect(deleteSpy).toHaveBeenCalledWith({ where: { id: 'cat-1' } });
    });
  });
});

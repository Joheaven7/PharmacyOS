import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DEMO_ORG_ID,
  DEMO_USERS,
  demoUuid,
  isAutoSeedAllowed,
} from '../src/seed/constants';
import { DEMO_CATEGORIES, DEMO_MEDICINES } from '../src/seed/data/catalog';
import { DEMO_SUPPLIERS } from '../src/seed/data/suppliers';
import { DEMO_EXPENSE_CATEGORIES, DEMO_EXPENSES } from '../src/seed/data/expenses';
import { seedDemoPharmacy } from '../src/seed/demoSeed';
import { prisma } from '../src/lib/prisma';

describe('Automatic Demo Data Seeding', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.DISABLE_AUTO_DEMO_SEED;
  });

  describe('Environment Safety Guards', () => {
    it('must never allow automatic demo seeding in production or test mode', () => {
      expect(isAutoSeedAllowed('production')).toBe(false);
      expect(isAutoSeedAllowed('test')).toBe(false);
      expect(isAutoSeedAllowed('development')).toBe(true);
    });

    it('should respect DISABLE_AUTO_DEMO_SEED=true in development', () => {
      process.env.DISABLE_AUTO_DEMO_SEED = 'true';
      expect(isAutoSeedAllowed('development')).toBe(false);
    });
  });

  describe('Dataset Completeness & Integrity', () => {
    it('should define all 6 role users with unique emails, usernames, and IDs', () => {
      expect(DEMO_USERS).toHaveLength(6);
      const roles = new Set(DEMO_USERS.map((u) => u.roleCode));
      expect(roles).toEqual(
        new Set(['OWNER', 'MANAGER', 'PHARMACIST', 'CASHIER', 'INVENTORY_STAFF', 'ACCOUNTANT'])
      );
      expect(new Set(DEMO_USERS.map((u) => u.email)).size).toBe(6);
      expect(new Set(DEMO_USERS.map((u) => u.username)).size).toBe(6);
      expect(new Set(DEMO_USERS.map((u) => u.id)).size).toBe(6);
    });

    it('should provide 50–100 authentic medicines across valid categories', () => {
      expect(DEMO_MEDICINES.length).toBeGreaterThanOrEqual(50);
      expect(DEMO_MEDICINES.length).toBeLessThanOrEqual(100);
      const catKeys = new Set(DEMO_CATEGORIES.map((c) => c.key));
      for (const m of DEMO_MEDICINES) {
        expect(catKeys.has(m.categoryKey)).toBe(true);
        expect(m.purchasePrice).toBeGreaterThan(0);
        expect(m.sellingPrice).toBeGreaterThan(m.purchasePrice);
      }
    });

    it('should provide 5–10 suppliers and realistic expense definitions', () => {
      expect(DEMO_SUPPLIERS.length).toBeGreaterThanOrEqual(5);
      expect(DEMO_SUPPLIERS.length).toBeLessThanOrEqual(10);
      expect(DEMO_EXPENSE_CATEGORIES.length).toBeGreaterThanOrEqual(4);
      expect(DEMO_EXPENSES.length).toBeGreaterThanOrEqual(10);
    });

    it('should generate deterministic valid UUIDs', () => {
      const id1 = demoUuid('a300', 1);
      const id2 = demoUuid('a300', 1);
      const id3 = demoUuid('a300', 2);
      expect(id1).toBe(id2);
      expect(id1).not.toBe(id3);
      expect(id1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4000-[0-9a-f]{4}-[0-9a-f]{12}$/);
    });
  });

  describe('Idempotency Guard', () => {
    it('should skip seeding immediately when the demo pharmacy already exists with full data', async () => {
      vi.spyOn(prisma.organization, 'findUnique').mockResolvedValue({
        id: DEMO_ORG_ID,
        name: 'Selam Care Pharmacy',
      } as any);
      vi.spyOn(prisma.user, 'count').mockResolvedValue(6);
      vi.spyOn(prisma.medicine, 'count').mockResolvedValue(60);
      vi.spyOn(prisma.sale, 'count').mockResolvedValue(60);

      const upsertSpy = vi.spyOn(prisma.organization, 'upsert');
      const summary = await seedDemoPharmacy();

      expect(summary.skipped).toBe(true);
      expect(upsertSpy).not.toHaveBeenCalled();
    });
  });
});

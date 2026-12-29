/**
 * Stable deterministic identifiers and configuration for the PharmacyOS demo tenant.
 * Uses only valid hex UUIDs so PostgreSQL & Prisma accept them across restarts.
 */
export const DEMO_ORG_ID = '00000000-0000-4000-8000-00000000de01';
export const DEMO_ORG_NAME = 'Selam Care Pharmacy';
export const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'Demo@2026';

export const DEMO_USERS = [
  {
    id: '00000000-0000-4000-8001-000000000001',
    roleCode: 'OWNER',
    email: 'owner@selamcare.et',
    username: 'selam_owner',
    fullName: 'Dr. Abebe Bekele',
    phone: '+251911200001',
  },
  {
    id: '00000000-0000-4000-8001-000000000002',
    roleCode: 'MANAGER',
    email: 'manager@selamcare.et',
    username: 'selam_manager',
    fullName: 'Sara Tesfaye',
    phone: '+251911200002',
  },
  {
    id: '00000000-0000-4000-8001-000000000003',
    roleCode: 'PHARMACIST',
    email: 'pharmacist@selamcare.et',
    username: 'selam_pharmacist',
    fullName: 'Dawit Alemayehu',
    phone: '+251911200003',
  },
  {
    id: '00000000-0000-4000-8001-000000000004',
    roleCode: 'CASHIER',
    email: 'cashier@selamcare.et',
    username: 'selam_cashier',
    fullName: 'Hanna Girma',
    phone: '+251911200004',
  },
  {
    id: '00000000-0000-4000-8001-000000000005',
    roleCode: 'INVENTORY_STAFF',
    email: 'inventory@selamcare.et',
    username: 'selam_inventory',
    fullName: 'Yonas Kebede',
    phone: '+251911200005',
  },
  {
    id: '00000000-0000-4000-8001-000000000006',
    roleCode: 'ACCOUNTANT',
    email: 'accountant@selamcare.et',
    username: 'selam_accountant',
    fullName: 'Meron Tadesse',
    phone: '+251911200006',
  },
] as const;

export const DEMO_CUSTOMER_NAMES = [
  'Biniyam Haile', 'Tigist Mekonnen', 'Samuel Desta', 'Rahel Assefa', 'Natnael Solomon',
  'Bethlehem Fikru', 'Elias Worku', 'Hiwot Mulugeta', 'Tewodros Gebre', 'Selamawit Getachew',
  'Kaleab Kassahun', 'Eden Yoseph', 'Mikael Berhanu', 'Ruth Negash', 'Solomon Abate',
  'Nardos Teshome', 'Biruk Alemu', 'Frehiwot Lemma', 'Daniel Kifle', 'Mekdes Ayele',
  'Yared Zenebe', 'Aster Shiferaw', 'Henok Melaku', 'Genet Demissie', 'Robel Fantahun',
] as const;

/**
 * Generates a deterministic UUIDv4-formatted identifier from a category prefix (4 hex) and index.
 */
export function demoUuid(groupHex: string, index: number): string {
  const padded = index.toString(16).padStart(12, '0');
  return `00000000-0000-4000-${groupHex.padStart(4, '0')}-${padded}`;
}

/**
 * Automatic demo seeding is strictly restricted to development mode.
 * Never returns true in production or test environments.
 */
export function isAutoSeedAllowed(env = process.env.NODE_ENV): boolean {
  if (env === 'production' || env === 'test') return false;
  if (process.env.DISABLE_AUTO_DEMO_SEED === 'true') return false;
  return env === 'development';
}

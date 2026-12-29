export interface DemoExpenseCategoryDef {
  key: string;
  name: string;
  description: string;
}

export interface DemoExpenseDef {
  categoryKey: string;
  amount: number; // ETB
  description: string;
  daysAgo: number;
  paymentMethod: 'CASH' | 'CARD' | 'DIGITAL';
  reference: string;
}

export const DEMO_EXPENSE_CATEGORIES: DemoExpenseCategoryDef[] = [
  { key: 'rent', name: 'Rent & Lease', description: 'Monthly pharmacy shop lease' },
  { key: 'utilities', name: 'Utilities & Internet', description: 'Electricity, water, and broadband' },
  { key: 'salaries', name: 'Staff Salaries', description: 'Monthly payroll and allowances' },
  { key: 'logistics', name: 'Logistics & Delivery', description: 'Supplier delivery fees and cold-chain transport' },
  { key: 'licensing', name: 'Licensing & Maintenance', description: 'Regulatory renewals, calibration, and upkeep' },
];

export const DEMO_EXPENSES: DemoExpenseDef[] = [
  { categoryKey: 'rent', amount: 45000, description: 'Monthly shop rent — Bole Branch', daysAgo: 25, paymentMethod: 'DIGITAL', reference: 'EXP-RENT-01' },
  { categoryKey: 'salaries', amount: 68500, description: 'Monthly pharmacy staff payroll', daysAgo: 20, paymentMethod: 'DIGITAL', reference: 'EXP-PAY-01' },
  { categoryKey: 'utilities', amount: 4200, description: 'Electric power utility bill (cold-chain fridge)', daysAgo: 18, paymentMethod: 'CASH', reference: 'EXP-UTIL-01' },
  { categoryKey: 'utilities', amount: 2800, description: 'Ethio Telecom broadband internet', daysAgo: 16, paymentMethod: 'DIGITAL', reference: 'EXP-UTIL-02' },
  { categoryKey: 'logistics', amount: 3400, description: 'Cold-chain insulin delivery fee', daysAgo: 14, paymentMethod: 'CASH', reference: 'EXP-LOG-01' },
  { categoryKey: 'licensing', amount: 6500, description: 'EFDA annual premises inspection fee', daysAgo: 12, paymentMethod: 'CARD', reference: 'EXP-LIC-01' },
  { categoryKey: 'logistics', amount: 2150, description: 'Local courier restock transport', daysAgo: 10, paymentMethod: 'CASH', reference: 'EXP-LOG-02' },
  { categoryKey: 'licensing', amount: 1850, description: 'Barcode scanner & printer thermal paper', daysAgo: 8, paymentMethod: 'CASH', reference: 'EXP-SUP-01' },
  { categoryKey: 'utilities', amount: 1100, description: 'Water & sanitation service', daysAgo: 6, paymentMethod: 'CASH', reference: 'EXP-UTIL-03' },
  { categoryKey: 'licensing', amount: 3200, description: 'Refrigerator temperature logger calibration', daysAgo: 4, paymentMethod: 'CARD', reference: 'EXP-LIC-02' },
  { categoryKey: 'logistics', amount: 1750, description: 'Emergency antibiotic courier dispatch', daysAgo: 2, paymentMethod: 'DIGITAL', reference: 'EXP-LOG-03' },
  { categoryKey: 'utilities', amount: 950, description: 'Generator fuel reserve', daysAgo: 1, paymentMethod: 'CASH', reference: 'EXP-UTIL-04' },
];

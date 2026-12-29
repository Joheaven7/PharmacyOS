import { BatchStatus, PaymentMethod, PurchaseStatus, StockMovementType } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import { PasswordUtil } from '../utils/password';
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_DEFINITIONS,
  DEFAULT_ROLE_PERMISSIONS,
} from '../services/authService';
import {
  DEMO_CUSTOMER_NAMES,
  DEMO_ORG_ID,
  DEMO_ORG_NAME,
  DEMO_PASSWORD,
  DEMO_USERS,
  demoUuid,
  isAutoSeedAllowed,
} from './constants';
import { DEMO_CATEGORIES, DEMO_MEDICINES } from './data/catalog';
import { DEMO_SUPPLIERS } from './data/suppliers';
import { DEMO_EXPENSE_CATEGORIES, DEMO_EXPENSES } from './data/expenses';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number): Date => new Date(Date.now() + days * DAY_MS);

/**
 * Deterministic pseudo-random helper so seeded numbers are stable across runs.
 */
function seededInt(seed: number, min: number, max: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  const frac = x - Math.floor(x);
  return Math.floor(frac * (max - min + 1)) + min;
}

export interface DemoSeedSummary {
  skipped: boolean;
  organizationId: string;
  users: number;
  categories: number;
  medicines: number;
  batches: number;
  suppliers: number;
  purchases: number;
  sales: number;
  expenses: number;
  returns: number;
}

/**
 * Idempotently seeds a realistic Ethiopian demo pharmacy tenant into PostgreSQL.
 * Safe to call repeatedly: never deletes, resets, or modifies real pharmacy records.
 */
export async function seedDemoPharmacy(options?: { force?: boolean }): Promise<DemoSeedSummary> {
  // Fast idempotency check: if demo org already has full seeded dataset, skip immediately
  const existingOrg = await prisma.organization.findUnique({ where: { id: DEMO_ORG_ID } });
  if (existingOrg && !options?.force) {
    const [userCount, medCount, saleCount] = await Promise.all([
      prisma.user.count({ where: { organizationId: DEMO_ORG_ID } }),
      prisma.medicine.count({ where: { organizationId: DEMO_ORG_ID } }),
      prisma.sale.count({ where: { organizationId: DEMO_ORG_ID } }),
    ]);

    if (userCount >= DEMO_USERS.length && medCount >= DEMO_MEDICINES.length && saleCount >= 50) {
      logger.info(`[DemoSeed] Demo pharmacy '${DEMO_ORG_NAME}' already seeded — skipping.`);
      return {
        skipped: true,
        organizationId: DEMO_ORG_ID,
        users: userCount,
        categories: DEMO_CATEGORIES.length,
        medicines: medCount,
        batches: 0,
        suppliers: DEMO_SUPPLIERS.length,
        purchases: 0,
        sales: saleCount,
        expenses: DEMO_EXPENSES.length,
        returns: 0,
      };
    }
  }

  logger.info(`[DemoSeed] Initializing Ethiopian demo pharmacy '${DEMO_ORG_NAME}'...`);

  // 1. Organization (marked isDemo: true via parameterized SQL so it works even before prisma generate)
  await prisma.organization.upsert({
    where: { id: DEMO_ORG_ID },
    update: {},
    create: {
      id: DEMO_ORG_ID,
      name: DEMO_ORG_NAME,
      legalName: 'Selam Care Pharmacy PLC',
      phone: '+251116634500',
      email: 'info@selamcare.et',
      address: 'Bole Sub-City, Woreda 03, Cameroon Street',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      currency: 'ETB',
      timezone: 'Africa/Addis_Ababa',
      settings: {
        lowStockThreshold: 20,
        expiryWarningDays: 60,
        criticalExpiryDays: 30,
        receiptHeader: 'Selam Care Pharmacy — Addis Ababa',
        receiptFooter: 'Thank you for trusting us with your health!',
      },
    },
  });
  await prisma.$executeRaw`UPDATE "organizations" SET "isDemo" = true WHERE "id" = ${DEMO_ORG_ID}`;

  // 2. Global default permissions (idempotent batch insert)
  await prisma.permission.createMany({
    data: DEFAULT_PERMISSIONS,
    skipDuplicates: true,
  });
  const allPermissions = await prisma.permission.findMany();
  const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  // 3. System roles for the demo organization + default role permissions
  await prisma.role.createMany({
    data: DEFAULT_ROLE_DEFINITIONS.map((r) => ({
      organizationId: DEMO_ORG_ID,
      name: r.name,
      code: r.code,
      description: r.description,
      isSystem: true,
    })),
    skipDuplicates: true,
  });

  const orgRoles = await prisma.role.findMany({ where: { organizationId: DEMO_ORG_ID } });
  const roleByCode = new Map(orgRoles.map((r) => [r.code, r]));

  const rpRows: { roleId: string; permissionId: string }[] = [];
  for (const role of orgRoles) {
    for (const code of DEFAULT_ROLE_PERMISSIONS[role.code] || []) {
      const permissionId = permByCode.get(code);
      if (permissionId) rpRows.push({ roleId: role.id, permissionId });
    }
  }
  await prisma.rolePermission.createMany({ data: rpRows, skipDuplicates: true });

  // 4. Demo Users (all 6 roles, bcrypt hashed)
  const passwordHash = await PasswordUtil.hash(DEMO_PASSWORD);
  for (const u of DEMO_USERS) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {},
      create: {
        id: u.id,
        organizationId: DEMO_ORG_ID,
        email: u.email,
        username: u.username,
        passwordHash,
        fullName: u.fullName,
        phone: u.phone,
        status: 'ACTIVE',
      },
    });
    const role = roleByCode.get(u.roleCode);
    if (role) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: u.id, roleId: role.id } },
        update: {},
        create: { userId: u.id, roleId: role.id },
      });
    }
  }

  const ownerId = DEMO_USERS[0].id;
  const cashierId = DEMO_USERS[3].id;
  const inventoryUserId = DEMO_USERS[4].id;
  const accountantId = DEMO_USERS[5].id;

  // 5. Categories
  const categoryIdByKey = new Map<string, string>();
  for (let i = 0; i < DEMO_CATEGORIES.length; i++) {
    const cat = DEMO_CATEGORIES[i];
    const id = demoUuid('a100', i + 1);
    categoryIdByKey.set(cat.key, id);
    await prisma.category.upsert({
      where: { id },
      update: {},
      create: {
        id,
        organizationId: DEMO_ORG_ID,
        name: cat.name,
        description: cat.description,
      },
    });
  }

  // 6. Suppliers (7 Ethiopian pharmaceutical distributors)
  const supplierIds: string[] = [];
  for (let i = 0; i < DEMO_SUPPLIERS.length; i++) {
    const s = DEMO_SUPPLIERS[i];
    const id = demoUuid('a200', i + 1);
    supplierIds.push(id);
    await prisma.supplier.upsert({
      where: { id },
      update: {},
      create: {
        id,
        organizationId: DEMO_ORG_ID,
        name: s.name,
        contactPerson: s.contactPerson,
        phone: s.phone,
        email: s.email,
        address: s.address,
        notes: s.notes,
        active: true,
      },
    });
  }

  // 7. Medicines (60 authentic medicines)
  const medicineIds: string[] = [];
  for (let i = 0; i < DEMO_MEDICINES.length; i++) {
    const m = DEMO_MEDICINES[i];
    const id = demoUuid('a300', i + 1);
    medicineIds.push(id);
    const num = String(i + 1).padStart(3, '0');
    await prisma.medicine.upsert({
      where: { id },
      update: {},
      create: {
        id,
        organizationId: DEMO_ORG_ID,
        categoryId: categoryIdByKey.get(m.categoryKey),
        name: m.name,
        genericName: m.genericName,
        brandName: m.brandName,
        strength: m.strength,
        dosageForm: m.dosageForm,
        manufacturer: m.manufacturer,
        barcode: `6291000${String(i + 1001).padStart(6, '0')}`,
        sku: `SCP-${num}`,
        unit: m.unit,
        description: m.description,
        prescriptionRequired: m.prescriptionRequired,
        reorderLevel: m.reorderLevel,
        active: true,
      } as any,
    });
  }

  // 8. Batches & Stock (Multiple batches per medicine with healthy, low-stock, near-expiry, expired & quarantined)
  interface SeededBatchRef {
    id: string;
    medicineId: string;
    medicineIndex: number;
    batchNumber: string;
    expiryDate: Date;
    quantity: number;
    purchasePrice: number;
    sellingPrice: number;
    status: BatchStatus;
  }

  const sellableBatches: SeededBatchRef[] = [];
  const existingBatchCount = await prisma.batch.count({ where: { organizationId: DEMO_ORG_ID } });
  let batchSeq = 0;

  if (existingBatchCount === 0) {
    const batchRows: any[] = [];
    const movementRows: any[] = [];

    for (let i = 0; i < DEMO_MEDICINES.length; i++) {
      const m = DEMO_MEDICINES[i];
      const medId = medicineIds[i];
      const supplierId = supplierIds[i % supplierIds.length];

      // Primary active batch (healthy stock, 180–540 days expiry)
      batchSeq += 1;
      const b1Id = demoUuid('a400', batchSeq);
      const b1Qty = i % 9 === 0 ? Math.max(4, Math.floor(m.reorderLevel * 0.4)) : seededInt(i + 1, 80, 220);
      const b1Exp = daysFromNow(seededInt(i + 11, 180, 540));
      const b1Num = `ET-${2026}-${String(batchSeq).padStart(4, '0')}`;

      batchRows.push({
        id: b1Id,
        organizationId: DEMO_ORG_ID,
        medicineId: medId,
        batchNumber: b1Num,
        expiryDate: b1Exp,
        manufacturingDate: daysFromNow(-seededInt(i + 5, 90, 240)),
        receivedQuantity: b1Qty,
        quantity: b1Qty,
        purchasePrice: m.purchasePrice,
        sellingPrice: m.sellingPrice,
        supplierId,
        status: 'ACTIVE',
      });
      movementRows.push({
        organizationId: DEMO_ORG_ID,
        medicineId: medId,
        batchId: b1Id,
        type: 'PURCHASE' as StockMovementType,
        quantity: b1Qty,
        referenceType: 'DEMO_OPENING_STOCK',
        referenceId: b1Id,
        reason: `Opening inventory receipt (${b1Num})`,
        userId: inventoryUserId,
        createdAt: daysFromNow(-35),
      });
      sellableBatches.push({
        id: b1Id,
        medicineId: medId,
        medicineIndex: i,
        batchNumber: b1Num,
        expiryDate: b1Exp,
        quantity: b1Qty,
        purchasePrice: m.purchasePrice,
        sellingPrice: m.sellingPrice,
        status: 'ACTIVE',
      });

      // Secondary batch for first 30 medicines (FEFO testing: earlier or near-expiry)
      if (i < 30) {
        batchSeq += 1;
        const b2Id = demoUuid('a400', batchSeq);
        const isNearExpiry = i % 5 === 0;
        const b2Exp = isNearExpiry ? daysFromNow(seededInt(i + 20, 12, 55)) : daysFromNow(seededInt(i + 30, 95, 170));
        const b2Qty = seededInt(i + 40, 25, 90);
        const b2Num = `ET-${2026}-${String(batchSeq).padStart(4, '0')}`;

        batchRows.push({
          id: b2Id,
          organizationId: DEMO_ORG_ID,
          medicineId: medId,
          batchNumber: b2Num,
          expiryDate: b2Exp,
          manufacturingDate: daysFromNow(-300),
          receivedQuantity: b2Qty,
          quantity: b2Qty,
          purchasePrice: Math.round(m.purchasePrice * 0.96 * 100) / 100,
          sellingPrice: m.sellingPrice,
          supplierId: supplierIds[(i + 1) % supplierIds.length],
          status: 'ACTIVE',
        });
        movementRows.push({
          organizationId: DEMO_ORG_ID,
          medicineId: medId,
          batchId: b2Id,
          type: 'PURCHASE' as StockMovementType,
          quantity: b2Qty,
          referenceType: 'DEMO_OPENING_STOCK',
          referenceId: b2Id,
          reason: `Secondary batch receipt (${b2Num})`,
          userId: inventoryUserId,
          createdAt: daysFromNow(-42),
        });
        sellableBatches.push({
          id: b2Id,
          medicineId: medId,
          medicineIndex: i,
          batchNumber: b2Num,
          expiryDate: b2Exp,
          quantity: b2Qty,
          purchasePrice: Math.round(m.purchasePrice * 0.96 * 100) / 100,
          sellingPrice: m.sellingPrice,
          status: 'ACTIVE',
        });
      }

      // Expired batch sample for 4 medicines (never sold!)
      if (i % 15 === 2) {
        batchSeq += 1;
        const bExpId = demoUuid('a400', batchSeq);
        const bExpNum = `ET-EXP-${String(batchSeq).padStart(3, '0')}`;
        batchRows.push({
          id: bExpId,
          organizationId: DEMO_ORG_ID,
          medicineId: medId,
          batchNumber: bExpNum,
          expiryDate: daysFromNow(-seededInt(i + 3, 10, 45)),
          manufacturingDate: daysFromNow(-750),
          receivedQuantity: 15,
          quantity: 12,
          purchasePrice: m.purchasePrice,
          sellingPrice: m.sellingPrice,
          supplierId,
          status: 'EXPIRED',
        });
        movementRows.push({
          organizationId: DEMO_ORG_ID,
          medicineId: medId,
          batchId: bExpId,
          type: 'PURCHASE' as StockMovementType,
          quantity: 15,
          referenceType: 'DEMO_OPENING_STOCK',
          referenceId: bExpId,
          reason: `Historical batch (${bExpNum})`,
          userId: inventoryUserId,
          createdAt: daysFromNow(-400),
        });
      }
    }

    // Quarantined sample batch on medicine #1
    batchSeq += 1;
    const quarId = demoUuid('a400', batchSeq);
    batchRows.push({
      id: quarId,
      organizationId: DEMO_ORG_ID,
      medicineId: medicineIds[0],
      batchNumber: 'ET-QUAR-001',
      expiryDate: daysFromNow(220),
      manufacturingDate: daysFromNow(-120),
      receivedQuantity: 20,
      quantity: 20,
      purchasePrice: DEMO_MEDICINES[0].purchasePrice,
      sellingPrice: DEMO_MEDICINES[0].sellingPrice,
      supplierId: supplierIds[0],
      status: 'QUARANTINED',
    });

    await prisma.batch.createMany({ data: batchRows, skipDuplicates: true });
    await prisma.stockMovement.createMany({ data: movementRows, skipDuplicates: true });
  }

  // 9. Purchase Orders & Supplier Payments (8 POs covering COMPLETED, PARTIALLY_RECEIVED, SUBMITTED, DRAFT)
  const existingPurchaseCount = await prisma.purchase.count({ where: { organizationId: DEMO_ORG_ID } });
  if (existingPurchaseCount === 0) {
    const statuses: PurchaseStatus[] = [
      'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED',
      'PARTIALLY_RECEIVED', 'SUBMITTED', 'DRAFT', 'COMPLETED',
    ];

    for (let i = 0; i < statuses.length; i++) {
      const poId = demoUuid('a500', i + 1);
      const supplierId = supplierIds[i % supplierIds.length];
      const status = statuses[i];
      const medA = DEMO_MEDICINES[(i * 4) % DEMO_MEDICINES.length];
      const medB = DEMO_MEDICINES[(i * 4 + 1) % DEMO_MEDICINES.length];
      const qtyA = 50 + i * 10;
      const qtyB = 40 + i * 5;
      const subA = qtyA * medA.purchasePrice;
      const subB = qtyB * medB.purchasePrice;
      const subtotal = subA + subB;
      const discount = i % 3 === 0 ? 500 : 0;
      const total = subtotal - discount;
      const paidAmount =
        status === 'COMPLETED'
          ? (i % 2 === 0 ? total : Math.round(total * 0.6))
          : status === 'PARTIALLY_RECEIVED'
          ? Math.round(total * 0.35)
          : 0;

      await prisma.purchase.create({
        data: {
          id: poId,
          organizationId: DEMO_ORG_ID,
          supplierId,
          invoiceNumber: `PO-2026-${String(i + 101).padStart(4, '0')}`,
          purchaseDate: daysFromNow(-(28 - i * 3)),
          subtotal,
          discount,
          total,
          paidAmount,
          status,
          createdById: ownerId,
          items: {
            create: [
              {
                medicineId: medicineIds[(i * 4) % medicineIds.length],
                batchNumber: `POB-${i + 1}-A`,
                expiryDate: daysFromNow(365),
                quantity: qtyA,
                receivedQuantity: status === 'COMPLETED' ? qtyA : status === 'PARTIALLY_RECEIVED' ? Math.floor(qtyA / 2) : 0,
                purchasePrice: medA.purchasePrice,
                sellingPrice: medA.sellingPrice,
                subtotal: subA,
              },
              {
                medicineId: medicineIds[(i * 4 + 1) % medicineIds.length],
                batchNumber: `POB-${i + 1}-B`,
                expiryDate: daysFromNow(400),
                quantity: qtyB,
                receivedQuantity: status === 'COMPLETED' ? qtyB : 0,
                purchasePrice: medB.purchasePrice,
                sellingPrice: medB.sellingPrice,
                subtotal: subB,
              },
            ],
          },
        } as any,
      });

      if (paidAmount > 0) {
        await (prisma as any).supplierPayment.create({
          data: {
            organizationId: DEMO_ORG_ID,
            supplierId,
            purchaseId: poId,
            amount: paidAmount,
            paymentMethod: i % 2 === 0 ? 'DIGITAL' : 'CASH',
            reference: `SPAY-${2026}-${String(i + 1).padStart(3, '0')}`,
            notes: 'Demo supplier invoice settlement',
            paidById: accountantId,
            paidAt: daysFromNow(-(24 - i * 2)),
          },
        });
      }
    }
  }

  // 10. Historical Sales (60 realistic FEFO sales over last 30 days) + Payments + StockMovements + Returns
  const existingSaleCount = await prisma.sale.count({ where: { organizationId: DEMO_ORG_ID } });
  let createdSales = 0;
  let createdReturns = 0;

  if (existingSaleCount === 0 && sellableBatches.length > 0) {
    const paymentMethods: PaymentMethod[] = ['CASH', 'CASH', 'DIGITAL', 'CARD', 'CASH', 'DIGITAL'];
    const now = Date.now();

    for (let s = 0; s < 60; s++) {
      const saleId = demoUuid('a600', s + 1);
      const saleNumber = `SLM-2026-${String(s + 1).padStart(5, '0')}`;
      const daysAgo = Math.floor((60 - s) / 2); // Spread across last 30 days
      const saleDate = new Date(now - daysAgo * DAY_MS - seededInt(s + 1, 1, 8) * 3600000);
      const customerName = DEMO_CUSTOMER_NAMES[s % DEMO_CUSTOMER_NAMES.length];

      const itemCount = seededInt(s + 7, 1, 3);
      let subtotalCents = 0;
      const saleItems: Array<{
        medicineId: string;
        batchId: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }> = [];
      const saleMovements: any[] = [];

      for (let k = 0; k < itemCount; k++) {
        const targetMedIdx = (s * 3 + k * 5) % DEMO_MEDICINES.length;
        const medId = medicineIds[targetMedIdx];

        // Pick earliest expiring batch with stock (FEFO!)
        const candidates = sellableBatches
          .filter((b) => b.medicineId === medId && b.status === 'ACTIVE' && b.quantity > 1 && b.expiryDate > new Date())
          .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime());

        if (candidates.length === 0) continue;
        const chosen = candidates[0];
        const takeQty = Math.min(chosen.quantity - 1, seededInt(s + k + 13, 1, 4));
        if (takeQty <= 0) continue;

        chosen.quantity -= takeQty;
        const lineCents = Math.round(takeQty * chosen.sellingPrice * 100);
        subtotalCents += lineCents;

        saleItems.push({
          medicineId: medId,
          batchId: chosen.id,
          quantity: takeQty,
          unitPrice: chosen.sellingPrice,
          subtotal: lineCents / 100,
        });

        saleMovements.push({
          organizationId: DEMO_ORG_ID,
          medicineId: medId,
          batchId: chosen.id,
          type: 'SALE' as StockMovementType,
          quantity: -takeQty,
          referenceType: 'SALE',
          referenceId: saleId,
          reason: `POS Sale ${saleNumber} (${customerName})`,
          userId: cashierId,
          createdAt: saleDate,
        });
      }

      if (saleItems.length === 0) continue;

      const discountCents = s % 8 === 0 ? Math.min(subtotalCents, 2000) : 0; // 20 ETB occasional discount
      const totalCents = Math.max(0, subtotalCents - discountCents);
      const primaryMethod = paymentMethods[s % paymentMethods.length];

      await prisma.sale.create({
        data: {
          id: saleId,
          organizationId: DEMO_ORG_ID,
          saleNumber,
          cashierId,
          status: 'COMPLETED',
          subtotal: subtotalCents / 100,
          discount: discountCents / 100,
          tax: 0,
          total: totalCents / 100,
          paymentMethod: primaryMethod,
          createdAt: saleDate,
          items: { create: saleItems },
        } as any,
      });

      // Split payment on every 10th sale, single payment otherwise
      if (s % 10 === 4 && totalCents > 2000) {
        const halfCents = Math.floor(totalCents / 2);
        await (prisma as any).payment.createMany({
          data: [
            {
              organizationId: DEMO_ORG_ID,
              saleId,
              method: 'CASH',
              amount: halfCents / 100,
              createdAt: saleDate,
            },
            {
              organizationId: DEMO_ORG_ID,
              saleId,
              method: 'DIGITAL',
              amount: (totalCents - halfCents) / 100,
              reference: `TELEBIRR-${s + 1000}`,
              createdAt: saleDate,
            },
          ],
        });
      } else {
        await (prisma as any).payment.create({
          data: {
            organizationId: DEMO_ORG_ID,
            saleId,
            method: primaryMethod,
            amount: totalCents / 100,
            reference: primaryMethod === 'DIGITAL' ? `TELEBIRR-${s + 1000}` : null,
            createdAt: saleDate,
          },
        });
      }

      await prisma.stockMovement.createMany({ data: saleMovements });
      createdSales += 1;

      // Record 3 sample customer returns on early completed sales
      if (createdReturns < 3 && s >= 2 && s % 15 === 2) {
        const retItem = saleItems[0];
        const retId = demoUuid('a700', createdReturns + 1);
        const refundAmount = retItem.unitPrice;
        await prisma.saleReturn.create({
          data: {
            id: retId,
            organizationId: DEMO_ORG_ID,
            saleId,
            returnNumber: `RET-2026-0000${createdReturns + 1}`,
            cashierId,
            totalRefund: refundAmount,
            reason: createdReturns === 0 ? 'Unopened wrong strength exchanged' : 'Damaged outer strip returned',
            createdAt: new Date(saleDate.getTime() + 3600000),
            items: {
              create: [
                {
                  medicineId: retItem.medicineId,
                  batchId: retItem.batchId,
                  quantity: 1,
                  refundAmount,
                  condition: createdReturns === 0 ? 'SELLABLE' : 'DAMAGED',
                },
              ],
            },
          },
        });
        createdReturns += 1;
      }
    }

    // Persist decremented batch quantities back to PostgreSQL so ledger matches batch.quantity
    for (const b of sellableBatches) {
      await prisma.batch.update({
        where: { id: b.id },
        data: { quantity: b.quantity },
      });
    }
  }

  // 11. Expense Categories & Operating Expenses
  const expCatIdByKey = new Map<string, string>();
  for (let i = 0; i < DEMO_EXPENSE_CATEGORIES.length; i++) {
    const ec = DEMO_EXPENSE_CATEGORIES[i];
    const id = demoUuid('a800', i + 1);
    expCatIdByKey.set(ec.key, id);
    await (prisma as any).expenseCategory.upsert({
      where: { id },
      update: {},
      create: {
        id,
        organizationId: DEMO_ORG_ID,
        name: ec.name,
        description: ec.description,
      },
    });
  }

  const existingExpenses = await (prisma as any).expense.count({ where: { organizationId: DEMO_ORG_ID } });
  if (existingExpenses === 0) {
    for (let i = 0; i < DEMO_EXPENSES.length; i++) {
      const exp = DEMO_EXPENSES[i];
      await (prisma as any).expense.create({
        data: {
          id: demoUuid('a810', i + 1),
          organizationId: DEMO_ORG_ID,
          categoryId: expCatIdByKey.get(exp.categoryKey),
          amount: exp.amount,
          description: exp.description,
          expenseDate: daysFromNow(-exp.daysAgo),
          paymentMethod: exp.paymentMethod,
          reference: exp.reference,
          recordedById: accountantId,
        },
      });
    }
  }

  // 12. Alerts (Low Stock & Expiry Alerts)
  const existingAlerts = await prisma.alert.count({ where: { organizationId: DEMO_ORG_ID } });
  if (existingAlerts === 0) {
    const lowStockMeds = sellableBatches.filter((b) => b.quantity <= DEMO_MEDICINES[b.medicineIndex].reorderLevel).slice(0, 4);
    const expiringMeds = sellableBatches.filter((b) => b.expiryDate <= daysFromNow(60) && b.expiryDate > new Date()).slice(0, 4);

    for (const b of lowStockMeds) {
      await prisma.alert.create({
        data: {
          organizationId: DEMO_ORG_ID,
          type: 'LOW_STOCK',
          severity: 'WARNING',
          medicineId: b.medicineId,
          batchId: b.id,
          message: `Low stock alert: ${DEMO_MEDICINES[b.medicineIndex].name} (${b.quantity} remaining)`,
          status: 'UNRESOLVED',
        },
      });
    }
    for (const b of expiringMeds) {
      await prisma.alert.create({
        data: {
          organizationId: DEMO_ORG_ID,
          type: 'EXPIRING_SOON',
          severity: 'CRITICAL',
          medicineId: b.medicineId,
          batchId: b.id,
          message: `Batch ${b.batchNumber} (${DEMO_MEDICINES[b.medicineIndex].name}) expiring soon`,
          status: 'UNRESOLVED',
        },
      });
    }
  }

  // 13. Audit Log entry for demo bootstrap
  await prisma.auditLog.create({
    data: {
      organizationId: DEMO_ORG_ID,
      userId: ownerId,
      action: 'DEMO_DATA_SEEDED',
      entity: 'Organization',
      entityId: DEMO_ORG_ID,
      metadata: {
        pharmacyName: DEMO_ORG_NAME,
        medicines: DEMO_MEDICINES.length,
        suppliers: DEMO_SUPPLIERS.length,
        sales: createdSales,
        expenses: DEMO_EXPENSES.length,
      },
    },
  });

  logger.info(
    `[DemoSeed] Completed: ${DEMO_USERS.length} users, ${DEMO_MEDICINES.length} medicines, ${batchSeq} batches, ${DEMO_SUPPLIERS.length} suppliers, ${createdSales} sales, ${DEMO_EXPENSES.length} expenses.`
  );

  return {
    skipped: false,
    organizationId: DEMO_ORG_ID,
    users: DEMO_USERS.length,
    categories: DEMO_CATEGORIES.length,
    medicines: DEMO_MEDICINES.length,
    batches: batchSeq,
    suppliers: DEMO_SUPPLIERS.length,
    purchases: 8,
    sales: createdSales,
    expenses: DEMO_EXPENSES.length,
    returns: createdReturns,
  };
}

/**
 * Safely runs automatic demo seeding only in development mode.
 * Never throws so backend startup is not blocked by transient DB hiccups.
 */
export async function runAutoDemoSeedIfAllowed(): Promise<void> {
  if (!isAutoSeedAllowed()) {
    return;
  }
  try {
    await seedDemoPharmacy();
  } catch (error) {
    logger.warn('[DemoSeed] Automatic demo seeding skipped due to error', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

-- Milestone 4: Purchasing & Supplier Payments additive schema upgrades

-- 1. Extend PurchaseStatus enum
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'SUBMITTED';
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_RECEIVED';

-- 2. Add paidAmount on purchases
ALTER TABLE "purchases"
  ADD COLUMN IF NOT EXISTS "paidAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- 3. Add receivedQuantity on purchase_items
ALTER TABLE "purchase_items"
  ADD COLUMN IF NOT EXISTS "receivedQuantity" INTEGER NOT NULL DEFAULT 0;

-- Backfill receivedQuantity for already completed purchases
UPDATE "purchase_items" pi
SET "receivedQuantity" = pi."quantity"
FROM "purchases" p
WHERE pi."purchaseId" = p."id"
  AND p."status" = 'COMPLETED'
  AND pi."receivedQuantity" = 0;

-- 4. Create supplier_payments table
CREATE TABLE IF NOT EXISTS "supplier_payments" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "supplierId" TEXT NOT NULL,
  "purchaseId" TEXT,
  "amount" DECIMAL(12,2) NOT NULL,
  "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "reference" TEXT,
  "notes" TEXT,
  "paidById" TEXT NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "supplier_payments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "supplier_payments_organizationId_supplierId_idx"
  ON "supplier_payments"("organizationId", "supplierId");

CREATE INDEX IF NOT EXISTS "supplier_payments_purchaseId_idx"
  ON "supplier_payments"("purchaseId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_organizationId_fkey') THEN
    ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_supplierId_fkey') THEN
    ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_supplierId_fkey"
      FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_purchaseId_fkey') THEN
    ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_purchaseId_fkey"
      FOREIGN KEY ("purchaseId") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_paidById_fkey') THEN
    ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_paidById_fkey"
      FOREIGN KEY ("paidById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

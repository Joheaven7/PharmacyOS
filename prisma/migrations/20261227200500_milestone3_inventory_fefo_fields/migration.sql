-- Milestone 3: Inventory & FEFO additive schema upgrades

-- 1. Add RECALLED to BatchStatus enum
ALTER TYPE "BatchStatus" ADD VALUE IF NOT EXISTS 'RECALLED';

-- 2. Extend medicines with description, prescriptionRequired, and per-medicine reorderLevel
ALTER TABLE "medicines"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "prescriptionRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "reorderLevel" INTEGER NOT NULL DEFAULT 10;

-- 3. Extend batches with manufacturingDate and receivedQuantity
ALTER TABLE "batches"
  ADD COLUMN IF NOT EXISTS "manufacturingDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "receivedQuantity" INTEGER NOT NULL DEFAULT 0;

-- Backfill receivedQuantity from current quantity for existing rows where receivedQuantity = 0
UPDATE "batches" SET "receivedQuantity" = "quantity" WHERE "receivedQuantity" = 0 AND "quantity" > 0;

-- 4. Add FK constraint for batches.supplierId -> suppliers.id (idempotent guard)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'batches_supplierId_fkey'
  ) THEN
    ALTER TABLE "batches"
      ADD CONSTRAINT "batches_supplierId_fkey"
      FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

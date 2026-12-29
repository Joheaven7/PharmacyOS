-- Milestone 5: POS tax, idempotencyKey, and split payments table

-- 1. Extend sales table
ALTER TABLE "sales"
  ADD COLUMN IF NOT EXISTS "tax" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;

-- Unique constraint per tenant for idempotencyKey (PostgreSQL allows multiple NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS "sales_organizationId_idempotencyKey_key"
  ON "sales"("organizationId", "idempotencyKey");

-- 2. Create payments table for single & split payments
CREATE TABLE IF NOT EXISTS "payments" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "saleId" TEXT NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "reference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "payments_organizationId_saleId_idx"
  ON "payments"("organizationId", "saleId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_organizationId_fkey') THEN
    ALTER TABLE "payments" ADD CONSTRAINT "payments_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_saleId_fkey') THEN
    ALTER TABLE "payments" ADD CONSTRAINT "payments_saleId_fkey"
      FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

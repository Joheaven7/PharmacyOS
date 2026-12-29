-- Add isDemo flag to organizations to distinguish demo tenants from real pharmacies (additive, idempotent)
ALTER TABLE "organizations"
  ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;

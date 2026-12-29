-- Add optional pharmacy license/registration number on organizations (additive, idempotent)
ALTER TABLE "organizations"
  ADD COLUMN IF NOT EXISTS "licenseNumber" TEXT;

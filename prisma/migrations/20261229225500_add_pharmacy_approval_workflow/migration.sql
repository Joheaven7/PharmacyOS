-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable organizations
ALTER TABLE "organizations"
  ADD COLUMN IF NOT EXISTS "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS "approvedById" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);

-- CreateTable pharmacy_registration_requests
CREATE TABLE IF NOT EXISTS "pharmacy_registration_requests" (
  "id" TEXT NOT NULL,
  "pharmacyName" TEXT NOT NULL,
  "legalName" TEXT,
  "licenseNumber" TEXT,
  "pharmacyEmail" TEXT NOT NULL,
  "pharmacyPhone" TEXT,
  "address" TEXT,
  "city" TEXT,
  "country" TEXT NOT NULL DEFAULT 'Ethiopia',
  "ownerFullName" TEXT NOT NULL,
  "ownerEmail" TEXT NOT NULL,
  "ownerUsername" TEXT NOT NULL,
  "ownerPhone" TEXT,
  "passwordHash" TEXT NOT NULL,
  "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "reviewNotes" TEXT,
  "rejectionReason" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "approvedOrganizationId" TEXT,
  "invitationToken" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pharmacy_registration_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pharmacy_registration_requests_invitationToken_key"
  ON "pharmacy_registration_requests"("invitationToken");
CREATE INDEX IF NOT EXISTS "pharmacy_registration_requests_status_createdAt_idx"
  ON "pharmacy_registration_requests"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "pharmacy_registration_requests_ownerEmail_idx"
  ON "pharmacy_registration_requests"("ownerEmail");
CREATE INDEX IF NOT EXISTS "pharmacy_registration_requests_pharmacyEmail_idx"
  ON "pharmacy_registration_requests"("pharmacyEmail");

-- CreateTable notifications
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT,
  "recipientEmail" TEXT NOT NULL,
  "recipientName" TEXT,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "entity" TEXT,
  "entityId" TEXT,
  "channel" TEXT NOT NULL DEFAULT 'IN_APP_LOG',
  "status" TEXT NOT NULL DEFAULT 'SENT',
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "notifications_recipientEmail_createdAt_idx"
  ON "notifications"("recipientEmail", "createdAt");
CREATE INDEX IF NOT EXISTS "notifications_entity_entityId_idx"
  ON "notifications"("entity", "entityId");

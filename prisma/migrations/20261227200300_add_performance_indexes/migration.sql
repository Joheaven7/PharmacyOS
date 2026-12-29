-- Safe additive secondary indexes for tenant query performance (Milestone 2)

-- Batches: tenant + medicine + status lookup and expiry scanning
CREATE INDEX IF NOT EXISTS "batches_organizationId_medicineId_status_idx"
  ON "batches"("organizationId", "medicineId", "status");

CREATE INDEX IF NOT EXISTS "batches_organizationId_expiryDate_idx"
  ON "batches"("organizationId", "expiryDate");

-- Stock Movements: tenant ledger timeline and batch movement history
CREATE INDEX IF NOT EXISTS "stock_movements_organizationId_createdAt_idx"
  ON "stock_movements"("organizationId", "createdAt");

CREATE INDEX IF NOT EXISTS "stock_movements_batchId_createdAt_idx"
  ON "stock_movements"("batchId", "createdAt");

-- Sales: tenant sales timeline and reporting queries
CREATE INDEX IF NOT EXISTS "sales_organizationId_createdAt_idx"
  ON "sales"("organizationId", "createdAt");

-- Alerts: tenant unresolved/resolved alert filtering
CREATE INDEX IF NOT EXISTS "alerts_organizationId_status_idx"
  ON "alerts"("organizationId", "status");

-- Audit Logs: tenant audit history timeline
CREATE INDEX IF NOT EXISTS "audit_logs_organizationId_createdAt_idx"
  ON "audit_logs"("organizationId", "createdAt");

# PharmacyOS — Improvement Roadmap

**Created:** 2026-11-02
**Source:** Phase 0 audit findings from `PROJECT_BASELINE_AUDIT.md`, `FEATURE_STATUS.md`, and `TECHNICAL_DEBT.md`
**Approach:** Improve the existing system incrementally. Do not rebuild modules that already work. Address critical defects first, then stability, then completeness.

---

## Guiding Principles

1. Fix P0 and P1 defects before adding new features.
2. Preserve all existing working functionality.
3. Make small, testable, reviewable changes.
4. Add tests alongside every fix.
5. Do not change the technology stack without approval.
6. Each phase produces verifiable results before proceeding.

---

## Phase 1: Critical Security & Data Integrity Fixes

**Priority:** P0 — Must be done first
**Estimated Scope:** Small, focused changes
**Risk:** Low (targeted fixes, no architectural changes)

### 1.1 Remove Hardcoded JWT Secret Fallback
- **File:** `backend/src/config/index.ts`
- **Action:** Throw startup error if `SESSION_SECRET` env var is missing or < 32 chars.
- **Debt:** TD-02
- **Test:** Unit test that config throws without env var.

### 1.2 Singleton PrismaClient
- **Files:** All 14 service files
- **Action:** Create `backend/src/lib/prisma.ts` with singleton instance. Update all imports.
- **Debt:** TD-08
- **Test:** Verify single connection pool.

### 1.3 Migrate Monetary Fields to Decimal
- **Files:** `prisma/schema.prisma`, all services, controllers, frontend display
- **Action:** Change all `Float` monetary fields to `Decimal` with `@db.Decimal(12,2)`. Create Prisma migration. Update arithmetic to use `Decimal` methods or convert to integer minor-units.
- **Debt:** TD-01
- **Test:** Unit tests for monetary calculations with edge cases (e.g., 0.1 + 0.2).

### 1.4 Add Database CHECK Constraint on Batch Quantity
- **Action:** Add `CHECK (quantity >= 0)` on `batches` table via migration.
- **Debt:** Related to TD-03
- **Test:** Verify negative stock is rejected at DB level.

### 1.5 Add Vitest Configuration
- **File:** `backend/vitest.config.ts`
- **Action:** Create config with explicit test patterns, ensure all 13 test files execute.
- **Debt:** TD-12
- **Test:** All existing tests run and pass.

**Phase 1 Deliverables:**
- [x] Config fails fast without secrets (TD-02 resolved)
- [x] Singleton PrismaClient across all services and controllers (TD-08 resolved)
- [x] Decimal monetary fields with database migration (TD-01 resolved)
- [x] Negative stock DB CHECK constraint (batches_quantity_non_negative resolved)
- [x] All 13 test files executing and passing (34/34 tests, TD-12 resolved)

---

## Phase 2: Authentication & Authorization Hardening

**Priority:** P1
**Estimated Scope:** Medium
**Dependency:** Phase 1 complete

### 2.1 Fix Login Tenant Scoping
- **File:** `backend/src/services/authService.ts`
- **Action:** Either enforce globally unique emails or add organization disambiguation.
- **Debt:** TD-05
- **Test:** Integration test — two orgs with same email, each logs into correct org.

### 2.2 Add Server-Side Session Tracking
- **Action:** Add `Session` model to Prisma schema. Store active sessions. Validate session exists on each request. Enable session revocation.
- **Debt:** TD-04
- **Test:** Test that logout invalidates session, that expired sessions are rejected.

### 2.3 Enforce `requirePermission` on All Protected Routes
- **Files:** All route files in `backend/src/routes/`
- **Action:** Audit each route. Add appropriate `requirePermission('module.action')` middleware.
- **Debt:** TD-10 from Feature Status (routes not enforcing permissions)
- **Test:** Integration tests — user without permission gets 403.

### 2.4 Add Password Change Endpoint
- **Action:** New route `PUT /api/auth/change-password`. Require current password. Validate new password strength. Invalidate existing sessions.
- **Test:** Integration test for password change flow.

### 2.5 Add Account Status Management
- **Action:** New route `PATCH /api/users/:id/status`. Allow OWNER to activate/deactivate/suspend users.
- **Test:** Integration test — deactivated user cannot login.

### 2.6 Permission-Aware Frontend Navigation
- **File:** `frontend/components/layout/Sidebar.tsx`
- **Action:** Filter nav items based on `user.permissions` from `useAuth()`.
- **Test:** Visual verification.

**Phase 2 Deliverables:**
- [x] Tenant-scoped login (TD-05 resolved)
- [x] Server-side sessions with revocation (TD-04 resolved via Session model)
- [x] All routes enforce permissions (TD-10 resolved across all route files)
- [x] Password change (PUT /api/auth/change-password with session invalidation)
- [x] Account management (PATCH /api/users/:id/status with session revocation)
- [x] Permission-filtered sidebar (Sidebar.tsx dynamically filters nav items)

---

## Phase 3: Inventory Integrity & Concurrency

**Priority:** P1
**Estimated Scope:** Medium
**Dependency:** Phase 1 (Decimal migration) complete

### 3.1 Row-Level Locking for FEFO Deduction
- **File:** `backend/src/services/inventoryService.ts`
- **Action:** Use `SELECT ... FOR UPDATE` (via `$queryRaw` or Prisma extension) when reading batches for FEFO allocation within transactions.
- **Debt:** TD-03
- **Test:** Concurrent sale test — two simultaneous sales for stock of 10, one for 7 and one for 5. One must fail.

### 3.2 Fix StockMovement ReferenceId Backfill
- **File:** `backend/src/services/saleService.ts`
- **Action:** Restructure transaction: create Sale first (minimal data), then SaleItems and StockMovements with known `sale.id`.
- **Debt:** TD-06
- **Test:** Verify all StockMovements have correct `referenceId` after sale.

### 3.3 Fix Non-Sellable Return StockMovement
- **File:** `backend/src/services/returnService.ts`
- **Action:** Record actual physical quantity in StockMovement for quarantined/damaged returns (as negative), not `0`. Track that stock left inventory even if not re-sellable.
- **Debt:** TD-14 from Baseline Audit
- **Test:** Verify StockMovement ledger sums correctly after quarantined return.

### 3.4 Fix Batch Price Overwrite
- **File:** `backend/src/services/inventoryService.ts`, `purchaseService.ts`
- **Action:** When re-receiving into an existing batch, either create a new batch suffix or preserve historical cost. Document chosen approach.
- **Debt:** TD-14
- **Test:** Verify COGS calculation is correct after re-receiving at different prices.

**Phase 3 Deliverables:**
- [x] Concurrent oversell prevented (FOR UPDATE row locking + fail-fast stock validation, TD-03 resolved)
- [x] StockMovement references reliable (Direct pre-generated UUID link without post-hoc string updates, TD-06 resolved)
- [x] Return movements auditable (Customer physical return + explicit write-off movement for non-sellables, TD-14 resolved)
- [x] Batch cost data preserved (Weighted Average Cost valuation on batch restock, TD-14 resolved)

---

## Phase 4: Purchase Workflow & Supplier Management

**Priority:** P1-P2
**Estimated Scope:** Medium
**Dependency:** Phase 3 complete

### 4.1 Implement DRAFT → COMPLETED Purchase Workflow
- **File:** `backend/src/services/purchaseService.ts`
- **Action:** Split into `createPurchaseDraft` (no stock change) and `receivePurchase` (stock change + transition to COMPLETED). Add `CANCELLED` handling.
- **Debt:** TD-07
- **Test:** Verify stock unchanged for DRAFT, increases on receive, no double-receive.

### 4.2 Add Supplier Update/Deactivate
- **File:** `backend/src/services/supplierService.ts`
- **Action:** Add update and soft-deactivate methods.
- **Test:** CRUD integration tests.

### 4.3 Add Supplier Search
- **Action:** Add search parameter to `listSuppliers`.
- **Test:** Search by name.

**Phase 4 Deliverables:**
- [x] Two-step purchase receiving (DRAFT -> COMPLETED workflow with unallocated drafts & double-receive protection, TD-07 resolved)
- [x] Supplier full CRUD (Create, Read, Update with duplicate checks, Soft-deactivate)
- [x] Supplier search (Case-insensitive search across name, contact person, phone, email)

---

## Phase 5: Frontend Quality & Usability

**Priority:** P2
**Estimated Scope:** Large (frontend refactoring)
**Dependency:** Can proceed in parallel with Phase 3-4

### 5.1 Set Up TanStack Query
- **Action:** Create `QueryClientProvider` in root layout. Create typed API hooks module.
- **Debt:** TD-10
- **Test:** Verify data fetching, caching, loading states.

### 5.2 Extract Page Components
- **Files:** All page files in `frontend/app/`
- **Action:** Extract reusable sub-components from monolithic pages.
- **Debt:** TD-11
- **Target:** No page file > 200 lines.

### 5.3 Fix Currency Display
- **File:** `frontend/lib/utils.ts`
- **Action:** `formatCurrency` should use organization's currency (ETB), not hardcoded USD.
- **Test:** Verify ETB formatting.

### 5.4 Add Category CRUD
- **Action:** Add update/delete category endpoints and frontend UI.
- **Test:** Integration tests.

### 5.5 Role & Permission Management UI
- **Action:** Admin page for viewing/editing roles, assigning permissions, managing user roles.
- **Test:** OWNER can create custom roles.

**Phase 5 Deliverables:**
- [ ] TanStack Query integrated
- [ ] Component extraction complete
- [ ] ETB currency
- [ ] Full category management
- [ ] Role/permission admin UI

---

## Phase 6: Validation & Error Handling

**Priority:** P2
**Estimated Scope:** Medium

### 6.1 Adopt Zod Validation
- **Files:** All 7 validator files
- **Action:** Install Zod. Create Zod schemas. Replace manual validators incrementally. Infer TypeScript types from schemas.
- **Debt:** TD-09
- **Test:** Existing validation tests pass with Zod.

### 6.2 Structured Logging
- **File:** `backend/src/utils/logger.ts`
- **Action:** Replace console logger with Pino or Winston. Add log levels, JSON output, request correlation.
- **Debt:** TD-13
- **Test:** Verify structured output.

### 6.3 Environment Validation
- **File:** `backend/src/config/index.ts`
- **Action:** Validate all required env vars at startup. Use Zod for env schema.
- **Test:** Missing vars cause startup failure.

**Phase 6 Deliverables:**
- [ ] Zod validation across all modules
- [ ] Structured logging
- [ ] Env validation

---

## Phase 7: Testing & Quality Assurance

**Priority:** P2
**Estimated Scope:** Large (ongoing)
**Dependency:** All functional phases provide testable endpoints

### 7.1 Integration Test Infrastructure
- **Action:** Create test database setup/teardown. Create test helper for authenticated requests. Create seed data utilities.

### 7.2 Critical Business Flow Tests
Per SRS Section 7.3:
1. Sale reduces correct batch quantities.
2. FEFO selects correct batches.
3. Expired batch cannot be sold.
4. Failed sale does not reduce inventory.
5. Concurrent sales cannot oversell.
6. Duplicate receiving does not increase inventory twice.
7. Return follows inspection workflow.
8. Unauthorized users cannot perform restricted actions.
9. Organization A cannot access Organization B's records.
10. Financial calculations use exact monetary arithmetic.
11. Retried operations do not create duplicate transactions.
12. Historical stock movements remain intact.

### 7.3 E2E Workflow Tests
- Login → Create product → Register batch → Create purchase → Receive → Scan → Sell → Verify stock → Generate report.

**Phase 7 Deliverables:**
- [ ] Test infrastructure
- [ ] All 12 critical business tests
- [ ] At least 1 E2E workflow test

---

## Phase 8: Reports, Alerts & Dashboard Polish

**Priority:** P2-P3
**Estimated Scope:** Medium
**Dependency:** Phase 3 (data integrity) complete

### 8.1 Verify Dashboard Accuracy
- **Action:** Cross-check dashboard metrics against raw DB queries. Fix any discrepancies.

### 8.2 CSV Export Verification
- **Action:** Test CSV download for all report types.

### 8.3 Alert Deduplication Review
- **Action:** Verify that resolved alerts can re-trigger if the condition recurs. Verify dismissed alerts don't re-trigger.

### 8.4 Receipt Printing
- **Action:** Add `window.print()` or PDF generation for POS receipts.

**Phase 8 Deliverables:**
- [ ] Dashboard metrics verified
- [ ] CSV exports working
- [ ] Alert lifecycle verified
- [ ] Receipt printing

---

## Phase 9: Production Readiness

**Priority:** P1 (pre-launch gate)
**Estimated Scope:** Medium
**Dependency:** All P0/P1 fixes complete

### 9.1 Production Environment Configuration
- Add `CORS_ORIGIN` to production config.
- Validate all env vars.
- Set secure cookie settings.
- Configure database connection pooling.

### 9.2 Database Backup & Restore
- Create backup script (pg_dump).
- Test restore procedure.

### 9.3 Production Build Verification
- Build backend and frontend.
- Verify no TypeScript errors.
- Run all tests.

### 9.4 Security Hardening Review
- Verify no secrets in git history.
- Verify CORS, CSP, rate limiting.
- Verify all routes authorized.

### 9.5 Operational Documentation
- Update deployment docs.
- Create onboarding guide.
- Document backup/restore procedure.

**Phase 9 Deliverables:**
- [ ] Production config complete
- [ ] Backup/restore tested
- [ ] Clean production build
- [ ] Security review passed
- [ ] Operational docs updated

---

## Phase Summary & Priority Matrix

| Phase | Focus | Priority | Blocking Defects Addressed |
|---|---|---|---|
| **Phase 1** | Critical security & data integrity | P0 | TD-01, TD-02, TD-08, TD-12 |
| **Phase 2** | Authentication & authorization | P1 | TD-04, TD-05 |
| **Phase 3** | Inventory integrity & concurrency | P1 | TD-03, TD-06, TD-14 |
| **Phase 4** | Purchase workflow & suppliers | P1-P2 | TD-07 |
| **Phase 5** | Frontend quality & usability | P2 | TD-10, TD-11 |
| **Phase 6** | Validation & error handling | P2 | TD-09, TD-13, TD-15 |
| **Phase 7** | Testing & QA | P2 | — |
| **Phase 8** | Reports, alerts, polish | P2-P3 | — |
| **Phase 9** | Production readiness | P1 | — |

---

## Status: AWAITING APPROVAL

This roadmap is based on the Phase 0 audit findings. No implementation changes will begin until this plan is reviewed and approved.

**Next step:** Review all four audit documents and approve or modify the improvement plan before proceeding to Phase 1.

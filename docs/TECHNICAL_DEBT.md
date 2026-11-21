# PharmacyOS — Technical Debt Register

**Audit Date:** 2026-11-02
**Source:** Phase 0 repository audit with file-level evidence

---

## TD-01: Float Monetary Arithmetic (P0 — Critical)

**Impact:** Financial calculation errors, rounding drift in sales totals, inventory valuations, and reports.

**Evidence:**
- `schema.prisma` — Every monetary field uses `Float`: `purchasePrice`, `sellingPrice`, `subtotal`, `total`, `discount`, `refundAmount`, `unitPrice` across `Batch`, `Purchase`, `PurchaseItem`, `Sale`, `SaleItem`, `SaleReturn`, `ReturnItem`.
- `saleService.ts:62` — `const lineSubtotal = alloc.quantityToDeduct * alloc.sellingPrice;` — Float multiplication.
- `saleService.ts:76` — `const total = Math.max(0, subtotalSum - discount);` — Float subtraction.
- `purchaseService.ts:42` — `input.items.reduce((acc, item) => acc + item.quantity * item.purchasePrice, 0)` — Float accumulation.
- `analyticsService.ts:76-86` — Revenue and COGS summed with Float.
- `reportService.ts:73-86` — Financial report totals computed with Float.

**Required Fix:** Migrate monetary fields to `Decimal` (Prisma supports `@db.Decimal(12,2)`) or store as integer minor-units (e.g., cents/santim). Update all arithmetic to use exact-decimal operations.

**Migration Risk:** High — requires schema migration + all service/controller/frontend code that reads or writes monetary values.

---

## TD-02: Hardcoded Fallback JWT Secret (P0 — Critical)

**Impact:** If `SESSION_SECRET` environment variable is missing, all JWTs are signed with the publicly visible string `'fallback-dev-secret-change-in-production'`. Any attacker can forge valid tokens.

**Evidence:**
- `backend/src/config/index.ts:12` — `sessionSecret: process.env.SESSION_SECRET || 'fallback-dev-secret-change-in-production'`

**Required Fix:** Remove the fallback. Throw an error at startup if `SESSION_SECRET` is not set. Validate minimum secret length (≥32 characters).

**Migration Risk:** Low — config change only.

---

## TD-03: No Concurrency Control on Inventory Deduction (P1) — RESOLVED (Phase 3)

**Status:** Resolved (Implemented `FOR UPDATE` row locking during FEFO in `inventoryService.ts`, database `CHECK (quantity >= 0)` constraint, and fail-fast validation in `phase3Integrity.test.ts`).

**Impact:** Two simultaneous sales for the same product can both read the same batch quantity, both succeed, and oversell beyond actual stock.

**Evidence:**
- `inventoryService.ts:244-253` — `tx.batch.findMany(...)` reads batch quantities without `FOR UPDATE` lock.
- `inventoryService.ts:264-269` — `tx.batch.update({ data: { quantity: { decrement: takeQty } } })` — Prisma `decrement` is safe against simple races, but the allocation logic reads stale data if two transactions overlap.
- No `CHECK` constraint on `batch.quantity >= 0` in the database.

**Required Fix:** Add `SELECT ... FOR UPDATE` via raw query or Prisma extension for batch rows during FEFO. Add database-level `CHECK (quantity >= 0)` constraint on `batches` table.

**Migration Risk:** Medium — requires raw SQL in transaction or Prisma `$queryRaw`.

---

## TD-04: Stateless JWT — No Session Revocation (P1)

**Impact:** Cannot log out a compromised account, cannot invalidate sessions when permissions change, cannot enforce "single active session" policies.

**Evidence:**
- `jwt.ts` — Pure stateless JWT. No session table, no token blacklist, no refresh token mechanism.
- `authController.ts:60-75` — Logout only clears the cookie client-side; the token remains valid for 24 hours.
- `authMiddleware.ts:18-21` — Token verified against secret only, no server-side session check.

**Required Fix:** Either add a lightweight server-side session store (Redis or DB `Session` table) or implement a JWT blacklist for revoked tokens.

**Migration Risk:** Medium — new model/table, middleware change.

---

## TD-05: Login Not Tenant-Scoped (P1)

**Impact:** If the same email exists in two organizations, only the first database match is authenticated. The user may be logged into the wrong organization.

**Evidence:**
- `authService.ts:174-177` — `prisma.user.findFirst({ where: { OR: [{ email }, { username }] } })` — No `organizationId` filter.
- User email uniqueness is scoped per-org: `@@unique([organizationId, email])`, so duplicates across orgs are possible.

**Required Fix:** Either enforce globally unique emails, or require users to specify their organization during login, or resolve ambiguity by returning a multi-org chooser.

**Migration Risk:** Low-Medium — depends on chosen approach.

---

## TD-06: StockMovement ReferenceId Backfill via String Match (P1) — RESOLVED (Phase 3)

**Status:** Resolved (Sale UUID is pre-generated and passed directly into `deductStockFEFOInTransaction` upon creation; removed post-hoc `updateMany` string match backfill in `saleService.ts`).

**Impact:** The `referenceId` on StockMovements created during a sale is set after the Sale record is created, using a string-match on the `reason` field. If the reason string is duplicated or changed, the wrong movements may be updated.

**Evidence:**
- `saleService.ts:117-126`:
  ```typescript
  await tx.stockMovement.updateMany({
    where: {
      organizationId,
      referenceType: 'SALE',
      reason: `POS Sale ${saleNumber}`,
    },
    data: { referenceId: sale.id },
  });
  ```

**Required Fix:** Create StockMovements with a temporary placeholder `referenceId` (e.g., the `saleNumber` string), or restructure to create the Sale record first (without items), then create SaleItems and StockMovements with the known `sale.id`.

**Migration Risk:** Low — code refactor within the transaction.

---

## TD-07: Purchase Skips DRAFT State (P1) — RESOLVED (Phase 4)

**Status:** Resolved (Implemented two-step purchase workflow with `createPurchaseDraft`, `receivePurchase`, and `cancelPurchase` in `purchaseService.ts`, accompanied by `phase4Purchasing.test.ts` and frontend UI controls).

**Impact:** Stock increases immediately when a purchase is created. There's no way to create a purchase order without receiving inventory. If a purchase is entered with errors, stock is already affected.

**Evidence:**
- `purchaseService.ts:58` — `status: 'COMPLETED'` hardcoded on creation.
- `PurchaseStatus` enum includes `DRAFT`, but it's never used.

**Required Fix:** Implement two-step workflow: create as DRAFT (no stock change), then explicit receive action transitions to COMPLETED (with stock changes).

**Migration Risk:** Medium — new endpoint, service method, and frontend flow.

---

## TD-08: Multiple PrismaClient Instances (P3)

**Impact:** Each service file creates its own `new PrismaClient()`. This can exhaust database connections under load and bypasses connection pooling.

**Evidence:**
- `authService.ts:8` — `const prisma = new PrismaClient();`
- `inventoryService.ts:6` — `const prisma = new PrismaClient();`
- `saleService.ts:7` — `const prisma = new PrismaClient();`
- Same pattern in all 14 service files.

**Required Fix:** Create a singleton PrismaClient instance in a shared module (e.g., `lib/prisma.ts`) and import it everywhere.

**Migration Risk:** Very low — import path change.

---

## TD-09: No Zod Validation (P2)

**Impact:** All 7 validator files use manual `if/throw` validation. This is verbose, inconsistent, and doesn't generate TypeScript types from schemas.

**Evidence:**
- `validators/authValidators.ts` — 65 lines of manual checks.
- `validators/salesValidators.ts` — 54 lines of manual checks.
- `validators/purchasingValidators.ts` — 140+ lines of manual checks.
- No `zod` in any `package.json`.

**Required Fix:** Adopt Zod for schema validation. Define schemas that infer TypeScript types. Replace manual validators incrementally.

**Migration Risk:** Low — additive; can be done module by module.

---

## TD-10: TanStack Query Installed but Unused (P2)

**Impact:** All frontend pages use raw `fetch()` with `useState`/`useEffect` patterns. No caching, no automatic refetching, no optimistic updates, no loading/error state management.

**Evidence:**
- `frontend/package.json:12` — `"@tanstack/react-query": "^5.24.1"` installed.
- `DashboardPlaceholder.tsx`, `pos/page.tsx`, `medicines/page.tsx`, etc. — All use raw `fetch()`.
- No `QueryClient`, `QueryClientProvider`, or `useQuery` usage found anywhere.

**Required Fix:** Set up `QueryClientProvider` in root layout. Migrate data-fetching to `useQuery`/`useMutation` hooks.

**Migration Risk:** Medium — per-page migration.

---

## TD-11: Monolithic Frontend Pages (P2)

**Impact:** Page files are 600-800+ lines each. Difficult to maintain, test, or reuse components.

**Evidence:**
- `pos/page.tsx` — 605 lines (cart, search, payment, receipt all in one file).
- `inventory/page.tsx` — ~830 lines.
- `medicines/page.tsx` — ~650 lines.
- `purchasing/page.tsx` — ~830 lines.
- `returns/page.tsx` — ~730 lines.

**Required Fix:** Extract sub-components (e.g., `POSCart`, `POSPaymentModal`, `POSReceipt`, `InventoryBatchTable`, `MedicineForm`).

**Migration Risk:** Low — purely frontend refactoring.

---

## TD-12: No Vitest Configuration File (P3)

**Impact:** No `vitest.config.ts` exists. Tests rely on default discovery. Some test files may not be running (only 3 of 13 appeared in output). Cannot configure test database, setup/teardown, or coverage.

**Evidence:**
- No `vitest.config.ts` or `vitest.config.js` in `backend/`.
- Test run showed only 3 files executing out of 13.

**Required Fix:** Create `vitest.config.ts` with explicit test include patterns and environment setup.

**Migration Risk:** Very low.

---

## TD-13: Console-Based Logger (P3)

**Impact:** No structured logging. Cannot easily parse logs, set log levels, or route to files/external services.

**Evidence:**
- `backend/src/utils/logger.ts` — 16 lines, wraps `console.log/warn/error` with timestamps.

**Required Fix:** Replace with Winston or Pino for structured JSON logging with configurable levels and transports.

**Migration Risk:** Very low — drop-in replacement.

---

## TD-14: Batch Price Overwrite on Re-receiving (P2) — RESOLVED (Phase 3)

**Status:** Resolved (Implemented `calculateWeightedAverageCost` in `pricing.ts`, integrated into `inventoryService.ts` and `purchaseService.ts` to preserve historical inventory valuation and COGS integrity. In addition, non-sellable returns now record customer return physical quantities alongside quarantine/disposal write-offs in `returnService.ts`).

**Impact:** When stock is received into an existing batch, the `purchasePrice` and `sellingPrice` are overwritten. Historical cost basis for that batch is lost, affecting COGS calculations for previously sold items.

**Evidence:**
- `inventoryService.ts:48-49` — `purchasePrice: input.purchasePrice, sellingPrice: input.sellingPrice`
- `purchaseService.ts:84-85` — Same overwrite on existing batch.

**Required Fix:** Either create a new batch for each receiving event, or maintain a weighted average cost, or keep the original prices and only update on explicit user action.

**Migration Risk:** Medium — affects cost calculations and reporting.

---

## TD-15: No CORS Production Configuration (P2)

**Impact:** `corsOrigin` defaults to `http://localhost:3000`. No production domain configured.

**Evidence:**
- `config/index.ts:11` — `corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000'`
- `.env.example` does not include `CORS_ORIGIN`.

**Required Fix:** Add `CORS_ORIGIN` to `.env.example`. Validate it's set in production.

**Migration Risk:** Very low.

---

## Summary by Severity

| Severity | Count | Items |
|---|---|---|
| **P0 — Critical** | 2 | TD-01 (Float money), TD-02 (JWT secret) |
| **P1 — High** | 5 | TD-03 (concurrency), TD-04 (no revocation), TD-05 (login scope), TD-06 (referenceId backfill), TD-07 (no DRAFT) |
| **P2 — Medium** | 5 | TD-09 (no Zod), TD-10 (TanStack unused), TD-11 (monolithic pages), TD-14 (batch price overwrite), TD-15 (CORS) |
| **P3 — Low** | 3 | TD-08 (PrismaClient instances), TD-12 (no vitest config), TD-13 (console logger) |

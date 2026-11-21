# PharmacyOS — Project Baseline Audit

**Audit Date:** 2026-11-02
**Auditor:** Antigravity (Phase 0 automated audit)
**Repository:** `c:\Users\dell\pharma`
**Branch:** `main` (2 commits: `157c540 first commit`, `ca17a74 Initial PharmacyOS project`)
**Uncommitted Changes:** 14 modified frontend files (CSS, layout, components, tailwind config)

---

## 1. Existing Architecture

### 1.1 Technology Stack (Verified)

| Layer | Expected | Actual | Status |
|---|---|---|---|
| Frontend Framework | Next.js + TypeScript | Next.js 14.1.0 + TypeScript 5.3 | ✅ Match |
| UI | Tailwind CSS, shadcn/ui | Tailwind 3.4.1 + custom `ui/` components | ⚠️ Custom components, not shadcn/ui |
| Backend Framework | Express.js + TypeScript | Express 4.18 + TypeScript 5.3 | ✅ Match |
| Database | PostgreSQL | PostgreSQL via Prisma 5.10 | ✅ Match |
| ORM | Prisma | Prisma 5.10 | ✅ Match |
| Validation | Zod | **Manual validators (no Zod)** | ❌ Deviation |
| Authentication | Secure session-based | **JWT-based (stateless tokens in HttpOnly cookies)** | ⚠️ Deviation |
| Password Hashing | Argon2id | **bcryptjs** (12 rounds) | ⚠️ Deviation |
| Testing | Vitest | Vitest 1.3.1 | ✅ Match |
| State Management | TanStack Query | `@tanstack/react-query` in `package.json` but **not observed in use** | ⚠️ Installed but unused |

### 1.2 Project Structure

```
pharma/
├── .env, .env.example               # Environment config
├── package.json                      # Root workspace (backend, frontend)
├── prisma/
│   ├── schema.prisma                 # 461 lines — 17 models, 10 enums
│   └── migrations/20261009190048_init/  # Single initial migration
├── backend/
│   └── src/
│       ├── app.ts, server.ts         # Express app + HTTP server
│       ├── config/index.ts           # Env config loader
│       ├── middleware/               # 5 files (auth, error, rate-limit, context, tenant)
│       ├── controllers/              # 15 controllers
│       ├── services/                 # 14 services
│       ├── validators/               # 7 validator modules
│       ├── utils/                    # 3 files (jwt, logger, password)
│       ├── types/express.d.ts        # Request context augmentation
│       └── routes/                   # 16 route modules
│   └── tests/                        # 13 test files
├── frontend/
│   ├── app/                          # 12 page directories + root layout
│   ├── components/                   # 6 component directories
│   ├── hooks/useBarcodeScanner.ts    # Barcode scanner hook
│   └── lib/                          # apiClient, authContext, utils
└── docs/                             # 6 existing documentation files
```

### 1.3 Backend Layered Architecture

Routes → Controllers → Services → Prisma (no repository layer). Consistent across all 14 modules. Controllers are thin wrappers that validate input, call services, and return JSON responses. Business logic resides in services.

### 1.4 Frontend Architecture

Next.js App Router with `'use client'` pages. All page files are large monolithic components (e.g., POS: 605 lines, inventory: ~830 lines, medicines: ~650 lines). No component extraction from pages. A single `AuthProvider` wraps the shell via `Shell.tsx`. API calls use raw `fetch()` — TanStack Query is installed but not used.

---

## 2. Database Schema Assessment

### 2.1 Models (17 total)

Organization, User, Role, Permission, RolePermission, UserRole, Category, Medicine, Batch, StockMovement, Supplier, Purchase, PurchaseItem, Sale, SaleItem, SaleReturn, ReturnItem, Alert, AuditLog.

### 2.2 Schema Strengths

- Multi-tenant with `organizationId` on all data models.
- Composite unique constraints: `[organizationId, email]` on User, `[organizationId, barcode]` on Medicine, `[organizationId, medicineId, batchNumber]` on Batch, etc.
- Immutable `StockMovement` ledger model with `referenceType`, `referenceId`, `userId`.
- Full RBAC model: User → UserRole → Role → RolePermission → Permission.
- Cascading deletes from Organization.
- Proper enum types for statuses.

### 2.3 Schema Concerns

| Issue | Severity | Details |
|---|---|---|
| **Float for monetary values** | **P0** | `purchasePrice`, `sellingPrice`, `subtotal`, `total`, `discount`, `refundAmount`, `unitPrice` all use `Float`. Floating-point arithmetic causes rounding errors in financial calculations. |
| **Currency default is USD** | P2 | Organization.currency defaults to `"USD"`, but SRS specifies ETB. |
| **No `ProductPackage` model** | P2 | No packaging/unit-conversion table exists. `Medicine.unit` is a simple string field (`"BOX"` default). |
| **No `Payment` model** | P2 | `Sale.paymentMethod` is a single enum field. No separate `Payment` entity for split payments. |
| **No `InventoryAdjustment` model** | P3 | Adjustments handled through stock movements directly. No approval workflow model. |
| **No `Session` model** | P1 | JWT-based auth with no server-side session tracking. Cannot revoke individual sessions. |
| **No database indexes beyond PKs and uniques** | P2 | No explicit indexes on `createdAt`, `organizationId` for query performance. |
| **`PurchaseItem.batchId` is nullable** | P3 | Should be required after receiving. |
| **Single migration** | Info | Only one initial migration. Clean state. |

---

## 3. Authentication & Security Assessment

### 3.1 Auth Mechanism

- **JWT-based, not session-based.** Tokens contain `userId`, `organizationId`, `email`, `fullName`, `roles[]`, `permissions[]`.
- Token stored in HttpOnly cookie (`pharmacyos_session`) with `secure` flag in production, `SameSite=strict` in production / `lax` in development.
- Also supports `Authorization: Bearer` header fallback.
- Token expiry: 24 hours. No server-side session store = **cannot revoke sessions**.
- Permissions embedded in JWT at login time; changes require re-login.

### 3.2 Password Security

- Uses **bcryptjs** (not Argon2id as specified). 12 rounds.
- Password strength validation: minimum 8 chars, uppercase + lowercase + digit.

### 3.3 Rate Limiting

- In-memory rate limiter on login route (5 attempts / 15 min per IP+path).
- Memory-based — resets on server restart.

### 3.4 Tenant Isolation

- `enforceTenantIsolation` middleware strips untrusted `organizationId` from `req.query` and `req.body`.
- `organizationId` derived from JWT payload — server-side enforced.
- All service methods accept `organizationId` as first parameter.
- **Not all routes apply tenant isolation middleware** — needs route-by-route verification.

### 3.5 Security Concerns

| Issue | Severity | File | Details |
|---|---|---|---|
| **Hardcoded fallback JWT secret** | **P0** | `config/index.ts:12` | `'fallback-dev-secret-change-in-production'` used if `SESSION_SECRET` env var is missing. |
| **No session revocation** | P1 | JWT architecture | Cannot invalidate a compromised token before expiry. |
| **CSRF protection unclear** | P1 | `app.ts` | CORS configured but no explicit CSRF token mechanism. |
| **Login query is not tenant-scoped** | P1 | `authService.ts:174-177` | Searches users globally — ambiguous resolution across orgs. |
| **No password change endpoint** | P2 | Missing | SRS requires password change functionality. |
| **Permissions stale in JWT** | P2 | JWT design | Role/permission changes don't take effect until next login. |

---

## 4. Test Results

### 4.1 Test Execution

Command: `npx vitest run` in `backend/` — **Exit code 1 (partial failure)**

| Test File | Tests | Status |
|---|---|---|
| `returns.test.ts` | 4 | ✅ Passed |
| `inventory.test.ts` | 4 | ✅ Passed |
| `reports.test.ts` | 3 | ✅ Passed |
| `auth.test.ts` | 4 | ❓ Not in output |
| `sales.test.ts` | 2 | ❓ Not in output |
| `purchasing.test.ts` | 3 | ❓ Not in output |
| `alerts.test.ts` | 3 | ❓ Not in output |
| `health.test.ts` | 1 | ❓ Not in output |
| `medicine.test.ts` | ? | ❓ Not in output |
| `tenantIsolation.test.ts` | 2 | ❓ Not in output |
| `analytics.test.ts` | ? | ❓ Not in output |
| `audit.test.ts` | ? | ❓ Not in output |
| `import.test.ts` | ? | ❓ Not in output |

### 4.2 Test Quality

- **All tests are unit tests** testing validators and pure logic, not actual API endpoints or database operations.
- **No integration tests**, no E2E tests, no database-backed tests.
- **No tests for atomic transactions, concurrent access, or cross-tenant isolation.**

---

## 5. Critical Business Logic Assessment

### 5.1 FEFO Implementation — `inventoryService.ts:178-307`

- ✅ Queries active, non-expired batches sorted by `expiryDate ASC`.
- ✅ Allocates from earliest-expiring first.
- ✅ Throws error if insufficient stock.
- ✅ Deducts within `prisma.$transaction`.
- ⚠️ **No row-level locking** — concurrent oversell risk.

### 5.2 Atomic Sales — `saleService.ts:38-149`

- ✅ Uses `prisma.$transaction` for Sale + SaleItems + StockMovements.
- ⚠️ StockMovement `referenceId` backfill matches on `reason` string — fragile.
- ⚠️ No concurrency control.

### 5.3 Purchase Receiving — `purchaseService.ts:47-157`

- ✅ Atomic transaction with duplicate invoice protection.
- ⚠️ No DRAFT → COMPLETED workflow — stock increases immediately.
- ⚠️ Overwrites historical cost data on existing batches.

### 5.4 Returns — `returnService.ts:31-163`

- ✅ Validates quantities against original sale.
- ✅ Condition-based handling (SELLABLE re-stocks, others don't).
- ⚠️ Non-sellable returns record `quantity: 0` in StockMovement.

---

## 6. Known Defects (16 issues)

| # | Severity | Module | Description |
|---|---|---|---|
| 1 | **P0** | Security | Hardcoded fallback JWT secret in `config/index.ts:12` |
| 2 | **P0** | Database | Float type for all monetary fields |
| 3 | **P1** | Auth | No session revocation mechanism |
| 4 | **P1** | Auth | Login query not tenant-scoped |
| 5 | **P1** | Inventory | No row-level locking in FEFO — concurrent oversell risk |
| 6 | **P1** | Sales | StockMovement referenceId backfill via string match |
| 7 | **P1** | Purchase | Skips DRAFT state — stock increases on creation |
| 8 | **P2** | Auth | bcryptjs instead of Argon2id |
| 9 | **P2** | Auth | JWT permissions become stale after role changes |
| 10 | **P2** | Routes | Not all routes enforce `requirePermission` |
| 11 | **P2** | Frontend | TanStack Query installed but unused |
| 12 | **P2** | Frontend | Monolithic page components (600+ lines) |
| 13 | **P2** | Database | Currency default is USD, not ETB |
| 14 | **P2** | Returns | Non-sellable returns record `quantity: 0` in StockMovement |
| 15 | **P3** | Testing | Only unit tests — no integration or E2E |
| 16 | **P3** | Backend | Multiple `new PrismaClient()` instances per service |

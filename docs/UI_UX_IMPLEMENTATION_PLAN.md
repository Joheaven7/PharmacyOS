# PharmacyOS UI/UX Implementation Plan

**Plan date:** 2026-11-21
**Scope:** Existing Next.js frontend
**Related audit:** [UI_UX_AUDIT.md](./UI_UX_AUDIT.md)

## Working Rules

- Preserve existing routes, API contracts, authentication, and backend authorization.
- Do not introduce mock production data.
- Do not change backend sales, inventory, purchasing, return, or pricing behavior solely for styling.
- Improve one surface at a time and review the diff after each milestone.
- Preserve owner/manager/role/permission behavior. Frontend permission filtering does not replace backend checks.
- Prefer shared components and existing Tailwind/Lucide dependencies.
- Avoid wholesale CSS or architecture rewrites.
- Stop after Milestone 1 until findings are approved.

## Milestone 1 - Frontend Audit and Design System Assessment

**Status:** Complete

Completed work:

- Inspected Next.js version and App Router structure.
- Cataloged existing routes and feature components.
- Reviewed the application shell, auth context, API integration, Tailwind configuration, and global CSS.
- Reviewed the dashboard and all operational pages.
- Reviewed loading, error, empty, responsive, permission, table, modal, and accessibility patterns.
- Documented UI/UX findings and regression risks.

Exit check:

- No frontend implementation files modified.
- Audit and plan documents created.
- Await approval before implementation.

## Milestone 2 - Application Shell, Sidebar, and Header

**Status:** Complete

### Intended changes

- Replace the shell's fixed sidebar behavior with desktop collapse and mobile drawer behavior.
- Add navigation groups:
  - Operations: dashboard, POS, sales, returns
  - Catalog and Inventory: medicines, inventory, alerts
  - Purchasing: suppliers/purchases
  - Management: reports, audit logs, import, settings
- Preserve permission-filtered navigation.
- Add a mobile menu trigger and overlay.
- Add a responsive page-header region with title/breadcrumb support.
- Replace the top search field with either a working global search or a contextual search slot.
- Add an accessible notification menu/summary and accessible profile menu.
- Add a shared account state containing organization, role, and logout actions.
- Add a stable route loading region and auth-shell skeleton.

### Reusable components

- `Sidebar`
- `TopNav`
- `PageHeader`
- `Breadcrumb`
- `DropdownMenu`
- `LoadingSkeleton`
- `SearchInput`

### Files likely affected

- `components/layout/Shell.tsx`
- `components/layout/Sidebar.tsx`
- `components/layout/TopNav.tsx`
- `app/layout.tsx`
- `app/globals.css`
- `tailwind.config.js`

### Regression checks

- `/login` remains outside the authenticated shell.
- Unauthenticated users still redirect to `/login`.
- Owner wildcard permissions still show authorized menu items.
- Non-owner permission filtering remains correct.
- Desktop collapse state does not change routes or API calls.
- Mobile navigation closes after navigation and supports Escape/focus return.
- Alert count and API status continue to work.

### Completed work

- Added permission-aware navigation groups for operations, catalog/inventory, purchasing, and management.
- Added desktop sidebar collapse and active-route styling.
- Added a responsive mobile navigation drawer with overlay, Escape close behavior, and route close behavior.
- Added a responsive header with section/page context.
- Added a medicine search submission in the desktop header, with the medicine page accepting the URL search parameter.
- Added an accessible profile menu with organization, email, role context, settings, and sign-out actions.
- Added an accessible mobile navigation trigger and notification link label.
- Added the shared `PageHeader` component for later milestones.
- Added body scroll locking while the mobile navigation drawer is open.

### Milestone validation

- `npm run build`: passed.
- `npx tsc --noEmit`: passed.
- `npm run lint`: Next.js prompted for first-time ESLint configuration and no configured lint suite ran, so lint is not reported as passed.

## Milestone 3 - Dashboard

**Status:** Complete

### Intended changes

- Replace the promotional hero with a concise operational page header.
- Keep only real analytics from existing overview/top-products APIs.
- Add consistent KPI skeletons.
- Add retryable API error states.
- Add a top-products empty state.
- Improve period selector semantics and responsive behavior.
- Add recent-sales/recent-purchases only if existing stable API contracts already support them.
- Rework stock, payment, and top-product panels as compact operational cards.
- Remove decorative static spark lines or replace them with real data if a time-series API is available.

### Reusable components

- `PageHeader`
- `StatCard`
- `LoadingSkeleton`
- `ErrorState`
- `EmptyState`
- `Card`

### Regression checks

- Period values remain `today`, `yesterday`, `7days`, `30days`, and `this_month`.
- Currency formatting remains unchanged.
- Zero-data results do not fabricate growth or sales values.
- API error and loading states do not overwrite valid prior data unexpectedly.

### Completed work

- Replaced the promotional dashboard hero with a concise workspace page header.
- Removed fabricated decorative sparklines and promotional stock/payment trends.
- Added period-aware KPI, stock, payment, and top-product loading skeletons.
- Added a retryable analytics error banner.
- Added clear no-sales and no-top-product states.
- Kept all values sourced from the existing overview and top-products APIs.
- Added permission filtering to dashboard quick actions.

### Milestone validation

- `npm run build`: passed.
- `npx tsc --noEmit`: passed.
- No backend endpoints or dashboard API payload contracts were changed.

## Milestone 4 - Product and Inventory Screens

**Status:** Complete

**Status:** In progress

### Intended changes

- Standardize medicine and inventory page headers and filters.
- Add shared `SearchInput`, `FilterBar`, `DataTable`, and `Pagination`.
- Migrate medicine and inventory tables to server-side pagination where API support exists.
- Do not request 200 or 50 records in browser-only selectors when there is a paginated contract available.
- Add stock indicators and expiry-risk status columns.
- Split batch detail, receive stock, and adjustment into reusable dialogs.
- Add field-level validation and submitting states.
- Replace archive `confirm()` with `ConfirmDialog`.
- Provide mobile record-card behavior for narrow screens.

### Reusable components

- `Dialog`
- `ConfirmDialog`
- `Input`
- `Select`
- `Field`
- `DataTable`
- `Pagination`
- `FilterBar`
- `EmptyState`
- `LoadingSkeleton`
- `Toast`

### Regression checks

- Search/category/barcode behavior remains unchanged.
- Medicine create/edit/archive payloads remain unchanged.
- Receive stock and adjustments preserve backend permissions and request shapes.
- FEFO batch order and expiry status are not altered.
- Archive remains soft archival, not hard deletion.

### Completed work

- Added medicine server-side pagination using the existing `page`, `limit`, `search`, and `categoryId` API parameters.
- Added shared loading, empty, pagination, dialog, and confirmation components.
- Replaced medicine archive browser confirmation with an accessible confirmation dialog.
- Standardized medicine and inventory page headers.
- Added inventory stock-status filtering and product/stock/expiry sorting.
- Added responsive inventory cards for small screens while retaining the desktop table.
- Added accessible batch-detail dialog behavior and inventory search labels.
- Preserved existing medicine and inventory create, receive, adjustment, and batch payloads.

### Milestone validation

- `npm run build`: passed.
- `npx tsc --noEmit`: passed.
- No backend endpoints or FEFO stock behavior were changed.

## Milestone 5 - POS

**Status:** Complete

**Status:** In progress

### Intended changes

- Keep a barcode-first layout and desktop-primary two-column workflow.
- Provide an always-visible/auto-focused barcode search field where supported.
- Add clear keyboard shortcuts and scanner feedback.
- Improve product cards and cart row layouts.
- Add accessible quantity/add/remove controls.
- Add permission-aware discount controls.
- Add checkout confirmation.
- Add reusable receipt dialog and print-specific layout.
- Add processing, success, stock-limit, and barcode-not-found feedback.
- Improve tablet/mobile cart behavior without changing payment or sale payloads.

### Reusable components

- `SearchInput`
- `Dialog`
- `ConfirmDialog`
- `StatusBadge`
- `Toast`
- `EmptyState`
- `LoadingSkeleton`

### Regression checks

- Sale items remain `{ medicineId, quantity }`.
- Discount and payment method payloads remain unchanged.
- Available-stock checks remain in place.
- Receipt fields and printing remain intact.
- FEFO deductions remain backend-owned.
- POS remains usable with keyboard and USB scanner input.

### Completed work

- Replaced the POS page title and promotional elements with a compact operational page header.
- Kept barcode search as the primary focus and added a visible scanner-ready state.
- Removed `100` unit and `$10.00` frontend fallback values for barcode and catalog products.
- Added accessible quantity increase/decrease/remove controls.
- Added sale-discount limits and permission-aware discount availability.
- Added checkout confirmation before the existing `/api/sales` request.
- Added Ctrl/Cmd+Enter checkout shortcut handling.
- Replaced the receipt markup with the shared accessible dialog and added print styles.
- Added skeleton and empty-state presentation to product loading and no-match results.

### Milestone validation

- `npm run build`: passed.
- No POS sale payload fields or backend FEFO logic changed.

## Milestone 6 - Purchasing and Suppliers

**Status:** Complete

### Intended changes

- Improve supplier and purchase tabs.
- Add clear supplier search and purchase status summaries.
- Split supplier, purchase, detail, and receiving dialogs.
- Add purchase item validation and totals.
- Clarify DRAFT versus COMPLETED versus CANCELLED status.
- Confirm sensitive receive actions.
- Improve supplier detail information and purchase history layouts.
- Avoid browser-only loading of 200 medicine records if an appropriate paginated API is available.

### Regression checks

- Draft creation must not receive stock.
- Receive and cancellation behavior remains backend-controlled.
- Duplicate invoice protection remains unchanged.
- Purchase item and supplier payloads remain unchanged.
- Frontend permission checks do not expose unsupported actions.

### Completed work

- Replaced the purchasing header with a standardized operational page header.
- Added purchase status filtering using the existing `status` API parameter.
- Added shared loading and empty states for purchases and suppliers.
- Replaced supplier, purchase, and purchase-detail modal markup with shared accessible dialogs.
- Added confirmation before receiving a DRAFT purchase into inventory.
- Reduced medicine loading for purchase forms from 200 to a paginated 100-row API request.
- Improved supplier search empty-state feedback.

### Milestone validation

- `npm run build`: passed.
- `npx tsc --noEmit`: passed.
- Existing draft, receive, supplier, and purchase payload contracts were preserved.

## Milestone 7 - Sales, Returns, and Reports

**Status:** Complete

### Sales

- Add server-side date/payment/search/filter support if APIs support it.
- Improve sales table and sale-detail dialog.
- Expose batch allocations clearly.
- Add mobile rows and pagination.

### Returns

- Standardize sale lookup and selected-item review.
- Add sellable/damaged/quarantine status explanations.
- Add confirmation before processing returns, damage declarations, or expired disposal.
- Improve refund and inventory summaries.

### Reports

- Split large `ReportsHub` into smaller report-specific components.
- Standardize filter toolbar and report tabs.
- Add stable loading, empty, error, and export states.
- Replace browser `alert()` with toast/error components.
- Preserve CSV export URLs and payload parameters.

### Regression checks

- Sales detail and FEFO allocation data remain unchanged.
- Return conditions and quantities remain unchanged.
- Report endpoint query parameters remain unchanged.
- CSV exports remain available and retain current filenames.

### Completed work

- Preserved the existing server-side sales date, payment, search, and pagination contracts.
- Added a retryable sales-history error state and responsive mobile sale cards.
- Added a retryable sale-detail allocation state for FEFO batch inspection.
- Improved return inspection guidance for sellable, damaged, and quarantined conditions.
- Added responsive mobile cards to the customer return history.
- Kept return, damage, and expired-disposal actions behind confirmation dialogs and existing permissions.
- Preserved report tab filters, report endpoints, loading behavior, empty states, and CSV download filenames.

## Milestone 8 - Users, Permissions, and Settings

**Status:** Complete

### Intended changes

- Determine whether to add a dedicated users/roles route or integrate account management elsewhere.
- Build a permission-aware user/role management page only if existing backend routes fully support the required operations.
- Improve settings form grouping and controlled selectors.
- Add field validation and save feedback.
- Use a shared organization profile form pattern.
- Document which permission is required for each action.

### Regression checks

- No frontend-only authorization assumptions.
- Owner wildcard behavior remains correct.
- Settings payload and organization contracts remain unchanged.
- No password or account behavior is invented beyond existing backend capabilities.

### Completed work

- Added a dedicated permission-aware `/users` staff-account route.
- Added staff search, role display, account status, owner protection, and existing owner/manager management actions.
- Added staff creation using the existing `/api/users` contract and role assignment endpoint.
- Added confirmation before activating or suspending staff accounts.
- Standardized settings with the shared page header and loading skeleton.
- Improved settings validation and preserved existing organization profile payload fields.

## Milestone 9 - Responsive Behavior, Accessibility, and Final Polish

**Status:** Complete

### Intended changes

- Run responsive checks at 375px, 768px, 1024px, 1280px, and 1440px widths.
- Eliminate horizontal page overflow.
- Convert data tables to responsive cards or a stable horizontal pattern where appropriate.
- Add semantic headings and labels.
- Add dialog roles, labels, focus management, Escape behavior, and focus return.
- Add visible focus rings to all interactive controls.
- Add accessible icon-only control names.
- Add keyboard interactions for tabs, menus, cart controls, and dialogs.
- Add status announcement regions for success/error feedback.
- Remove remaining browser `alert()` and `confirm()` usage.
- Remove legacy dark-theme overrides incrementally.
- Add print styles for the POS receipt.
- Verify contrast for status text and white controls.

### Final verification

- Run the frontend build.
- Run the frontend lint command.
- Run relevant backend tests only if frontend changes touch API usage.
- Review the final Git diff.
- Verify all existing routes remain reachable.
- Verify login, shell navigation, dashboard, catalog, inventory, POS, purchasing, returns, sales, reports, audit, import, and settings.

### Completed work

- Removed remaining browser `alert()` usage from CSV import and replaced it with inline success/error announcements.
- Added dialog focus return in addition to existing Escape behavior.
- Added a keyboard-accessible skip-to-main-content link.
- Added global visible focus styles, border-box sizing, mobile overflow protection, and reduced-motion support.
- Preserved existing POS print styles and responsive shell behavior.

# PharmacyOS UI/UX Audit

**Audit date:** 2026-11-21
**Scope:** Existing frontend in `frontend/`
**Milestone:** 1 - Frontend audit and design-system assessment

## Executive Summary

PharmacyOS has a broad, functional Next.js application covering authentication, dashboard analytics, catalog, inventory, POS, purchasing, returns, sales, alerts, reports, audit logs, imports, and settings. The current interface is recognizable and visually consistent at a high level, but it is a partially modernized interface built on monolithic pages and a global dark-to-light CSS remap.

The highest-priority improvements are:

1. Replace the shell's fixed-width desktop-only sidebar with a collapsible and mobile-capable navigation pattern.
2. Standardize the application on a stable light enterprise visual system instead of CSS overrides for former dark-theme classes.
3. Add real loading skeletons, retryable error states, empty states, and confirmation dialogs.
4. Introduce shared form, table, dialog, page-header, filter, pagination, and toast components.
5. Improve the POS for keyboard, scanner, quantity, checkout, and mobile use.
6. Improve inventory and catalog workflows with server-side search, filtering, sorting, and pagination.
7. Add visible focus states, accessible labels, dialog semantics, keyboard escape handling, and mobile-safe layouts.

No backend behavior or API contract changes are required for the initial UI improvements.

## Frontend Technology and Architecture

- **Framework:** Next.js 14.1.0 App Router
- **UI runtime:** React 18.2
- **Language:** Strict TypeScript configuration
- **Styling:** Tailwind CSS 3.4.1
- **Icon library:** Lucide React
- **State/data:** Local React state plus TanStack React Query provider
- **Shared utilities:** `clsx` and `tailwind-merge`
- **Authentication:** `AuthProvider` in `lib/authContext.tsx`
- **Backend integration:** Next.js rewrites from `/api/*` to `http://localhost:5000/api/*`
- **Primary application shell:** `components/layout/Shell.tsx`

The application correctly preserves the App Router architecture. Most pages are client components and use direct `fetch()` calls instead of the existing TanStack Query hooks. The TanStack provider is installed and wrapped around the application, but its reusable hooks are not the primary data path.

## Existing Routes and Pages

| Route | Implementation | Main purpose |
|---|---|---|
| `/login` | `app/login/page.tsx` | Login and owner registration |
| `/` | `app/page.tsx` + `DashboardPlaceholder` | Analytics dashboard |
| `/medicines` | `app/medicines/page.tsx` | Product catalog, categories, barcode/SKU |
| `/inventory` | `app/inventory/page.tsx` | Batches, stock summary, adjustments, movement ledger |
| `/pos` | `app/pos/page.tsx` | Barcode/POS sales workflow |
| `/purchasing` | `app/purchasing/page.tsx` | Suppliers and purchase invoices |
| `/sales` | `app/sales/page.tsx` | Sales history and FEFO allocations |
| `/returns` | `app/returns/page.tsx` | Customer returns, damage, expired disposal |
| `/alerts` | `app/alerts/page.tsx` | Inventory alert center |
| `/reports` | `app/reports/page.tsx` + `ReportsHub` | Sales, inventory, and movement reports |
| `/audit` | `app/audit/page.tsx` + `AuditLogViewer` | Audit log filtering and payload inspection |
| `/import` | `app/import/page.tsx` + `DataImportCenter` | CSV preview and import |
| `/settings` | `app/settings/page.tsx` | Organization and operational settings |
| `/loading` internal route state | `app/loading.tsx` | Route loading state |
| Not found/error | `app/not-found.tsx`, `app/error.tsx` | Recovery states |

There is no frontend users/roles page at present. Backend role and user routes exist, but this is not exposed as a dedicated application route.

## Existing Reusable Components

### Layout

- `Shell`: authentication gate, authenticated layout, redirect behavior
- `Sidebar`: permission-filtered navigation and desktop collapse
- `TopNav`: search field, API health, alert count, and user/logout controls

### Shared UI

- `Button`: primary, secondary, outline, ghost, and danger variants
- `Card`: card shell plus header/title/description/content helpers
- `Badge`: default, success, warning, danger, info, and outline variants
- `QueryProvider`: TanStack Query configuration

### Feature Components

- `DashboardPlaceholder`
- `AuditLogViewer`
- `ReportsHub`
- `DataImportCenter`
- `useBarcodeScanner`

The existing reusable UI is limited. Shared form controls, dialogs, dropdown menus, search/filter bars, pagination, skeletons, empty states, error states, and confirmation prompts are not yet reusable.

## Current Design System

### Colors

The Tailwind configuration uses a blue brand palette and defines:

- Brand colors from `brand-50` through `brand-950`
- A light neutral surface (`#f0f4ff`)
- White cards
- Blue sidebar and hero surfaces
- Green, amber, red, cyan, and pink status accents

Global CSS also remaps old slate/dark colors to light equivalents. This approach has produced a partially coherent light theme but is fragile:

- It globally forces `.text-white`, slate text classes, and background classes.
- It makes components inside the light theme depend on page-specific class names.
- It creates incorrect visual behavior in components that legitimately need dark text or white surfaces.
- It hides design inconsistencies instead of removing the dark-theme implementation.

### Typography

- Inter is loaded through Google Fonts and configured as the Tailwind sans font.
- Page titles, labels, and table text use local one-off sizes and weights.
- Several pages use 10px and 11px text, which is too small for operational data and is not consistently readable.
- The system lacks shared heading and text tokens.

### Spacing and Radii

- `rounded-2xl`, `rounded-3xl`, and custom 2xl/3xl/4xl radii are common.
- Cards, inputs, tabs, and dialogs do not consistently use the same radius or spacing scale.
- The shell and most cards use 4px to 24px spacing variations rather than a formal 4/8/12/16/24 scale.
- The card hover behavior adds transform and lift to every reusable card, including cards that should remain static.

### Shadows

- Brand glows and card shadows are intentionally restrained in some areas but overused in dashboards and hero banners.
- Gradient and decorative blob styling is more prominent than needed for an operational SaaS interface.

## Layout and Navigation Findings

### Strengths

- The application shell is centralized in `Shell`.
- Navigation is permission-filtered for listed sidebar modules.
- Active route state is visually distinct.
- Alert count and health status are visible in the header.
- Authentication redirects unauthenticated users to login.

### Problems

- The sidebar defaults to collapsed mode, then still reserves 72px on every desktop.
- It cannot support mobile navigation: it remains a fixed full-height 72px/220px column with no overlay or drawer behavior.
- There are no navigation groups; 12 entries appear as one undifferentiated list.
- The header search field is not connected to a search workflow.
- The header has no page title or breadcrumb.
- The profile area uses plain text plus a direct logout icon rather than a proper accessible account menu.
- The health polling call does not use the same `/api` proxy as most frontend APIs.
- The shell does not expose a mobile menu or keyboard-accessible navigation toggle.
- The sidebar and top navigation are only permission-aware at the link/action level, not in a shared menu policy.
- `if (!user) return true` in sidebar filtering could temporarily expose links before user state is available.

## Page-by-Page Findings

### Login

**Observed**

- Two-column desktop login plus mobile branding.
- Login/register tab switcher.
- Password visibility toggle.
- Inline overall error banner.

**Issues**
- Registration fields are compact and the form lacks field-level validation.
- Password visibility control has no accessible label.
- The hero contains emoji as visual illustrations, which is unsuitable for a production enterprise interface.
- No remembered login or password-reset contract exists.
- The page is not currently split into reusable auth form components.

### Dashboard

**Observed**

- Greeting and organization banner.
- Period switcher.
- Revenue, gross profit, inventory value, and alert KPIs.
- Stock health, payment distribution, and top products.
- Uses real analytics APIs and handles top-product empty results.

**Issues**
- API failures silently leave some areas at zero or `—`.
- KPI loading is partial rather than using consistent skeleton components.
- The hero banner and decorative icons/gradients are too promotional.
- Spark lines are decorative static components rather than verified historical chart data.
- "Top Products" and "All" links to reports but do not communicate why.
- No explicit retry or error state for analytics fetch failures.
- No recent sales or purchase sections on the current dashboard.
- The page has no standard page heading or breadcrumb.

### Medicines

**Observed**

- Server search and category filtering.
- Add/edit/archive permissions.
- Category creation.
- USB barcode scan integration.
- Create/edit and category modals.

**Issues**
- No server-side pagination or sorting.
- Loading is text-only.
- Archive uses a browser `confirm()` rather than a reusable confirmation dialog.
- Modal fields use manual state and local visual classes.
- Required indicators and inline validation are inconsistent.
- Modal close controls lack dialog semantics and Escape handling.
- The table is only usable through horizontal overflow on small screens.
- The filter does not have an active-filter summary or reset control.

### Inventory

**Observed**

- Inventory summary and stock movement ledger tabs.
- Batch detail modal.
- Receive-stock and stock-adjustment modals.
- FEFO and expiry status are visible.
- Permission checks hide stock actions.

**Issues**
- Search is only a text filter against inventory API data.
- No sorting or pagination.
- Stock threshold is hard-coded to less than 10 in the UI rather than derived from organization settings.
- Ledger is limited to 50 recent records and has no filters or pagination.
- Modal forms are large and visually dense.
- Batch details need a clearer FEFO order and expiry-risk presentation.
- Tables are not mobile-friendly.

### POS

**Observed**

- Catalog search and barcode listener.
- Product cards and checkout cart.
- Quantity controls, removal, discount, payment methods, sale completion, receipt modal, and print action.

**Issues**
- Unit price is fetched per product using fallback values, not all information is sourced in one catalog response.
- The left product grid and right cart become stacked on standard screens only at `lg`; tablet layout may be cramped.
- Catalog loads from inventory API without server pagination.
- Barcode feedback is a general banner rather than scanner-specific status.
- Quantity controls and remove buttons lack accessible names.
- Discount is available without a permission check in the frontend.
- No checkout confirmation dialog.
- No customer-facing keyboard shortcuts or focused barcode input behavior documented or implemented.
- Receipt printing uses `window.print()` but print-specific CSS is not evident.
- Cart item rows can overflow on narrow screens.

### Purchasing

**Observed**

- Supplier and purchase tabs.
- Supplier creation.
- Purchase draft/receive flow.
- Dynamic item rows.
- Purchase detail and receiving controls.

**Issues**
- No supplier or purchase pagination.
- Medicine loading is capped at 200 records.
- Supplier search is not reflected in all UI controls.
- Purchase item forms are dense, with repeated state and no item-level validation.
- Draft and receive buttons/statuses need stronger visual separation.
- Receiving an invoice is a sensitive action and needs confirmation.
- "Receive Purchase Invoice" label is ambiguous for a draft vs immediate receiving workflow.
- No dedicated supplier detail view.

### Returns

**Observed**

- Customer sale return lookup.
- Return condition selection.
- Damage and expired disposal workflows.
- Permission checks.

**Issues**
- Sale lookup requires fetching all sales and matching by sale number in the browser.
- The return form is highly complex and spans multiple modals.
- No dedicated confirmation for destructive/controlled adjustments.
- Quantity and condition controls need inline validation.
- Status and refund summaries are not clearly differentiated.
- Lists have no pagination or strong empty state.

### Sales

**Observed**

- Sales metrics, search, table, and FEFO allocation detail modal.

**Issues**
- No server pagination or date/payment filtering.
- Revenue metrics are computed for the currently fetched result set, and may not represent all data.
- Table detail action does not expose a proper modal trigger or semantic dialog.
- Search only filters the in-browser list.

### Alerts

**Observed**

- Status/type filters.
- Critical/warning metrics.
- Alert list and resolve action.

**Issues**
- Resolve action is not confirmed.
- Loading and empty states are text-only.
- Alert cards use severity colors but inconsistent card and text styling.
- No pagination or sorting.
- "Real-Time Monitoring" is misleading because it only reloads on page data changes.

### Reports

**Observed**

- Sales, inventory, and stock-movement report tabs.
- Date/payment/movement filters.
- CSV export.
- KPI cards and itemized tables.

**Issues**
- One large 749-line monolithic component.
- Loading state does not preserve a stable report shell.
- Export uses `alert()` for errors.
- Report tabs and filters wrap inconsistently.
- Tables rely on horizontal overflow.
- Summary cards are mixed between light and dark Tailwind classes.
- No clear report generation state or export progress feedback.

### Audit Logs

**Observed**

- Action/entity/date filters.
- Pagination.
- Metadata inspection modal.

**Issues**
- One large 321-line component with local modal markup.
- `IP Address` defaults to `127.0.0.1` in the UI if missing.
- Loading state is not stable.
- Modal lacks ARIA dialog attributes and Escape behavior.
- JSON payload can overflow without a mobile-safe layout.

### Import

**Observed**

- CSV file upload/paste.
- Preview and row validation.
- Import execution summary.

**Issues**
- Uses browser `alert()` and `any` in TypeScript catch blocks.
- No drag-and-drop or clear file state.
- Preview table is very dense.
- Completion message and validation summary need consistent toast/status patterns.
- Large CSV payloads should not be loaded through this UI without a clear size limit.

### Settings

**Observed**

- Organization profile and operational threshold form.
- Role-based edit controls.

**Issues**
- Loading is text-only.
- Field layout switches inconsistently between 2-column and 3-column grids.
- No visible required-field or inline validation patterns.
- Currency/timezone are free text instead of controlled selectors.
- Save state is not accompanied by toast or persistent success feedback.
- Organization identity and settings are correctly permission-aware at the UI level, but backend remains the enforcement authority.

### Error, Loading, and Not-found States

- Route-level loading is a small spinner and text.
- Route-level error exposes raw `error.message`, which is not appropriate for end users or production diagnostics.
- Most page states are text-only or custom banners.
- Empty states exist in several tables but vary in structure and content.
- No shared skeleton, retry, offline, or toast system exists.

## Responsive Findings

- Desktop is the primary layout target and the shell supports 1400px content width.
- Main content uses `p-5 lg:p-7`, but standard desktop and tablet are not independently tuned.
- Sidebar navigation has no mobile drawer.
- Header search and profile controls do not adapt consistently on small screens.
- POS grid stacks only at `lg`, leaving a cramped or narrow tablet state.
- Medicine, inventory, sales, ledger, reports, and audit tables use horizontal overflow instead of mobile record cards.
- Purchase and return multi-column forms can become difficult to scan on tablet/mobile.
- Modals use `p-4` but several fixed-width grids remain 2 or 3 columns.
- There is no evidence of a tested mobile layout for 375px, 768px, 1024px, and 1440px widths.

## Accessibility Findings

### Present

- `html` uses `lang="en"`.
- Many inputs have visible text labels.
- Icon-only controls include some `title` or `aria-label` attributes.
- Shared buttons use native `<button>` elements.
- Status values use text plus icons/badges.

### Missing or Weak

- No meaningful `aria-label` coverage on the top search or many icon-only POS/cart controls.
- Password visibility toggles have no accessible names.
- Modals lack `role="dialog"`, `aria-modal`, labels, initial focus, and Escape handling.
- No focus trap or scroll lock in custom modals.
- Visible focus styles are inconsistent outside global input CSS.
- Several close and quantity controls are too small for touch and lack clear names.
- Table information is not available as responsive cards or row-summary markup on small screens.
- Status alerts are not consistently announced to assistive technology.
- Inline validation is mostly absent; HTML `required` is used but custom field errors are not.
- `window.confirm()` and `alert()` are not suitable accessible confirmation/notification patterns.
- Color-only meaning appears in payment, stock, and status treatments.
- The global `text-white` remap can reduce contrast or hide component-level text intent.
- Keyboard shortcuts are not exposed for POS focus or checkout.

## Existing UI Inconsistencies

1. **Mixed themes:** some screens use the legacy dark slate classes, while newer audit/reports/screens use light classes. Global CSS masks this inconsistency.
2. **Mixed card patterns:** `pharma-card`, `Card`, `glass-panel`, and ad hoc bordered containers all render similar but different surfaces.
3. **Mixed headings:** hero banners, plain page headers, and card titles use inconsistent hierarchy and spacing.
4. **Mixed status patterns:** custom `badge-*` helpers, `Badge`, inline text, and raw colored text coexist.
5. **Mixed feedback:** banners, browser alerts, confirm dialogs, inline text, and modal success messages coexist.
6. **Mixed loading:** text-only loading, route spinner, partial `—` values, and pulse skeleton placeholders coexist.
7. **Mixed data access:** raw `fetch()` dominates while TanStack Query hooks exist for only a subset of entities.
8. **Mixed form controls:** repeated input CSS, native selects, no shared `Input`, `Select`, or `Field` components.
9. **Mixed modal markup:** fixed modal markup is repeated across medicines, inventory, purchasing, returns, sales, audit, and POS.
10. **Mixed responsive behavior:** some grids adapt and others remain 2 or 3 columns.
11. **Mixed page density:** the dashboard uses many decorative cards, while inventory and import use dense operational tables.
12. **Mixed actions:** primary buttons use repeated custom classes rather than the shared `Button` consistently.

## Component Consolidation Recommendations

### Improve existing components

- `Shell`: add mobile shell state and page layout structure
- `Sidebar`: navigation groups, active state, collapse state, mobile drawer
- `TopNav`: page title/breadcrumb, accessible search, profile menu, notification entry
- `Card`: formal variants and remove hover lifting by default
- `Button`: loading, icon, full-width, and icon-only conventions
- `Badge`: semantic status/type variants

### Add shared components

- `Input`, `Select`, `Textarea`, `Field`, `RequiredIndicator`
- `Dialog`, `ConfirmDialog`
- `DropdownMenu`
- `PageHeader`, `Breadcrumb`
- `FilterBar`, `SearchInput`, `Pagination`
- `DataTable`, responsive table wrapper, table action menu
- `EmptyState`, `ErrorState`, `LoadingSkeleton`
- `Toast`/notification region
- `StatusBadge`
- `Skeleton`

## Design Direction for Subsequent Milestones

- Deep royal blue is the primary brand color.
- Use white cards on a soft neutral gray or blue-gray application background.
- Use restrained 12px to 16px corner radii for cards and dialogs.
- Preserve green, amber, red, cyan, and neutral status semantics.
- Remove promotional gradients, blobs, excessive glows, and decorative emoji.
- Keep Inter and existing Lucide icons.
- Standardize 4/8/12/16/24/32 spacing and two or three text scales.
- Preserve existing routes and backend contracts.
- Keep permission checks in both navigation and page actions, with backend authorization remaining authoritative.

## Regression Risks

- Replacing global CSS remaps could change every page at once.
- Adding a mobile sidebar must not remove the fixed desktop layout behavior or active route state.
- POS changes must not alter sale payloads, FEFO behavior, discount handling, or payment methods.
- Inventory changes must not bypass `inventory.receive` or `inventory.adjust` permissions.
- Purchasing and return changes must not alter purchase state transitions or return inventory conditions.
- Data-table replacements must preserve existing API response shapes.
- Dialog replacements must not submit or close forms unexpectedly.
- Printing changes must preserve `window.print()` and receipt content.
- Permission changes must remain backend-enforced; frontend controls are presentation and usability aids.

## Milestone 1 Conclusion

The frontend has sufficient implementation and reusable API patterns to improve incrementally. The initial implementation should target the shell and shared components first, then migrate dashboard and operational pages without replacing the Next.js App Router or backend integration.

# PharmacyOS — Development Demo Credentials

> **Development Only:** Automatic demo seeding runs **only** when `NODE_ENV=development`. It never executes in production or test environments, and never overwrites or deletes real pharmacy accounts.

## Demo Pharmacy
- **Name:** Selam Care Pharmacy (`Selam Care Pharmacy PLC`)
- **Location:** Bole Sub-City, Addis Ababa, Ethiopia
- **Currency:** `ETB` (`Africa/Addis_Ababa`)
- **Tenant Flag:** `Organization.isDemo = true`
- **Default Password (all demo accounts):** `Demo@2026` *(override with `DEMO_SEED_PASSWORD` env var)*

## Role Accounts

| Role | Full Name | Email | Username | Password |
|---|---|---|---|---|
| **Owner** | Dr. Abebe Bekele | `owner@selamcare.et` | `selam_owner` | `Demo@2026` |
| **Manager** | Sara Tesfaye | `manager@selamcare.et` | `selam_manager` | `Demo@2026` |
| **Pharmacist** | Dawit Alemayehu | `pharmacist@selamcare.et` | `selam_pharmacist` | `Demo@2026` |
| **Cashier** | Hanna Girma | `cashier@selamcare.et` | `selam_cashier` | `Demo@2026` |
| **Inventory Staff** | Yonas Kebede | `inventory@selamcare.et` | `selam_inventory` | `Demo@2026` |
| **Accountant** | Meron Tadesse | `accountant@selamcare.et` | `selam_accountant` | `Demo@2026` |

## Seeded Dataset Overview
- **8** medicine categories
- **60** authentic Ethiopian pharmacy medicines with barcodes, SKUs, `reorderLevel`, and `prescriptionRequired`
- **90+** batches (healthy stock, low-stock, near-expiry, expired, and quarantined)
- **7** Ethiopian pharmaceutical suppliers
- **8** purchase orders (`COMPLETED`, `PARTIALLY_RECEIVED`, `SUBMITTED`, `DRAFT`) + supplier payments
- **60** historical FEFO sales over the last 30 days (including split payments & integer-cent ETB totals)
- **3** customer returns (`SELLABLE` & `DAMAGED`)
- **5** expense categories & **12** operating expenses in ETB
- Low-stock & near-expiry alerts + immutable `StockMovement` ledger

## Manual Run / Disable (Windows PowerShell)
```powershell
# Manually run demo seed in development
npm --prefix backend run seed:demo

# Disable automatic seeding on backend startup
$env:DISABLE_AUTO_DEMO_SEED = "true"
npm run dev:backend
```

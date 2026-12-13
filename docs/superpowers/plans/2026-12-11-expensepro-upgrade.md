# ExpensePro Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all audit bugs and upgrade ExpensePro into a reliable, modern, portfolio-grade local-first personal finance PWA with Accounts, Savings Goals, Smart Insights, Multi-Currency, JSON Backup, Print Reports, and full `en`/`hi`/`gu` i18n.

**Architecture:** Extract pure domain logic (`formatters`, `csv`, `recurrence`, `finance`, `storage`) into `js/core/` so both the browser app and Node's built-in `node --test` runner execute the exact same code. Keep zero-build vanilla ES6 modules on the frontend, decouple accent themes from light/dark mode, and render all user data via `textContent` / safe DOM nodes.

**Tech Stack:** HTML5, CSS3 + Tailwind CDN, Vanilla ES6 Modules, Chart.js CDN, Node.js `node:test` (`v24`), PWA (`manifest.webmanifest` + Service Worker).

**Spec:** `docs/superpowers/specs/2026-12-11-expensepro-upgrade-design.md`

## Global Constraints
- Zero runtime npm dependencies; browser code must run directly via static HTTP server without bundling.
- Preserve backwards compatibility with legacy `localStorage` keys (`transactions`, `recurringTransactions`, `budgets`, `categories`).
- Never inject user-controlled strings into `innerHTML`.
- All dates use local `YYYY-MM-DD` / `YYYY-MM` helpers; never `toISOString().split('T')[0]`.
- Keep all UI copy synced across `lang/en.json`, `lang/hi.json`, and `lang/gu.json`.

## Review Focus
- Editing an existing expense must never flip its sign to income even if the user edits only the description or category.
- CSV fields containing commas, quotes, newlines, or leading formula characters (`=`, `+`, `-`, `@`) must round-trip safely.
- Monthly recurring templates anchored on day 31 must clamp to month-end (e.g., Feb 28/29) without permanently drifting to day 28 in subsequent months.
- Transfers between two accounts must update both account balances without inflating total income or total expenses.
- Switching between any accent theme and dark mode must preserve readable WCAG AA contrast and immediately re-theme Chart.js canvases.

---

### Task 1: Core Formatters, Local Dates & Sanitization (`js/core/formatters.js`)

**Files:**
- Create: `js/core/formatters.js`
- Test: `tests/formatters.test.mjs`

**Interfaces:**
- Produces: `getLocalDateString(date)`, `parseLocalDate(dateStr)`, `addDaysLocal(dateStr, days)`, `addMonthsClamped(anchorDateStr, monthsToAdd)`, `formatCurrency(amount, currencyCode, hidden)`, `escapeHtml(str)`, `sanitizeCsvCell(val)`

- [ ] **Step 1: Write failing tests** in `tests/formatters.test.mjs` for local date formatting, month-end clamping (Jan 31 + 1 month -> Feb 28, + 2 months -> Mar 31), currency formatting (`INR`, `USD`, privacy mask), `escapeHtml`, and `sanitizeCsvCell`.
- [ ] **Step 2: Run `node --test tests/formatters.test.mjs`** and confirm failure.
- [ ] **Step 3: Implement `js/core/formatters.js`** cleanly with pure functions.
- [ ] **Step 4: Run `node --test tests/formatters.test.mjs`** and verify PASS.

---

### Task 2: RFC-4180 CSV Parser, Exporter & Recurrence Engine (`js/core/csv.js`, `js/core/recurrence.js`)

**Files:**
- Create: `js/core/csv.js`
- Create: `js/core/recurrence.js`
- Test: `tests/csv-recurrence.test.mjs`

**Interfaces:**
- Consumes: `addDaysLocal`, `addMonthsClamped`, `sanitizeCsvCell` from `./formatters.js`
- Produces: `parseCsv(text)`, `serializeCsv(transactions, recurringTemplates, accounts)`, `importCsvText(text, existingCategories, existingAccounts, idGen)`, `generatePendingInstances(templates, transactions, todayStr, idGen)`

- [ ] **Step 1: Write failing tests** in `tests/csv-recurrence.test.mjs` covering quoted commas/newlines/quotes in CSV, formula neutralization on export, template-instance ID remapping on import, legacy CSV compatibility (4-column and 7-column formats), and monthly/weekly recurrence without duplicate generation or anchor drift.
- [ ] **Step 2: Run `node --test tests/csv-recurrence.test.mjs`** and confirm failure.
- [ ] **Step 3: Implement `js/core/csv.js` and `js/core/recurrence.js`**.
- [ ] **Step 4: Run `node --test tests/csv-recurrence.test.mjs`** and verify PASS.

---

### Task 3: Financial Engine, Accounts, Goals, Insights & Storage (`js/core/finance.js`, `js/core/storage.js`)

**Files:**
- Create: `js/core/finance.js`
- Create: `js/core/storage.js`
- Test: `tests/finance-storage.test.mjs`

**Interfaces:**
- Consumes: `getLocalDateString` from `./formatters.js`
- Produces: `calculatePeriodSummary`, `calculateMoMDelta`, `calculateAccountBalances`, `calculateBudgetProgress`, `generateSmartInsights`, `filterAndSortTransactions`, `migrateLegacyState`, `validateBackupPayload`, `createDemoDataset`

- [ ] **Step 1: Write failing tests** in `tests/finance-storage.test.mjs` covering transfer exclusion from income/expense, account balance calculation, budget thresholds (normal, warning >=80%, exceeded >=100%), smart insights generation, legacy transaction migration (inferring `type` from sign), JSON backup validation, and demo dataset integrity.
- [ ] **Step 2: Run `node --test tests/finance-storage.test.mjs`** and confirm failure.
- [ ] **Step 3: Implement `js/core/finance.js` and `js/core/storage.js`**.
- [ ] **Step 4: Run `node --test tests/finance-storage.test.mjs`** and verify PASS.

---

### Task 4: Icons, Decoupled Themes, Safe Data Layer & i18n Sync

**Files:**
- Create: `js/icons.js`
- Modify: `js/utils.js`, `js/data.js`, `js/themes.js`, `js/langManager.js`
- Modify: `lang/en.json`, `lang/hi.json`, `lang/gu.json`

- [ ] **Step 1:** Create `js/icons.js` with consistent inline SVG icon helpers.
- [ ] **Step 2:** Rewrite `js/themes.js` so accent themes (`indigo`, `blue`, `emerald`, `slate`, `purple`, `rose`, etc. — preserving legacy keys) set `--accent-*` variables while `body.dark-mode` cleanly controls surface/text/border variables without conflict.
- [ ] **Step 3:** Upgrade `js/data.js` to wrap `js/core/storage.js`, `js/core/csv.js`, `js/core/recurrence.js`, managing `transactions`, `recurringTransactions`, `budgets`, `categories`, `accounts`, `goals`, and `settings` with full JSON backup/restore and 1-click Demo Data loading.
- [ ] **Step 4:** Upgrade `js/utils.js` (safe modal focus/Escape handling, leak-free confirmation modal, toast timer deduplication) and `js/langManager.js` (`textContent`-safe i18n, placeholder/aria-label translations, language label sync). Synchronize all keys across `lang/en.json`, `lang/hi.json`, and `lang/gu.json`.

---

### Task 5: Upgraded HTML Structure, Modern Craft CSS & Feature Modules

**Files:**
- Modify: `index.html`, `css/style.css`
- Create: `js/accounts.js`, `js/goals.js`
- Modify: `js/main.js`, `js/ui.js`, `js/transactions.js`, `js/budgets.js`, `js/categories.js`, `js/charts.js`, `js/analytics.js`

- [ ] **Step 1:** Update `index.html` with clean semantic landmarks, skip-to-content link, SVG icon slots, Dashboard period filter + Privacy toggle + Quick Add + Smart Insights + Accounts Strip + Budget Health + Recent Transactions, upgraded Transactions filter/bulk bar, Accounts & Goals panel, Export/Import + JSON Backup + Print Report panel, Settings (Currency, Themes, Categories, Recurring, Danger Zone), and accessible modals (with `Expense | Income | Transfer` type selector, Account/ToAccount, Notes, Goal modal, Account modal, and fixed Confirmation modal).
- [ ] **Step 2:** Overhaul `css/style.css` fixing syntax bugs, removing dead CSS, removing one-sided card border bars, adding `tabular-nums`, accessible focus rings, custom scrollbars, empty-state cards, responsive mobile drawer backdrop, and `@media print` statement layout.
- [ ] **Step 3:** Implement `js/accounts.js` and `js/goals.js` and update `js/ui.js`, `js/transactions.js`, `js/budgets.js`, `js/categories.js`, `js/charts.js`, `js/analytics.js`, and `js/main.js` using safe DOM construction (`textContent`) and unified currency/privacy/chart empty-state handling.

---

### Task 6: PWA Support & End-to-End Verification

**Files:**
- Create: `manifest.webmanifest`, `assets/icon.svg`, `sw.js`
- Modify: `index.html`, `js/main.js`

- [ ] **Step 1:** Add `assets/icon.svg`, `manifest.webmanifest`, and offline app-shell `sw.js` registered safely in `js/main.js`.
- [ ] **Step 2:** Run full Node test suite (`node --test tests/*.test.mjs`) and confirm 100% pass.
- [ ] **Step 3:** Serve the app locally, drive it in a real browser via Playwright (load demo data, add/edit/delete expense & verify sign preservation, transfer between accounts, add budget & goal, test dark mode + themes + Hindi/Gujarati toggle, inspect desktop + mobile layouts, check zero console errors), and verify everything passes cleanly.

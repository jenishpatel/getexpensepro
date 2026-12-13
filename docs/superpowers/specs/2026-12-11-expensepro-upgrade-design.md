# ExpensePro Upgrade Design Specification

**Date:** 2026-12-11
**Scope:** Approach 1 — Clean & Portfolio-Ready Local-First Upgrade

## 1. Intent & Goals
Upgrade the existing internship project (**ExpensePro**) from a basic `localStorage` tracker with several functional/security bugs into a reliable, polished, portfolio-grade personal finance web application while keeping its zero-build vanilla HTML/CSS/ES6 architecture.

### Primary Goals
1. **Eliminate all correctness, data-loss, and security bugs** identified in the codebase audit.
2. **Modernize the UI/UX** to craft-floor standards (SVG icon system, tabular numerals, unified theme + dark-mode system, empty states, 1-click demo data, keyboard/modal accessibility, mobile-native touch ergonomics).
3. **Add high-value personal finance capabilities:**
   - **Accounts / Payment Methods & Transfers** (Cash, Bank/UPI, Credit Card, custom accounts; transfers adjust account balances without distorting income/expense totals).
   - **Savings Goals** (target amount, saved progress, quick contributions, progress & pace feedback).
   - **Smart Insights & Budget Alerts** (month-over-month spending delta, 80%/100% budget alerts, category spend pace).
   - **Multi-Currency (`INR ₹`, `USD $`, `EUR €`, `GBP £`) & Privacy Mode** (hide/unhide amounts).
   - **Full JSON Backup/Restore + Fixed CSV Export/Import + Printable Monthly Statement**.
   - **Complete `en` / `hi` / `gu` i18n** + **Offline PWA (`manifest.webmanifest` + `sw.js`)**.
4. **Automated verification:** Node ESM unit tests (`node --test`) covering all pure financial, CSV, recurrence, and storage logic, plus live browser verification via Playwright.

### Non-Goals
- No backend server, user authentication, or cloud database sync (stays 100% local-first and deployable on static hosting).
- No build bundler migration (keeps native ES modules for zero-setup running).

## 2. Constraints
- Zero new runtime npm dependencies; keep Chart.js CDN and vanilla ES6 modules.
- Preserve backwards-compatibility with existing `localStorage` keys (`transactions`, `recurringTransactions`, `budgets`, `categories`) via safe migration on load.
- Never interpolate user-controlled strings into `innerHTML` (XSS prevention).
- All dates stored and compared in local `YYYY-MM-DD` / `YYYY-MM` strings without UTC `toISOString()` off-by-one shifts.

## 3. Approaches Considered
1. **Approach 1 (Selected): Clean & Portfolio-Ready Local-First Upgrade** — Fix all audit bugs, modularize pure domain logic with Node unit tests, modernize UI/accessibility, and add Accounts, Goals, Insights, Multi-Currency, JSON Backup, Print Report, and PWA.
2. **Approach 2: Stabilization & UI Polish Only** — Fix bugs and CSS/i18n without new finance features. Rejected because the user asked for meaningful new capabilities as well.
3. **Approach 3: Full-Stack Migration** — Add backend/DB/auth. Rejected for unnecessary complexity and deployment overhead.

## 4. Architecture & Data Model
### Core Modules (`js/core/`)
- `js/core/formatters.js` — Local date formatting/parsing (`getLocalDateString`, `addDaysLocal`, `addMonthsClamped`), `formatCurrency`, `escapeHtml`, `sanitizeCsvCell`.
- `js/core/csv.js` — RFC-4180 CSV parser (`parseCsv`) and exporter (`serializeCsv`) with `Type`, `Account`, `ToAccount`, and template ID remapping.
- `js/core/recurrence.js` — Pure `generatePendingInstances(templates, transactions, todayStr)` advancing strictly from template anchor dates.
- `js/core/finance.js` — Pure analytics/calculations (`calculatePeriodSummary`, `calculateMoMDelta`, `calculateAccountBalances`, `calculateBudgetProgress`, `generateSmartInsights`, `filterAndSortTransactions`).
- `js/core/storage.js` — Safe `localStorage` persistence, schema migration, JSON backup export/import validation, and curated clean demo dataset generator.

### Data Schema
- **Transaction:** `{ id, text, amount, type: 'income' | 'expense' | 'transfer', date: 'YYYY-MM-DD', category, accountId, toAccountId?, notes?, recurrentParentId? }`
  - `amount` stored positive for income/transfer, negative for expense (or derived cleanly from `type` while keeping legacy negative-amount compatibility on migration).
- **Recurring Template:** `{ id, text, amount, type, category, accountId, recurrence: 'weekly'|'monthly', date, recurrenceEndDate, lastGeneratedDate }`
- **Budget:** `{ id, category, limit, month: 'YYYY-MM' }`
- **Account:** `{ id, name, type: 'cash'|'bank'|'card'|'wallet', openingBalance }`
- **Goal:** `{ id, name, targetAmount, savedAmount, targetDate? }`
- **Settings:** `{ currency: 'INR'|'USD'|'EUR'|'GBP', themeAccent: string, darkMode: boolean, privacyMode: boolean, lang: 'en'|'hi'|'gu' }`

### UI & Presentation Layer
- `js/icons.js` — Consistent inline SVG icon registry (replaces all UI emojis).
- `js/themes.js` — Accent palette variables decoupled from light/dark surface mode so the top-bar dark-mode toggle always works cleanly with any theme.
- `js/langManager.js` & `lang/{en,hi,gu}.json` — Synchronized translations using safe `textContent` updates.
- `index.html`, `css/style.css`, `js/main.js`, `js/ui.js`, `js/transactions.js`, `js/budgets.js`, `js/accounts.js`, `js/goals.js`, `js/charts.js`, `js/analytics.js`, `js/categories.js`.
- `manifest.webmanifest`, `assets/icon.svg`, `sw.js`.

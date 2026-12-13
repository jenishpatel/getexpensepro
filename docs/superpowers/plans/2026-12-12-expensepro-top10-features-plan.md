# ExpensePro Top-10 User Needs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver all 10 high-impact personal finance workflows (Quick Natural-Language Entry, Daily Safe-to-Spend, Bank CSV Column Mapper + Duplicate Guard, Merchant Auto-Rules, Subscription Fixed-Burn Radar, Reimbursable IOUs, Custom Pay-Cycle Dates, Card Utilization & Debt Payoff, Budget Rollover, and 50/30/20 Needs/Wants/Savings View) inside the local-first React 19 + TypeScript + Vite architecture.

**Architecture:** All parsing, cycle date math, duplicate fingerprinting, rollover carry-forward, and repayment calculations live in pure TypeScript modules under `src/core/` with strict unit tests before any UI work. Reactive state persistence remains compatible with existing `localStorage` schemas via `migrateLegacyState`, adding optional fields cleanly without breaking existing user data. UI updates follow established patterns (`Vaul`, `Radix Dialog`, `cmdk`, `Sonner`, `Motion`, `Lucide`, three-layer tokens in `src/styles/`), with matched `en`/`hi`/`gu` localization keys verified by test.

**Tech Stack:** React 19, TypeScript 5.8 (`strict`, `noUnusedLocals`, `noUnusedParameters`), Vite 7, Vitest 3 (`node` + `jsdom` React Testing Library), Motion, Vaul, cmdk, Sonner, Radix Dialog, Chart.js.

## Global Constraints

- Zero external backend or third-party bank aggregator credentials; 100% local-first in `localStorage` + IndexedDB.
- Every pure calculation module in `src/core/` must stay framework-free (zero React/DOM imports) and covered by Vitest unit tests.
- Keyboard-initiated triggers (`cmdk`, shortcuts) keep `0ms` open/close motion; compositor-only animations (`transform`/`opacity`), zero `scale(0)` or `ease-in`, and `prefers-reduced-motion` respected.
- All three localization files (`src/locales/en.json`, `src/locales/hi.json`, `src/locales/gu.json`) must maintain identical sorted key sets with non-empty values.
- All code must pass `npm run typecheck`, `npm test`, and `npm run build` with zero warnings/errors.

## Review Focus

- **Pay-Cycle Boundary Clamping:** Setting `payCycleStartDay = 31` in February (28/29 days) must clamp period start/end boundaries cleanly without skipping or overlapping dates across months.
- **CSV Duplicate False Positives:** Two legitimate purchases on the same day with identical description/amount (e.g., two ₹120 coffees) inside the *same* CSV upload must only be flagged against *existing* transactions (not collide against sibling rows unless enabled).
- **Negative Budget Rollover Prevention:** Overspending a category by -₹500 in Month 1 must never penalize Month 2's rollover limit below zero (`Math.max(0, previousRemaining)`).
- **Reimbursement Settlement Integrity:** Marking an IOU transaction as settled must exclude or net out the reimbursed portion from personal category spend/budgets while preserving ledger auditability.
- **Natural-Language Parser Edge Cases:** Strings with numbers in the merchant name (`7-Eleven 240`, `Coffee 180+20 #dining`) must parse the numeric expression accurately without breaking the merchant label.

---

## Phase 1: Daily Habit & Friction Killers

### Task 1: Natural-Language Quick Entry Parser & Quick-Add Bar

**Files:**
- Modify: `src/core/formatters.ts` (add `parseQuickEntryText`)
- Modify: `src/features/ledger/LedgerView.tsx` (inline 1-line Quick-Add input above Ledger filters)
- Modify: `src/components/ui/CommandPalette.tsx` (optional fallback action: pressing Enter on unmatched input parses & logs quick entry or opens Drawer prefilled)
- Modify: `src/locales/en.json`, `src/locales/hi.json`, `src/locales/gu.json`
- Test: `tests/formatters.test.ts`

- [ ] **Step 1: Write failing tests for `parseQuickEntryText`**
  Test inputs:
  - `"Coffee 180 #dining #work"` -> `{ text: "Coffee", amount: 180, type: "expense", tags: ["dining", "work"], categoryGuess: "Food" }`
  - `"Salary +65000 Salary"` -> `{ text: "Salary", amount: 65000, type: "income", categoryGuess: "Salary" }`
  - `"7-Eleven 120+45 via Cash"` -> `{ text: "7-Eleven", amount: 165, accountHint: "Cash" }`
- [ ] **Step 2: Run `npm test` to confirm test fails** (`parseQuickEntryText` not exported).
- [ ] **Step 3: Implement `parseQuickEntryText(input, categories, accounts)`** in `src/core/formatters.ts` extracting trailing/standalone math expressions via `evaluateAmountExpression`, `#tags` via `normalizeTags`, `via <account>`, and matching keywords against known categories/accounts.
- [ ] **Step 4: Run `npm test` to verify parser tests pass.**
- [ ] **Step 5: Wire Quick-Add Bar in `LedgerView.tsx`** showing live parsed chip preview (*Amount*, *Category*, *#Tags*) + pressing `Enter` creates the entry immediately with a Sonner Undo toast or opens Drawer to refine.

---

### Task 2: Daily "Safe-to-Spend" Metric & Merchant Auto-Rules Engine

**Files:**
- Modify: `src/types/finance.ts` (add `AutoCategoryRule` interface & optional `autoRules?: AutoCategoryRule[]` in `FinanceStateSnapshot`)
- Modify: `src/core/finance.ts` (add `calculateSafeToSpend`, `matchAutoCategoryRule`)
- Modify: `src/core/storage.ts` (migrate/persist `autoRules` in `migrateLegacyState`)
- Modify: `src/hooks/useFinanceStore.tsx` (persist `expensepro_auto_rules` in `localStorage`, add `addAutoRule`, `deleteAutoRule`, auto-apply on `importCsvFile`)
- Modify: `src/features/dashboard/DashboardView.tsx` (surface **Safe-to-Spend / day** pill on KPI strip)
- Modify: `src/features/ledger/TransactionDrawer.tsx` (auto-suggest category/tags/account as user types Description unless manually overridden)
- Modify: `src/features/settings/SettingsView.tsx` (add compact Auto-Rules list & form)
- Test: `tests/finance-storage.test.ts`, `tests/ui-components.test.tsx`

- [ ] **Step 1: Write failing unit tests for `calculateSafeToSpend` & `matchAutoCategoryRule`** in `tests/finance-storage.test.ts` covering remaining unpaid recurring bills in current period and case-insensitive substring/regex keyword matching.
- [ ] **Step 2: Run `npm test` to observe expected failures.**
- [ ] **Step 3: Add `AutoCategoryRule` type, migration defaults, `calculateSafeToSpend`, and `matchAutoCategoryRule`**.
- [ ] **Step 4: Verify tests pass, then wire `useFinanceStore`, `DashboardView`, `TransactionDrawer`, and `SettingsView`**.

---

## Phase 2: Real-World Money Accuracy

### Task 3: Interactive Bank CSV Column Mapper & Duplicate Fingerprint Guard

**Files:**
- Modify: `src/core/csv.ts` (add `parseCsvPreview`, `detectCsvColumns`, `buildTxFingerprint`, `importMappedCsvRows`)
- Create: `src/features/backup/CsvMapperModal.tsx` (Radix `AppDialog` allowing column assignment for Date/Description/Amount or Debit+Credit/Category/Account, date format selection `YYYY-MM-DD | DD/MM/YYYY | MM/DD/YYYY`, and duplicate skip toggle showing skipped count)
- Modify: `src/hooks/useFinanceStore.tsx` & `src/features/backup/BackupView.tsx` (open mapper modal on custom CSV files while preserving 1-click ExpensePro native CSV import)
- Test: `tests/csv-recurrence.test.ts`

- [ ] **Step 1: Write failing tests in `tests/csv-recurrence.test.ts`** for separate Debit/Credit columns, `DD/MM/YYYY` bank dates, `autoRules` matching, and `buildTxFingerprint` duplicate detection against existing transactions while preserving legitimate same-CSV repeats.
- [ ] **Step 2: Run `npm test` to verify failure.**
- [ ] **Step 3: Implement mapping & fingerprint helpers in `src/core/csv.ts`.**
- [ ] **Step 4: Build `CsvMapperModal.tsx` and connect to `BackupView.tsx`.**

---

### Task 4: Subscription & Fixed-Burn Radar + Card Utilization & Debt Payoff Planner

**Files:**
- Modify: `src/types/finance.ts` (add optional `creditLimit?: number` and `statementDay?: number` on `Account`; optional `isSubscription?: boolean` on `RecurringRule`)
- Modify: `src/core/finance.ts` (add `calculateFixedBurnSummary`, `calculateDebtPayoffPlan` comparing Snowball vs Avalanche total interest and months to payoff)
- Modify: `src/core/storage.ts` (preserve `creditLimit` / `statementDay` during migration)
- Modify: `src/features/accounts-goals/AccountModal.tsx` & `AccountsGoalsView.tsx` (show Limit input for `'card'` accounts and Utilization bar `<=30%` healthy green vs warning/danger)
- Modify: `src/features/settings/SettingsView.tsx` & `src/features/dashboard/DashboardView.tsx` (show Monthly Fixed Burn & Annualized Cost summary on Upcoming/Recurring section)
- Modify: `src/components/ui/CalculatorsModal.tsx` (add 4th tab **"Debt Payoff"** comparing Snowball vs Avalanche schedules)
- Test: `tests/finance-storage.test.ts`, `tests/ui-components.test.tsx`

- [ ] **Step 1: Write failing tests** for `calculateFixedBurnSummary` (monthly normalization of daily/weekly/monthly/yearly active rules excluding paused rules) and `calculateDebtPayoffPlan` (verifying Avalanche saves equal or less interest than Snowball).
- [ ] **Step 2: Run `npm test` to fail cleanly.**
- [ ] **Step 3: Implement helpers, update `Account`, update modals/views, and verify tests pass.**

---

## Phase 3: Behavioral Flexibility & Social Precision

### Task 5: Budget Rollover Toggle & 50/30/20 Needs/Wants/Savings View

**Files:**
- Modify: `src/types/finance.ts` (add `rollover?: boolean` on `Budget` and optional `categoryBucket?: Record<string, 'needs' | 'wants' | 'savings'>` in `AppSettings`)
- Modify: `src/core/finance.ts` (add `calculateEffectiveBudgetLimit` carrying prior month positive remaining balance when `rollover === true`, and `calculate503020Breakdown`)
- Modify: `src/features/budgets/BudgetModal.tsx` & `BudgetsView.tsx` (add Rollover checkbox, rollover badge `+₹X carried over`, and top **50 / 30 / 20 Allocation Bar**)
- Test: `tests/finance-storage.test.ts`

- [ ] **Step 1: Write failing tests** verifying positive underspend carries over into effective budget limit while overspend clamps rollover carry to `0` (`no negative penalty`), and `calculate503020Breakdown` buckets Needs/Wants/Savings accurately.
- [ ] **Step 2: Implement core helpers, UI controls, and verify tests pass.**

---

### Task 6: Reimbursable / IOU Shared Expenses Tracker

**Files:**
- Modify: `src/types/finance.ts` (add `iou?: { counterparty: string; owedAmount: number; settled: boolean }` on `Transaction`)
- Modify: `src/core/finance.ts` (ensure `calculatePeriodSummary` and `calculateBudgetProgress` net out settled or track `owedAmount`, plus add `calculateIouBalances` returning per-person pending total)
- Modify: `src/features/ledger/TransactionDrawer.tsx`, `LedgerView.tsx`, and `AccountsGoalsView.tsx` (add `"Shared / Split with Friend (IOU)"` inputs inside Drawer, `"Owed: ₹X"` pill + 1-click **"Mark Settled"** action in Ledger, and **"Pending IOUs"** summary card in Accounts)
- Test: `tests/finance-storage.test.ts`

- [ ] **Step 1: Write failing tests** confirming an ₹1,200 dinner with ₹600 owed by Alex shows ₹600 personal expense when opted into net view / tracks ₹600 pending until marked settled.
- [ ] **Step 2: Implement core IOU math, Drawer toggle, Ledger settle button, and Accounts IOU summary card.**

---

### Task 7: Custom Pay-Cycle Start Day (`1–28`)

**Files:**
- Modify: `src/types/finance.ts` (add `payCycleStartDay?: number` in `AppSettings`, default `1`)
- Modify: `src/core/formatters.ts` (add `getPayCycleBounds(anchorMonthStr, startDay)` returning `[startDateStr, endDateStr]`)
- Modify: `src/core/finance.ts` (update `calculatePeriodSummary`, `calculateMoMDelta`, `calculateBudgetProgress`, `calculateBudgetPace`, and `filterAndSortTransactions` `'thisMonth'`/`'lastMonth'` to accept optional `[startDate, endDate]` bounds)
- Modify: `src/features/settings/SettingsView.tsx`, `DashboardView.tsx`, `BudgetsView.tsx`, `AnalyticsView.tsx` (add `"Pay-Cycle Start Day"` selector `1–28` in Settings and pass date window badge e.g. `25 Nov – 24 Dec` cleanly under MonthStepper)
- Test: `tests/formatters.test.ts`, `tests/finance-storage.test.ts`

- [ ] **Step 1: Write failing tests** for `getPayCycleBounds('2026-02', 25)` and `getPayCycleBounds('2026-02', 31)` (clamping to month end without overlapping).
- [ ] **Step 2: Implement date bounds helper and thread optional cycle bounds cleanly across analytics, budgets, and ledger filters.**

---

## Final Verification Gate (After Completing All Phases)

- [ ] Check matched keys & non-empty values across `src/locales/en.json`, `src/locales/hi.json`, and `src/locales/gu.json`.
- [ ] Run `npm run typecheck`, `npm test`, and `npm run build` inside the workspace and verify exit `0`.
- [ ] Smoke-test all new flows in Chromium via `vite preview` (Desktop `1280x800` & Mobile `375x812`): Quick-Entry parsing, Safe-to-Spend badge, Merchant Auto-Rule auto-fill, Bank CSV Mapper + Duplicate Skip, Card Utilization + Debt Payoff tab, Budget Rollover + 50/30/20 bar, IOU Mark Settled, Custom Pay-Cycle Day (`25`), zero console errors, and zero horizontal overflow.

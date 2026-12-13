# ExpensePro React + TypeScript Implementation Plan

> **For agentic workers:** Use TDD (`vitest run`) for all pure `src/core/` extensions before implementing UI components.

**Goal:** Migrate ExpensePro into a typed React + TypeScript + Vite codebase with Motion, Sonner, Vaul, cmdk, Radix Dialog, Lucide, bundled Chart.js, Split Transactions, Tags, IndexedDB Receipts, Spending Heatmap, Runway, and PIN Lock.

**Architecture:** Pure domain logic and schemas in `src/core/` + `src/types/`, persistent state context in `src/hooks/useFinanceStore.tsx`, IndexedDB blob storage in `src/services/receiptsDb.ts`, accessible UI primitives in `src/components/ui/`, and modular feature screens in `src/features/`.

**Tech Stack:** React 19, TypeScript 5, Vite 6, Vitest, Motion, Sonner, Vaul, cmdk, @radix-ui/react-dialog, Lucide React, Chart.js.

**Spec:** `docs/superpowers/specs/2026-12-12-expensepro-react-architecture-design.md`

---

### Task 1: Project Tooling & Packages
- Create `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`.
- Move static PWA/brand files (`assets/`, `manifest.webmanifest`, `robots.txt`, `sw.js`) into `public/`.
- Install dependencies cleanly and confirm `vite --version` & `vitest --version`.

### Task 2: Domain Types & Pure Core Modules (`src/types/`, `src/core/`) with TDD
- Write/port comprehensive failing Vitest tests in `tests/formatters.test.ts`, `tests/csv-recurrence.test.ts`, `tests/finance-storage.test.ts` covering existing behavior PLUS splits, tags, runway, calendar heatmap, and PIN hashing.
- Port and extend `formatters.ts`, `csv.ts`, `recurrence.ts`, `finance.ts`, and `storage.ts` in strict TypeScript.
- Verify all Vitest unit tests pass (`npm test`).

### Task 3: Design Tokens, Motion Primitives, Storage & i18n
- Move & structure modular styles (`src/styles/tokens.css`, `src/styles/global.css`, `src/styles/motion.css`).
- Copy and extend `src/locales/{en,hi,gu}.json` covering all new UI keys (`splits`, `tags`, `receipt`, `runway`, `heatmap`, `pinLock`, etc.).
- Implement `src/services/receiptsDb.ts`, `src/hooks/useI18n.tsx`, `src/hooks/useFinanceStore.tsx`.

### Task 4: UI Library Primitives & Feature Views
- Build `src/components/ui/` (`AppDialog`, `AppDrawer`, `CommandPalette`, `ShortcutsDialog`, `ConfirmDialog`, `PinLockScreen`) using Radix, Vaul, cmdk, Sonner, Motion.
- Build `src/components/layout/` (`Sidebar`, `TopNavbar`, `MobileDock`, `AppShell`).
- Build `src/components/charts/` using bundled `chart.js`.
- Build feature modules in `src/features/`: `DashboardView`, `LedgerView` + `TransactionDrawer` (presets, math parser, splits, tags, compressed receipt upload), `BudgetsView`, `AccountsGoalsView`, `AnalyticsView` (4 views + Calendar Heatmap + Tag Analytics), `BackupView`, `SettingsView` (themes, categories, recurring rules, PIN lock, reset).

### Task 5: Legacy Cleanup, Production Build & Browser Verification
- Remove legacy flat vanilla files (`js/`, root `css/`, `vendor/`, legacy `.mjs` tests) once fully superseded and verified cleanly.
- Update `public/sw.js` for built static SPA caching.
- Run `npm run typecheck`, `npm test`, `npm run build`, and Playwright Desktop/Mobile/Dark/Print checks against built `dist/` (`vite preview`).

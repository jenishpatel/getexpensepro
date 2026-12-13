# ExpensePro Production React & UI Upgrade Design

**Date:** 2026-12-12
**Selected Approach:** Approach A — React 19 + TypeScript + Vite + Tailwind/CSS Tokens + Motion/Sonner/Vaul/cmdk/Lucide/Chart.js

## 1. Intent & Goals
Upgrade **ExpensePro** from a vanilla ES-module project into a production-structured, strictly typed React + TypeScript application backed by battle-tested UI/animation primitives (`motion`, `sonner`, `vaul`, `cmdk`, `@radix-ui/react-dialog`, `lucide-react`, `chart.js`) while preserving 100% backward compatibility with existing `localStorage` user data, multi-currency support (`INR`, `USD`, `EUR`, `GBP`), and full `en` / `hi` / `gu` localization.

### Primary Capabilities Added
1. **Production Codebase Structure:** Domain separation into `src/core/`, `src/services/`, `src/hooks/`, `src/components/{ui,layout,charts}/`, `src/features/*`, `src/locales/`, and strict TypeScript models (`src/types/finance.ts`).
2. **Real UI & Motion Primitives:**
   - **Sonner** swipeable stacked toast notifications with interactive Undo action.
   - **Vaul** 1:1 pointer-physics drawers (`direction="right"` desktop / `"bottom"` mobile) for Transaction Inspector.
   - **cmdk** zero-latency instant Command Palette (`Ctrl/Cmd + K`) with zero transition delay on keyboard actions.
   - **Radix Dialog** accessible modals with built-in focus trapping, `Esc` handling, and trigger focus return.
   - **Motion** GPU-composited (`transform`/`opacity`) spring choreography & layout transitions honoring `prefers-reduced-motion: reduce`.
   - **Lucide React** & bundled **Chart.js** (zero runtime CDN script tags).
3. **New Personal Finance Capabilities:**
   - **Split Transactions:** Divide a single expense or income entry across multiple categories; category breakdowns and budget calculations credit each split allocation.
   - **Tags (`#tags`):** Tag chips on transactions, tag filtering in Ledger, and tag summary metrics.
   - **IndexedDB Receipt Attachments:** Store compressed receipt photos/thumbnails in IndexedDB (`expensepro_receipts`) keyed by `receiptId` without exhausting `localStorage`.
   - **Emergency Runway & Monthly Spending Heatmap:** Estimate months of cash runway from liquid account balances and render a daily spending intensity grid in Monthly Analytics.
   - **Local PIN App Lock:** Optional 4-digit PIN hashed with SHA-256 lock gate on startup and instant Lock command.

## 2. Non-Goals & Constraints
- Remains 100% local-first (no server/database); builds to a static `dist/` folder via `vite build` with PWA offline `sw.js`.
- Preserves existing `localStorage` keys (`transactions`, `recurringTransactions`, `budgets`, `categories`, `expensepro_accounts`, `expensepro_goals`, `expensepro_settings`, `lang`) seamlessly via `migrateLegacyState`.
- No `eval()` / `Function()` / unsanitized HTML injection (`innerHTML` eliminated by React JSX).
- All verification gates: `npm run typecheck`, `npm test` (Vitest TDD suite), `npm run build`, and Playwright Desktop/Mobile/Dark/Print E2E checks.

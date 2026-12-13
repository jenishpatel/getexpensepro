<div align="center">

# GetExpensePro

**A fast, 100% free, ad-free, local-first personal finance, budget, and cash-runway ledger.**

Built with **React 19**, **TypeScript**, and **Vite** — all transactions, budgets, bank CSV imports, split bills, and compressed receipts stay strictly inside your browser with zero accounts, zero bank passwords, and zero tracking.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](LICENSE.txt)

[Live App](https://getexpensepro.jenishdobariya108.workers.dev) · [Features](#features) · [Architecture](#zero-server-architecture) · [Getting Started](#getting-started) · [Project Structure](#project-structure) · [Deploy to Cloudflare](#deploy-to-cloudflare-free)

</div>

---

## Why GetExpensePro?

Most finance trackers either charge **$99–$109/year**, require **bank aggregator passwords**, or read your **SMS inbox**. **GetExpensePro** runs completely on-device inside your browser so every calculation happens instantaneously at zero server cost:

- **Public Product Showcase (`/`):** Live interactive Hero preview with 4 fintech themes, SVG Cashflow Sparkline & Health Gauge, Quick-Entry parser sandbox, Persona Workflows, interactive `@radix-ui/react-slider` SIP/EMI Simulator, and FAQ Accordion.
- **Interactive Demo Mode:** Try realistic sample data in one click, then use **Back to Landing Page** or **Start Real App (Clear Demo)** at any time.
- **Compliance & Transparency Pages (`?page=privacy`, `?page=terms`, `?page=about`):** Clear non-advisory disclaimers (India DPDP Act 2023 / RBI / SEBI notice & GDPR data-sovereignty rights).

---

## Features

| Area | Capabilities |
| :--- | :--- |
| **Dashboard & Runway** | Salary pay-cycle aware KPIs (`Net Worth`, `Income`, `Expenses`, `Net Savings`, `Safe / day`, `Cash Runway`), animated SVG `HealthGaugeSvg` & `CashflowSparklineSvg`, Smart Insights, Upcoming Recurring radar, and a 14-day **Backup Safety Nudge**. |
| **Fast Ledger & Quick-Add** | Single-line natural-language parser (`Coffee 180+40 #dining Food via Cash`), inline math evaluation, **Auto-Rules**, multi-category **Splits**, shared **Friend IOUs**, IndexedDB receipt photos, bulk actions, paginated rows, and **Undo** delete toasts. |
| **Budgets & 50/30/20** | Category monthly limits, unused budget **Rollover**, **Copy Previous Month**, daily allowance pace bars, and automatic Needs / Wants / Savings breakdown. |
| **Accounts & Goals** | Bank/UPI, Cash, Wallet, and Credit Card tracking with utilization bars plus Savings Goals with monthly pace targets and direct contributions. |
| **Analytics & Heatmaps** | `@radix-ui/react-tabs` views (`Trends`, `Daily`, `Monthly`, `Yearly`), Chart.js Doughnut/Bar/Line series, interactive **Daily Spending Heatmap** with Radix Tooltips, Tag breakdowns, and Top Merchants drilldowns. |
| **Bank CSV & Vault** | Interactive **Bank CSV Column Mapper** (auto-detects Debit/Credit columns, date formats, duplicate rows), Excel-safe CSV export, raw `.json` snapshots, **Local Vault Storage Health** meter, and password-encrypted `.epbackup` vaults (`PBKDF2` + `AES-256-GCM`). |
| **Planners & UX Polish** | Built-in **SIP Goal**, **Loan EMI**, **Bill Split**, and **Debt Avalanche vs. Snowball** calculators; **4 Fintech Surfaces** (`Warm Paper`, `Mercury Slate`, `Copilot Carbon`, `Cloud Trust`), 6 accents, `Ctrl+K` Command Palette, `?` shortcuts, Print/PDF reset CSS, and **English / Hindi / Gujarati** localization across `INR`, `USD`, `EUR`, and `GBP`. |

---

## Zero-Server Architecture

```mermaid
flowchart LR
    U["User Input / Bank CSV / Receipts"] --> A["React 19 Store & Finance Engine"]
    A --> L["browser localStorage (Ledger, Budgets, Rules)"]
    A --> I["IndexedDB (Compressed Receipt Images)"]
    A --> C["Web Crypto API (SHA-256 PIN Lock · AES-256-GCM)"]
    L --> E["Portable .csv / .json / .epbackup Exports & Clean Print PDF"]
    I --> E
    C --> E
```

Because state lives on the user's device, static CDN hosting serves 10,000+ concurrent users at **zero backend cost**, supported by:
- **`ErrorBoundary`** with **Download Emergency Backup** and **Backup & Reset App** crash-loop recovery.
- **Persistent storage request** (`navigator.storage.persist()`) + automated **Backup Safety Nudge** after 15+ real transactions.
- **Offline PWA Service Worker** (`public/sw.js`) caching immutable hashed `/assets/*` bundles with network-first HTML navigation fallback.

---

## Tech Stack

- **Framework:** React 19, TypeScript 5.8, Vite 7
- **UI Primitives & Motion:** Radix UI (`Dialog`, `Tabs`, `Accordion`, `Tooltip`, `Slider`), Vaul drawer, `cmdk` command palette, Motion (`motion/react`), Sonner toasts, Lucide icons, Chart.js 4
- **Client Cryptography & Storage:** Web Crypto API (`SHA-256`, `PBKDF2`, `AES-GCM`), `localStorage`, IndexedDB
- **Testing & CI:** Vitest 3, React Testing Library, `jsdom`, GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure site URL and contact email
cp .env.example .env

# 3. Start local development server
npm run dev

# 4. Run typecheck, full Vitest suite (45 tests), and production build
npm run typecheck
npm test
npm run build

# 5. Preview the production dist/ build locally
npm run preview
```

---

## Project Structure

```text
.
├── .github/workflows/ci.yml     # Automated typecheck, Vitest & Vite build CI
├── public/
│   ├── _headers                 # Cloudflare Pages / Netlify CSP & asset caching rules
│   ├── manifest.webmanifest     # PWA install metadata
│   ├── robots.txt               # Search engine crawl configuration
│   ├── sitemap.xml              # Landing, app & legal URLs
│   └── sw.js                    # Service Worker offline cache
├── src/
│   ├── components/
│   │   ├── charts/              # Chart.js charts & SVG motion graphics
│   │   ├── layout/              # Sidebar, TopNavbar, MobileDock
│   │   └── ui/                  # ErrorBoundary, AppDialog, CommandPalette, CalculatorsModal, PinLockScreen
│   ├── config/site.ts           # Site identity, URL & support contact
│   ├── core/                    # crypto.ts, csv.ts, finance.ts, formatters.ts, recurrence.ts, storage.ts
│   ├── features/
│   │   ├── public/              # PublicLandingView & LegalDocsView
│   │   ├── dashboard/           # KPIs, Health Gauge, Sparkline, Insights, Backup Nudge
│   │   ├── ledger/              # Quick-Add, Filters, Pagination, TransactionDrawer
│   │   ├── budgets/             # Pay-cycle budgets, Rollover & 50/30/20 allocation
│   │   ├── accounts-goals/      # Multi-account wallets, credit utilization & savings goals
│   │   ├── analytics/           # Radix subtabs, charts, Daily Heatmap, tags & merchants
│   │   ├── backup/              # CSV mapper, JSON & .epbackup vault, storage meter, Print PDF
│   │   └── settings/            # Theme studio, PIN lock, auto-rules & mobile shortcuts
│   ├── hooks/                   # FinanceStoreProvider & i18n loader
│   ├── locales/                 # en.json, hi.json, gu.json
│   └── styles/                  # Design tokens & responsive mobile-native stylesheets
└── tests/                       # Vitest unit, storage, UI & launch suites
```

---

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_SITE_URL` | `https://getexpensepro.jenishdobariya108.workers.dev` | Canonical URL used across site configuration |
| `VITE_CONTACT_EMAIL` | *(optional / blank)* | Optional email shown in **About & Contact** alongside GitHub Issues |

---

## Deploy to Cloudflare (Free)

Cloudflare Workers Static Assets (`wrangler.jsonc`) and Cloudflare Pages include **unlimited bandwidth** on the free tier and serve [`public/_headers`](public/_headers) automatically:

1. Push this repository to GitHub.
2. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Configure:
   - **Project name:** `getexpensepro`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy**. Every push to `main` automatically deploys live.

---

## Contributing & License

- Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
- Released under the [MIT License](LICENSE.txt).

# ExpensePro Free & Ad-Supported Live Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make ExpensePro live-ready as a 100% free forever, zero-paywall personal finance web app with AdSense-compliant public pages, zero-CLS ad/partner infrastructure, SEO indexing files, and Vercel/Cloudflare deploy configs.

**Architecture:** Keep all core finance workflows (`DashboardView`, `LedgerView`, `BudgetsView`, `AccountsGoalsView`, `AnalyticsView`, `BackupView`, `SettingsView`) completely local-first and free while wrapping entry with lightweight query-routable public routes (`landing`, `privacy`, `terms`, `disclosure`) and env-configured monetization components (`AdSlot`, `PartnerOffers`). Returning users with existing local transactions bypass the landing page straight into `DashboardView`.

**Tech Stack:** React 19, TypeScript 5.8, Vite 7, Vitest 3 + React Testing Library (`jsdom`), static hosting (`vercel.json` + Cloudflare/Netlify `public/_headers`).

**Spec:** [2026-12-13-free-ad-supported-launch-design.md](file:///d:/coding%20internship%20project%20%20and%20more/projects%20intership%20unified%20mentor/project%20final/expansepro/docs/superpowers/specs/2026-12-13-free-ad-supported-launch-design.md)

## Global Constraints

- Zero feature paywalls: every budget, analytics, backup vault, calculator, and CSV tool stays free forever.
- AdSense policy safety: never render `<AdSlot />` inside `TransactionDrawer`, `CommandPalette`, `ShortcutsModal`, `PinLockScreen`, `ConfirmDialog`, or `CsvMapperModal`.
- Zero CLS: `<AdSlot />` must reserve explicit CSS `min-height` (`90px` horizontal, `250px` rectangle) before ad hydration.
- External partner links must open with `target="_blank" rel="noopener noreferrer sponsored"` and show a visible `Sponsored` pill; placeholder/empty URLs (`""`) must not render broken links.
- All CSP rules in `vercel.json` and `public/_headers` must allow Google AdSense (`pagead2.googlesyndication.com`, `googleads.g.doubleclick.net`, `tpc.googlesyndication.com`), Google Fonts, and `data:image/*` / `blob:` for receipt previews and JSON/CSV downloads.

## Review Focus

- Direct crawl or bookmark of `/?page=privacy`, `/?page=terms`, or `/?page=disclosure` when the browser already holds `transactions` in `localStorage` must show the requested legal page instead of forcing redirection into `overview`.
- Invalid or missing `VITE_ADSENSE_CLIENT` (including whitespace, placeholder text, or non-`ca-pub-\d+` strings) must never inject `<script src="...adsbygoogle.js">` or throw unhandled DOM errors.
- Users clicking **"Open Free App"** from `PublicLandingView` with empty `localStorage` must persist their session/dismissal flag across tab switches inside the app so they are not bounced back to the landing page mid-session.
- `PARTNER_OFFERS` entries with empty `url` or blocked protocols (`javascript:`) must be filtered out safely before rendering.
- `vercel.json` and `public/_headers` must preserve SPA client routing while serving `/assets/*` with long cache TTL and `/sw.js` + `/index.html` without stale caching.

---

### Task 1: Env-Driven Monetization Config & Zero-CLS `AdSlot` + `PartnerOffers`

**Files:**
- Create: `.env.example`
- Create: `src/config/monetization.ts`
- Create: `src/components/monetization/AdSlot.tsx`
- Create: `src/components/monetization/PartnerOffers.tsx`
- Modify: `src/styles/global.css` (append landing + `.ad-slot-shell` + `.partner-offers` CSS classes cleanly)
- Test: `tests/monetization-public.test.tsx`

**Interfaces:**
- Produces `MonetizationConfig`, `AdSlotKey = 'landingBanner' | 'dashboardFooter' | 'analyticsFooter'`, `PartnerContext = 'debt' | 'sip' | 'emergency' | 'general'`, `isValidAdSensePublisherId(id: string): boolean`, `getActivePartnerOffers(context: PartnerContext, customOffers?: PartnerOffer[]): PartnerOffer[]`, `<AdSlot slotKey={AdSlotKey} variant="banner" | "card" />`, `<PartnerOffers context={PartnerContext} />`.

- [ ] **Step 1: Write failing tests for publisher validation, safe offer filtering, and `AdSlot` fallback**

```tsx
// tests/monetization-public.test.tsx
expect(isValidAdSensePublisherId('ca-pub-1234567890123456')).toBe(true);
expect(isValidAdSensePublisherId('ca-pub-placeholder')).toBe(false);
expect(getActivePartnerOffers('debt', [
  { id: 'bad', title: 'Bad', summary: 'x', ctaLabel: 'Go', url: 'javascript:alert(1)', context: 'debt' },
  { id: 'ok', title: 'Zero APR', summary: 'Lower rate', ctaLabel: 'Compare', url: 'https://example.com', context: 'debt' }
]).map((o) => o.id)).toEqual(['ok']);
```

- [ ] **Step 2: Run Vitest to confirm failure**

Run: `npx vitest run tests/monetization-public.test.tsx`
Expected: FAIL with missing module `src/config/monetization.ts`.

- [ ] **Step 3: Implement `src/config/monetization.ts`, `.env.example`, `AdSlot.tsx`, `PartnerOffers.tsx`, and CSS tokens/classes**
  - Validate `VITE_ADSENSE_CLIENT` strictly via `/^ca-pub-\d{10,20}$/`.
  - Inject `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=...` idempotently once per document head only when both publisher ID and slot ID are valid; push `{}` to `window.adsbygoogle` inside `try/catch` to survive ad blockers cleanly.
  - When unconfigured, render a subtle fixed-height container (`aria-hidden` minimal editorial card / hidden cleanly if empty env and `showPlaceholder` false) preserving layout geometry without throwing or rendering fake ads.
  - Filter `PartnerOffer` URLs with `URL` protocol check (`https:` only) and render `rel="noopener noreferrer sponsored"` + visible `Sponsored` tag.

- [ ] **Step 4: Run Vitest to verify Task 1 tests pass**

Run: `npx vitest run tests/monetization-public.test.tsx`
Expected: PASS.

---

### Task 2: Conversion-Focused Public Landing View & Smart Entry Routing

**Files:**
- Create: `src/features/public/PublicLandingView.tsx`
- Modify: `src/App.tsx` (query/state route `'landing' | 'legal' | 'app'`, returning-user detection, and sidebar/footer home link)
- Modify: `src/components/layout/Sidebar.tsx` (optional compact link to `Product Info / Legal` cleanly above footer shortcuts)
- Modify: `src/styles/global.css`
- Test: `tests/monetization-public.test.tsx`

**Interfaces:**
- Consumes: `useFinanceStore()` (`state.transactions`, `loadDemoData`), `<AdSlot slotKey="landingBanner" />`.
- Produces: `resolveInitialSurfaceMode(search: string, txCount: number): { mode: 'landing' | 'app' | 'legal'; legalTab?: LegalTab }`, `<PublicLandingView onLaunchApp={() => void} onTryDemo={() => void} onOpenLegal={(tab: LegalTab) => void} />`.

- [ ] **Step 1: Write failing tests for initial surface routing and CTAs**

```tsx
expect(resolveInitialSurfaceMode('', 0).mode).toBe('landing');
expect(resolveInitialSurfaceMode('', 5).mode).toBe('app');
expect(resolveInitialSurfaceMode('?app=1', 0).mode).toBe('app');
expect(resolveInitialSurfaceMode('?page=privacy', 12)).toEqual({ mode: 'legal', legalTab: 'privacy' });
```

- [ ] **Step 2: Run Vitest to confirm failure**

Run: `npx vitest run tests/monetization-public.test.tsx`
Expected: FAIL (`resolveInitialSurfaceMode` not defined).

- [ ] **Step 3: Implement `PublicLandingView.tsx` and update `App.tsx` routing**
  - Match existing Warm Paper editorial design tokens (`BrandLogo`, serif/Plus Jakarta Sans hierarchy, high contrast, zero generic AI-slop gradients).
  - Include: Hero ("Private expense tracker. $0 forever. Zero bank login."), primary **"Open Free App"** & secondary **"Explore Sample Ledger"** buttons, 4-point **ExpensePro vs Cloud Trackers** table, Interactive Quick-Entry teaser (`Coffee 180 #dining Food`), FAQ section, `<AdSlot slotKey="landingBanner" variant="banner" />`, and footer links (`Privacy Policy`, `Terms & Disclaimer`, `Ad Disclosure`, `About & Contact`).
  - Clicking **"Open Free App"** or **"Explore Sample Ledger"** transitions into `'app'` (`sessionStorage` flag keeps user inside `'app'` while empty).

- [ ] **Step 4: Run Vitest to verify Task 2 passes**

Run: `npx vitest run tests/monetization-public.test.tsx`
Expected: PASS.

---

### Task 3: Legal Compliance View (`Privacy`, `Terms`, `Ad Disclosure`, `Contact`) & In-App Placements

**Files:**
- Create: `src/features/public/LegalDocsView.tsx`
- Modify: `src/features/dashboard/DashboardView.tsx` (append calm bottom `<AdSlot slotKey="dashboardFooter" />` + `<PartnerOffers context="general" />` outside KPIs/charts)
- Modify: `src/features/analytics/AnalyticsView.tsx` (append bottom `<AdSlot slotKey="analyticsFooter" />`)
- Modify: `src/components/ui/CalculatorsModal.tsx` (wire contextual `<PartnerOffers context={subtab === 'debt' ? 'debt' : subtab === 'sip' ? 'sip' : 'general'} />` without ad scripts inside modals)
- Test: `tests/monetization-public.test.tsx`

**Interfaces:**
- Produces: `LegalTab = 'privacy' | 'terms' | 'disclosure' | 'about'`, `<LegalDocsView initialTab={LegalTab} onBack={() => void} onLaunchApp={() => void} />`.

- [ ] **Step 1: Write failing test for `LegalDocsView` tab switching and AdSense cookie disclosure copy**

```tsx
// Render LegalDocsView with initialTab="privacy"
// Assert mentions localStorage/IndexedDB + Google AdSense cookies / adssettings.google.com
// Switch to "disclosure" tab and verify affiliate transparency text appears
```

- [ ] **Step 2: Run Vitest to confirm failure**

Run: `npx vitest run tests/monetization-public.test.tsx`
Expected: FAIL (`LegalDocsView` missing).

- [ ] **Step 3: Implement `LegalDocsView.tsx` and wire Dashboard / Analytics / Calculators placements**
  - Cover all AdSense-mandatory sections cleanly in plain English: local-only data storage notice, third-party vendor cookies (Google AdSense / personalized ad opt-out), educational-only calculator disclaimer, transparent affiliate commission disclosure, and configurable contact email (`PUBLIC_SITE_CONFIG.contactEmail`).
  - Place `<AdSlot />` strictly at the calm bottom of `DashboardView` and `AnalyticsView` (never in modals or Ledger quick-add flow).

- [ ] **Step 4: Run Vitest and typecheck**

Run: `npx tsc -b --noEmit; npx vitest run`
Expected: PASS (`0` TS errors, all test files pass).

---

### Task 4: Crawlability, AdSense `ads.txt`, Sitemap & Pre-Hydration SEO Metadata

**Files:**
- Create: `public/sitemap.xml`
- Create: `public/ads.txt`
- Modify: `public/robots.txt`
- Modify: `index.html`

- [ ] **Step 1: Add `public/sitemap.xml`, `public/ads.txt` template, and sitemap pointer in `public/robots.txt`**
  - Include `/`, `/?page=privacy`, `/?page=terms`, `/?page=disclosure`, `/?page=about`, and `/?app=1`.
  - Keep `public/ads.txt` as a clear documented comment template (`# google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`) ready for the publisher ID at launch.

- [ ] **Step 2: Add semantic `<noscript>` overview inside `index.html`**
  - Provide crawlable product summary, core feature list, and privacy statement inside `<noscript>` so static scrapers and non-JS bots read rich domain copy immediately.

- [ ] **Step 3: Build `dist/` cleanly and verify static assets copied**

Run: `npx vite build`
Expected: `dist/sitemap.xml`, `dist/ads.txt`, `dist/robots.txt`, and `dist/index.html` present with zero build warnings.

---

### Task 5: Live Hosting Config (`vercel.json`, `public/_headers`) & Launch Guide (`README.md`)

**Files:**
- Modify: `vercel.json`
- Modify: `public/_headers`
- Modify: `README.md` (add Live Deployment, AdSense & Affiliate Env Setup, and AdSense Approval Checklist section)

- [ ] **Step 1: Populate `vercel.json` and `public/_headers`**
  - Add `/assets/*` `Cache-Control: public, max-age=31536000, immutable`.
  - Add `/sw.js` and `/index.html` `Cache-Control: no-cache`.
  - Add security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), camera=(), microphone=()`) plus AdSense/Fonts/local-crypto-compatible `Content-Security-Policy`.
  - Add Vercel SPA fallback rewrite `/(.*) -> /index.html` (preserving existing static files).

- [ ] **Step 2: Validate JSON syntax and document env vars + AdSense Go-Live Checklist in `README.md`**

Run: `node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8')); console.log('valid vercel.json')"`
Expected: `valid vercel.json`.

---

### Task 6: Final End-to-End Test Suite, Bundle Check & Live Preview QA

**Files:**
- Modify: `tests/monetization-public.test.tsx` (verify no stray layout crash / all routes clean)

- [ ] **Step 1: Run full automated verification**

Run: `npx tsc -b --noEmit; npx vitest run; npx vite build`
Expected: Exit `0`, all tests green, `PublicLandingView` and `LegalDocsView` split cleanly into separate Vite chunks without bloating initial JS.

- [ ] **Step 2: Smoke-check built app in headless Chromium (`vite preview`)**
  - Verify cold start (`localStorage` empty) lands on `PublicLandingView`, `Privacy Policy` link renders legal disclosures cleanly, **"Open Free App"** opens Onboarding/Dashboard, `?app=1` jumps straight to app, returning user with transactions lands straight on `DashboardView`, zero console errors, zero horizontal overflow (`1280x800` and `375x812`).

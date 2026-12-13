# ExpensePro Free & Ad-Supported Live Launch Design

## Intent & Strategy

Position **ExpensePro** as a **100% Free Forever, Zero-Sign-Up, Local-First Personal Finance Tracker** that beats subscription cloud apps ($99–$109/yr) and data-harvesting trackers, funded through **Google AdSense display placements** and **optional, clearly labeled financial partner offers** without ever locking features behind paywalls.

## Why Public Content & Legal Pages Are Required Before Ads

1. **Google AdSense Approval Rules:** AdSense rejects tool-only SPAs with no indexable public pages or missing legal disclosures. Shipping a crisp landing page, interactive public calculator access, FAQ, **Privacy Policy** (disclosing `localStorage`/IndexedDB + AdSense cookies/personalized ad opt-out), **Terms & Financial Disclaimer**, and **Affiliate/Ad Disclosure** satisfies policy checks.
2. **Search Traffic + High-Finance RPM:** Organic visitors searching for *free SIP planner*, *loan EMI*, *debt avalanche vs snowball*, or *privacy-first expense tracker* drive recurring traffic to public calculator and landing routes.
3. **Trust-First Ad Placement:** Display ads never appear inside Transaction Drawer, Quick-Add, PIN Lock, Command Palette, or confirmation modals. Fixed container `min-height` prevents Cumulative Layout Shift (CLS).

## Non-Goals

- No backend user database, login requirement, or paywall gating any ExpensePro feature.
- No SMS scraping or forced bank-credential aggregation.
- No fake or hardcoded third-party affiliate URLs in source (`PARTNER_OFFERS` render only when configured with real URLs).

## Architecture Overview

1. **Configuration Layer (`src/config/monetization.ts`, `.env.example`):** Typed env-driven AdSense publisher ID (`VITE_ADSENSE_CLIENT`), slot IDs (`VITE_AD_SLOT_LANDING`, `VITE_AD_SLOT_DASHBOARD`, `VITE_AD_SLOT_ANALYTICS`), site metadata (`VITE_SITE_URL`, `VITE_CONTACT_EMAIL`), and contextual partner offer definitions (`debt`, `sip`, `emergency`, `general`).
2. **Monetization UI (`src/components/monetization/AdSlot.tsx`, `PartnerOffers.tsx`):** Zero-CLS fixed-height `<AdSlot />` injecting `adsbygoogle.js` once when `VITE_ADSENSE_CLIENT` matches `^ca-pub-\d{10,20}$`; clean, dismissible/optional `<PartnerOffers />` rendering verified external links strictly with `Sponsored` badges and `rel="noopener noreferrer sponsored"`.
3. **Public Acquisition & Compliance Shell (`src/features/public/PublicLandingView.tsx`, `LegalDocsView.tsx`):**
   - Query/hash routing (`/?page=home|privacy|terms|disclosure|about` or `?app=1`) preserves deep-linkable URLs on static hosting (`vercel.json` / Cloudflare Pages).
   - First-time visitors with empty storage (`transactions.length === 0 && !sessionDismissed`) see the landing page with **"Open Free App"** and **"Try Demo Data"** CTAs. Returning users with saved ledger data go straight into `DashboardView`.
4. **Live Deploy & SEO Infrastructure (`vercel.json`, `public/_headers`, `public/sitemap.xml`, `public/ads.txt`, `public/robots.txt`, `index.html`):** Production security headers (CSP permitting AdSense + Google Fonts + local data URLs), immutable asset cache, `sitemap.xml`, `ads.txt` publisher template, and updated `<noscript>` SEO copy.

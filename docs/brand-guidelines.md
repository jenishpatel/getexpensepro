# ExpensePro Brand & Design System Guidelines

## 1. Brand Identity & Voice
- **Product:** ExpensePro — local-first personal finance tracker for daily expenses, budgets, accounts, and savings goals.
- **Voice:** Clear, direct, calm, and private. Actions name what they do (`Save Transaction`, `Download JSON Backup`); errors state the exact problem and how to recover.
- **Visual Personality:** High-clarity utility UI (Operate mode) with disciplined restraint—tabular numbers, crisp borders, intentional accent color, and calm motion.

## 2. Three-Layer Token Architecture (`css/style.css`)
1. **Primitives:** Raw palette scales (`--primitive-slate-*`, `--primitive-indigo-*`, `--primitive-green-*`, `--primitive-red-*`), typography (`--font-sans`), spacing (`--space-1`..`--space-6`), radii (`--radius-sm`..`--radius-lg`), and motion curves (`--ease-out`, `--ease-in-out`, `--ease-drawer`).
2. **Semantic:** Surface, text, border, status (`--income-color`, `--expense-color`, `--transfer-color`, `--warning-color`), and translucent chrome (`--nav-glass-bg`) tokens that adapt cleanly between light and dark mode.
3. **Component:** Scoped tokens (`--btn-height`, `--control-radius`, `--card-padding`, `--sidebar-width`) plus runtime accent overrides (`--accent`, `--accent-hover`, `--accent-soft`, `--accent-text`) in `js/themes.js`.

## 3. Typography & Numerals
- **Font:** `Plus Jakarta Sans` (`font-display: swap` via Google Fonts, system UI fallback) paired with `JetBrains Mono` strictly for ledger timestamps and shortcut hints.
- **Tracking & Optical Tuning:** Tighter tracking (`-0.03em`) on headings and KPI ledger figures; neutral `0` on body copy (`15px` root, `1.5` line-height).
- **Numerals:** All monetary amounts, percentages, and counts use `font-variant-numeric: tabular-nums`.

## 4. Iconography & Logo
- **App Mark:** `assets/icon.svg` (rounded Forest Jade `#0f766e` badge with clean wallet stroke).
- **UI Icons:** `js/icons.js` inline SVGs (`24x24` viewBox, `1.8` stroke weight, `round` caps/joins). Raw emojis are banned from UI controls.

## 5. Motion & Accessibility Rules
- Composite-only motion (`transform`, `opacity`, `clip-path`). No `transition: all`, no `scale(0)`, no `ease-in`.
- Hover styles gated behind `@media (hover: hover) and (pointer: fine)`.
- Honors `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, and `prefers-contrast: more`.

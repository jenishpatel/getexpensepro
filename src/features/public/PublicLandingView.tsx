import React, { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import * as Accordion from '@radix-ui/react-accordion';
import * as Slider from '@radix-ui/react-slider';
import * as Tooltip from '@radix-ui/react-tooltip';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import {
  ArrowRight,
  Calculator,
  CalendarClock,
  Check,
  ChevronDown,
  FileSpreadsheet,
  Globe,
  HardDrive,
  Lock,
  Palette,
  Printer,
  ShieldCheck,
  Sparkles,
  SplitSquareVertical,
  TrendingDown,
  UploadCloud,
  Users,
  Wallet,
  Zap
} from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo.tsx';
import { CashflowSparklineSvg, HealthGaugeSvg } from '../../components/charts/MotionGraphics.tsx';
import { UiTooltip } from '../../components/ui/UiTooltip.tsx';
import { PUBLIC_SITE_CONFIG } from '../../config/site.ts';
import { calculateLoanEmi, calculateSipProjection } from '../../core/finance.ts';
import { formatCurrency, parseQuickEntryText } from '../../core/formatters.ts';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from '../../core/storage.ts';
import { applyThemeState } from '../../utils/themes.ts';
import type { ThemeAccent, ThemeSurface } from '../../types/finance.ts';
import type { LegalTab } from '../../App.tsx';

interface PublicLandingViewProps {
  onLaunchApp: () => void;
  onTryDemo: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

type ShowcaseTab = 'quick-add' | 'budgets' | 'vault' | 'debt';

const QUICK_CHIPS = [
  'Coffee 180+40 #dining Food via Cash',
  'Swiggy Dinner 480 #dining Food',
  'Metro Pass 900 #commute Transport via Cash',
  '+12000 Freelance Audit Salary'
];

const PREVIEW_LOCALES = [
  { id: 'en-in', label: 'EN · ₹', sample: '₹1,24,500' },
  { id: 'hi-in', label: 'हिन्दी · ₹', sample: '₹1,24,500' },
  { id: 'gu-in', label: 'ગુજરાતી · ₹', sample: '₹1,24,500' },
  { id: 'en-us', label: 'USD · $', sample: '$1,480.00' }
] as const;

const PREVIEW_SURFACES: Array<{ id: ThemeSurface; label: string; dark: boolean; accent: ThemeAccent; swatch: string }> = [
  { id: 'paper', label: 'Paper', dark: false, accent: 'jade', swatch: '#f5f5f2' },
  { id: 'mercury', label: 'Mercury', dark: true, accent: 'cobalt', swatch: '#141726' },
  { id: 'copilot', label: 'Copilot', dark: true, accent: 'indigo', swatch: '#090d16' },
  { id: 'cloud', label: 'Cloud', dark: false, accent: 'cobalt', swatch: '#f4f7fb' }
];

const HERO_EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const PublicLandingView: React.FC<PublicLandingViewProps> = ({
  onLaunchApp,
  onTryDemo,
  onOpenLegal
}) => {
  const { scrollYProgress } = useScroll();
  const scrollBarScale = useSpring(scrollYProgress, { stiffness: 300, damping: 32, restDelta: 0.001 });

  const [sampleInput, setSampleInput] = useState(QUICK_CHIPS[0]);
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('quick-add');
  const [previewSurface, setPreviewSurface] = useState<ThemeSurface>('paper');
  const [previewLocale, setPreviewLocale] = useState<(typeof PREVIEW_LOCALES)[number]['id']>('en-in');
  const [calcPreviewMode, setCalcPreviewMode] = useState<'sip' | 'emi'>('sip');
  const [sipGoal, setSipGoal] = useState('500000');
  const [sipMonths, setSipMonths] = useState('24');

  const handlePreviewSurface = (opt: (typeof PREVIEW_SURFACES)[number]) => {
    setPreviewSurface(opt.id);
    applyThemeState(opt.accent, opt.dark, opt.id);
  };

  const parsedSample = useMemo(
    () => parseQuickEntryText(sampleInput, DEFAULT_CATEGORIES, DEFAULT_ACCOUNTS),
    [sampleInput]
  );

  const safeToSpendPreview = useMemo(() => {
    const baseLiquid = 34500;
    const adj = parsedSample
      ? parsedSample.type === 'income'
        ? parsedSample.amount
        : -parsedSample.amount
      : 0;
    return Math.max(0, Math.round(((baseLiquid + adj) / 14) * 100) / 100);
  }, [parsedSample]);

  const sparklineValues = useMemo(() => {
    const base = [18500, 22400, 21900, 28600, 31200];
    const delta = parsedSample ? (parsedSample.type === 'income' ? parsedSample.amount : -parsedSample.amount) : 0;
    return [...base, Math.max(4000, 34500 + delta)];
  }, [parsedSample]);

  const healthPreview = useMemo(() => {
    if (!parsedSample) return 91;
    if (parsedSample.type === 'income') return 96;
    return parsedSample.amount > 1500 ? 84 : 91;
  }, [parsedSample]);

  const liveCalcSummary = useMemo(() => {
    const target = Math.max(1000, Number(sipGoal) || 500000);
    const months = Math.max(3, Math.min(360, Number(sipMonths) || 24));
    if (calcPreviewMode === 'sip') {
      const res = calculateSipProjection(target, 12, months);
      const principalPct = target > 0 ? Math.min(100, Math.round((res.totalInvested / target) * 100)) : 80;
      return {
        primaryLabel: 'Monthly SIP (12% p.a.)',
        primaryValue: res.monthlyInvestment,
        firstStatLabel: 'Principal Invested',
        firstStatVal: res.totalInvested,
        secondStatLabel: 'Est. Compounding Gain',
        secondStatVal: res.estimatedGain,
        ratioPct: principalPct
      };
    }
    const res = calculateLoanEmi(target, 9.5, months);
    const principalPct = res.totalPayment > 0 ? Math.min(100, Math.round((target / res.totalPayment) * 100)) : 80;
    return {
      primaryLabel: 'Estimated Monthly EMI (9.5%)',
      primaryValue: res.emi,
      firstStatLabel: 'Loan Principal',
      firstStatVal: target,
      secondStatLabel: 'Total Interest',
      secondStatVal: res.totalInterest,
      ratioPct: principalPct
    };
  }, [calcPreviewMode, sipGoal, sipMonths]);

  return (
    <Tooltip.Provider delayDuration={300} skipDelayDuration={200}>
      <div className="public-shell">
        <header className="public-topbar-wrap">
          <div className="public-topbar">
            <button type="button" className="public-brand-btn" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <span className="brand-mark" aria-hidden="true">
                <BrandLogo size={18} />
              </span>
              <strong>{PUBLIC_SITE_CONFIG.siteName}</strong>
            </button>

            <nav className="public-top-nav" aria-label="Public navigation">
              <a className="public-nav-link" href="#capabilities">Features</a>
              <a className="public-nav-link" href="#workflows">Workflows</a>
              <a className="public-nav-link" href="#security">Privacy</a>
              <a className="public-nav-link" href="#compare">Compare</a>
              <button type="button" className="public-nav-link" onClick={() => onOpenLegal('privacy')}>
                Privacy Policy
              </button>
              <button type="button" className="public-nav-link" onClick={() => onOpenLegal('about')}>
                About
              </button>
              <button type="button" className="btn btn-primary btn-sm public-cta-btn" onClick={onLaunchApp}>
                <span>Open Free App</span>
                <ArrowRight size={14} className="cta-arrow-shift" />
              </button>
            </nav>
          </div>
          <motion.div className="scroll-progress-line" style={{ scaleX: scrollBarScale }} aria-hidden="true" />
        </header>

        <main className="public-main">
          <section className="public-hero-wrap" aria-labelledby="landing-hero-title">
            <div className="public-hero-ambient" aria-hidden="true" />
            <div className="public-hero-grid">
              <div className="public-hero-copy">
                <motion.h1
                  id="landing-hero-title"
                  className="public-hero-title"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, ease: HERO_EASE }}
                >
                  Private Expense &amp; Budget Ledger. Free Forever.
                </motion.h1>

                <motion.div
                  className="public-hero-support"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.44, delay: 0.08, ease: HERO_EASE }}
                >
                  <p className="public-hero-sub">
                    Track daily spending, know your real Safe-to-Spend after upcoming bills, import Indian or global bank CSVs, split bills with friends, and lock backups with AES-256 encryption—100% locally in your browser.
                  </p>

                  <div className="public-hero-actions">
                    <button type="button" className="btn btn-primary public-hero-cta public-cta-btn" onClick={onLaunchApp}>
                      <span>Open Free App</span>
                      <ArrowRight size={16} className="cta-arrow-shift" />
                    </button>
                    <button type="button" className="btn public-hero-cta public-cta-btn" onClick={onTryDemo}>
                      <Sparkles size={15} />
                      <span>Try Interactive Demo</span>
                    </button>
                  </div>

                  <div className="public-trust-row" aria-label="Key product guarantees">
                    <span><ShieldCheck size={14} /> Zero bank passwords</span>
                    <span><Globe size={14} /> EN / HI / GU · ₹ $ € £</span>
                    <span><Lock size={14} /> Offline PWA + AES-256</span>
                  </div>
                </motion.div>
              </div>

              <motion.div
                className="hero-app-frame"
                aria-label="Interactive GetExpensePro live ledger preview"
                initial={{ opacity: 0, y: 16, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.54, delay: 0.14, ease: HERO_EASE }}
              >
                <div className="app-frame-bar">
                  <div className="app-frame-dots" aria-hidden="true">
                    <span /><span /><span />
                  </div>
                  <div className="hero-surface-pills" role="group" aria-label="Preview fintech surface theme">
                    {PREVIEW_SURFACES.map((opt) => (
                      <UiTooltip key={opt.id} content={`Preview ${opt.label} theme`}>
                        <button
                          type="button"
                          className={`surface-mini-pill ${previewSurface === opt.id ? 'active' : ''}`}
                          onClick={() => handlePreviewSurface(opt)}
                        >
                          {opt.label}
                        </button>
                      </UiTooltip>
                    ))}
                  </div>
                </div>

                <div className="hero-frame-visual-row">
                  <div className="hero-frame-spark-card">
                    <div className="hero-spark-head">
                      <div>
                        <span className="info-text">Safe / Day</span>
                        <strong className="tabular-nums hero-big-stat">
                          {formatCurrency(safeToSpendPreview, 'INR')}
                        </strong>
                      </div>
                      <span className="delta-badge positive tabular-nums">5.5 mo runway</span>
                    </div>
                    <CashflowSparklineSvg values={sparklineValues} height={46} width={220} />
                  </div>

                  <div className="hero-frame-gauge-card">
                    <HealthGaugeSvg score={healthPreview} size={74} />
                    <span className="info-text" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                      Health Score
                    </span>
                  </div>
                </div>

                <div className="public-sandbox-card">
                  <label htmlFor="landing-quick-input" className="form-label">
                    Try Natural-Language Quick Entry
                  </label>
                  <input
                    id="landing-quick-input"
                    type="text"
                    className="input"
                    value={sampleInput}
                    onChange={(e) => setSampleInput(e.target.value)}
                    aria-label="Try quick entry syntax"
                  />
                  <div className="quick-chip-strip">
                    {QUICK_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className={`preset-chip ${sampleInput === chip ? 'active' : ''}`}
                        onClick={() => setSampleInput(chip)}
                      >
                        {chip.split(' ').slice(0, 2).join(' ')}
                      </button>
                    ))}
                  </div>

                  <div className="calc-result-box">
                    {parsedSample ? (
                      <div className="tx-preview-row tabular-nums">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="split-badge">{parsedSample.category}</span>
                          <strong>{parsedSample.text}</strong>
                        </div>
                        <strong className={parsedSample.type === 'income' ? 'income' : 'expense'}>
                          {parsedSample.type === 'income' ? '+' : '-'}
                          {formatCurrency(parsedSample.amount, 'INR')}
                        </strong>
                      </div>
                    ) : (
                      <span className="info-text">
                        Type an item + amount like &ldquo;Metro 90 #commute Transport via Cash&rdquo;.
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          <section className="public-facts-strip" aria-label="Architecture and pricing highlights">
            <div className="fact-pill-card">
              <strong className="tabular-nums">₹0 / $0 Forever</strong>
              <span className="info-text">No subscriptions or tiers</span>
            </div>
            <div className="fact-pill-card">
              <strong className="tabular-nums">0 Server Uploads</strong>
              <span className="info-text">Runs locally in browser</span>
            </div>
            <div className="fact-pill-card">
              <strong className="tabular-nums">4 Fintech Surfaces</strong>
              <span className="info-text">Paper · Mercury · Copilot · Cloud</span>
            </div>
            <div className="fact-pill-card">
              <strong className="tabular-nums">AES-256-GCM Vault</strong>
              <span className="info-text">Encrypted offline portability</span>
            </div>
          </section>

          <section id="capabilities" className="card public-showcase-section" aria-labelledby="showcase-heading">
            <div className="public-section-head">
              <h2 id="showcase-heading" className="public-section-title">
                Built to replace bloated spreadsheets and ₹9,000/yr trackers
              </h2>
              <p className="info-text">
                Explore the four workflows people use every week—zero sign-up required.
              </p>
            </div>

            <Tabs.Root
              value={showcaseTab}
              onValueChange={(val) => setShowcaseTab(val as ShowcaseTab)}
              activationMode="automatic"
            >
              <Tabs.List className="radix-tabs-list" aria-label="Product workflow showcase">
                {(
                  [
                    { id: 'quick-add', label: 'Quick-Add & Friend IOUs', Icon: Zap },
                    { id: 'budgets', label: 'Rollover & 50/30/20', Icon: Wallet },
                    { id: 'vault', label: 'Bank CSV & Encrypted Vault', Icon: FileSpreadsheet },
                    { id: 'debt', label: 'Debt Payoff Engine', Icon: TrendingDown }
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = showcaseTab === id;
                  return (
                    <Tabs.Trigger key={id} value={id} className={`radix-tab-trigger ${active ? 'active' : ''}`}>
                      {active && (
                        <motion.span
                          layoutId="landing-showcase-pill"
                          className="radix-tab-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        />
                      )}
                      <Icon size={15} strokeWidth={1.9} />
                      <span>{label}</span>
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>

              <div className="radix-tabs-panel-wrap">
                <AnimatePresence mode="popLayout" initial={false}>
                  {showcaseTab === 'quick-add' && (
                    <motion.div
                      key="quick-add"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: HERO_EASE }}
                      className="showcase-grid"
                    >
                      <div>
                        <h3>Log split bills, inline math, and IOUs in 4 seconds</h3>
                        <p className="info-text">
                          Type <code>500+18%</code>, match merchants via auto-rules (<code>swiggy &rarr; Food #dining</code>), split receipts across categories, and settle shared friend IOUs with automatic account balance reconciliation.
                        </p>
                      </div>
                      <div className="showcase-demo-box tabular-nums">
                        <div className="showcase-demo-line">
                          <span><SplitSquareVertical size={14} /> Swiggy Dinner (Split 2)</span>
                          <strong>-₹590.00</strong>
                        </div>
                        <div className="showcase-demo-line">
                          <span className="iou-badge">Alex owes ₹295.00</span>
                          <span className="split-badge">Auto-Rule: #dining</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {showcaseTab === 'budgets' && (
                    <motion.div
                      key="budgets"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: HERO_EASE }}
                      className="showcase-grid"
                    >
                      <div>
                        <h3>Custom salary pay-cycles &amp; unused balance rollover</h3>
                        <p className="info-text">
                          Paid on the 25th instead of the 1st? Set Pay-Cycle Start Day to 25 and watch Overview KPIs, Budgets, Smart Insights, and your 50/30/20 allocation align automatically.
                        </p>
                      </div>
                      <div className="showcase-demo-box tabular-nums">
                        <div className="showcase-demo-line">
                          <span>Food Budget + Rollover</span>
                          <strong>₹4,850 / ₹7,000</strong>
                        </div>
                        <div className="allocation-bar" aria-hidden="true">
                          <motion.span
                            className="allocation-seg-needs"
                            initial={{ width: 0 }}
                            animate={{ width: '54%' }}
                            transition={{ duration: 0.45, ease: HERO_EASE }}
                          />
                          <motion.span
                            className="allocation-seg-wants"
                            initial={{ width: 0 }}
                            animate={{ width: '24%' }}
                            transition={{ duration: 0.45, delay: 0.05, ease: HERO_EASE }}
                          />
                          <motion.span
                            className="allocation-seg-savings"
                            initial={{ width: 0 }}
                            animate={{ width: '22%' }}
                            transition={{ duration: 0.45, delay: 0.1, ease: HERO_EASE }}
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {showcaseTab === 'vault' && (
                    <motion.div
                      key="vault"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: HERO_EASE }}
                      className="showcase-grid"
                    >
                      <div>
                        <h3>Universal Bank CSV Mapper + AES-256 encrypted `.epbackup`</h3>
                        <p className="info-text">
                          Drop CSV exports from HDFC, ICICI, SBI, or global banks—Debit/Withdrawal &amp; Credit/Deposit columns and date formats auto-detect with duplicate-row protection. Export password-locked backups via Web Crypto.
                        </p>
                      </div>
                      <div className="showcase-demo-box tabular-nums">
                        <div className="showcase-demo-line">
                          <span>PBKDF2 · AES-256-GCM</span>
                          <span className="split-badge">120k iterations</span>
                        </div>
                        <div className="showcase-demo-line">
                          <span>Warm Paper · Mercury · Copilot · Cloud</span>
                          <span className="split-badge">4 Themes</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {showcaseTab === 'debt' && (
                    <motion.div
                      key="debt"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: HERO_EASE }}
                      className="showcase-grid"
                    >
                      <div>
                        <h3>Compare Debt Avalanche vs. Snowball side-by-side</h3>
                        <p className="info-text">
                          See exact payoff months and interest saved across credit cards or EMIs, plus live credit-limit utilization bars inside Accounts &amp; Wallets.
                        </p>
                      </div>
                      <div className="showcase-demo-box tabular-nums">
                        <div className="showcase-demo-line">
                          <span>Avalanche (Highest APR)</span>
                          <strong style={{ color: 'var(--income-color)' }}>10 mo · ₹3,144 int</strong>
                        </div>
                        <div className="progress-track">
                          <motion.div
                            className="progress-fill"
                            initial={{ width: 0 }}
                            animate={{ width: '72%' }}
                            transition={{ duration: 0.45, ease: HERO_EASE }}
                          />
                        </div>
                        <div className="showcase-demo-line">
                          <span>Snowball (Lowest Balance)</span>
                          <span>11 mo · ₹3,745 int</span>
                        </div>
                        <div className="progress-track">
                          <motion.div
                            className="progress-fill warning"
                            initial={{ width: 0 }}
                            animate={{ width: '88%' }}
                            transition={{ duration: 0.45, delay: 0.06, ease: HERO_EASE }}
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </Tabs.Root>
          </section>

          <section className="cards-grid-3" aria-label="Platform highlights">
            <article className="card highlight-bento-card">
              <div className="highlight-icon-box"><Palette size={17} /></div>
              <h3>4 Signature Fintech Surfaces</h3>
              <p className="info-text">Switch seamlessly between Warm Paper, Mercury Slate, Copilot Carbon, and Cloud Trust with 6 accent colors.</p>
              <div className="bento-mini-controls" role="group" aria-label="Quick surface swatches">
                {PREVIEW_SURFACES.map((opt) => (
                  <button
                    key={`bento-${opt.id}`}
                    type="button"
                    className={`bento-swatch-btn ${previewSurface === opt.id ? 'active' : ''}`}
                    onClick={() => handlePreviewSurface(opt)}
                  >
                    <span className="bento-swatch-dot" style={{ backgroundColor: opt.swatch }} aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </article>
            <article className="card highlight-bento-card">
              <div className="highlight-icon-box"><Globe size={17} /></div>
              <h3>India &amp; Global Ready</h3>
              <p className="info-text">Full English, Hindi (हिन्दी), and Gujarati (ગુજરાતી) parity with INR, USD, EUR, and GBP formatting.</p>
              <div className="bento-mini-controls">
                {PREVIEW_LOCALES.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    className={`bento-swatch-btn ${previewLocale === loc.id ? 'active' : ''}`}
                    onClick={() => setPreviewLocale(loc.id)}
                  >
                    <span>{loc.label}</span>
                  </button>
                ))}
              </div>
              <div className="info-text tabular-nums" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                Formatted example: {PREVIEW_LOCALES.find((l) => l.id === previewLocale)?.sample}
              </div>
            </article>
            <article className="card highlight-bento-card">
              <div className="highlight-icon-box"><Printer size={17} /></div>
              <h3>Clean PDF &amp; CSV Statements</h3>
              <p className="info-text">Dark mode automatically resets to crisp black ink on white paper during printing, with Excel-safe CSV exports.</p>
              <div className="bento-mini-controls" aria-hidden="true">
                <span className="split-badge">AES-256-GCM Vault</span>
                <span className="split-badge">Excel-Safe CSV</span>
                <span className="split-badge">Clean Print</span>
              </div>
            </article>
          </section>

          <section id="workflows" className="card public-showcase-section" aria-labelledby="workflows-heading">
            <div className="public-section-head">
              <h2 id="workflows-heading" className="public-section-title">
                Built for every personal money workflow
              </h2>
              <p className="info-text">
                Inspired by clarity-first ledgers—adapted for salary cycles, UPI/bank CSVs, and shared daily bills.
              </p>
            </div>
            <div className="persona-grid">
              <article className="persona-card">
                <div className="highlight-icon-box"><CalendarClock size={17} /></div>
                <div>
                  <h3>Salary Pay-Cycle Planners</h3>
                  <p className="info-text">Align monthly KPIs, category limits, and Smart Insights to your actual salary day (Day 1–28) instead of fixed calendar resets.</p>
                </div>
              </article>
              <article className="persona-card">
                <div className="highlight-icon-box"><Users size={17} /></div>
                <div>
                  <h3>Roommates &amp; Friend IOUs</h3>
                  <p className="info-text">Split dinner, travel, or utility bills across categories and mark friend IOUs settled directly against any wallet.</p>
                </div>
              </article>
              <article className="persona-card">
                <div className="highlight-icon-box"><FileSpreadsheet size={17} /></div>
                <div>
                  <h3>Indian &amp; Global CSV Importers</h3>
                  <p className="info-text">Map HDFC, ICICI, SBI, or international bank CSV exports locally with auto-detected columns and duplicate protection.</p>
                </div>
              </article>
              <article className="persona-card">
                <div className="highlight-icon-box"><ShieldCheck size={17} /></div>
                <div>
                  <h3>Spreadsheets &amp; Paid-App Switchers</h3>
                  <p className="info-text">Replace $99/yr cloud subscriptions and clunky formulas with instant offline charts, receipt vaults, and clean PDF printing.</p>
                </div>
              </article>
            </div>
          </section>

          <section id="security" className="card public-arch-section" aria-labelledby="arch-heading">
            <div className="public-section-head">
              <h2 id="arch-heading" className="public-section-title">
                Zero-Server Architecture Built for Instant Speed
              </h2>
              <p className="info-text">
                Every ledger runs locally inside your device so thousands of concurrent users experience zero server wait time and complete financial privacy.
              </p>
            </div>
            <div className="public-architecture-grid">
              <div className="arch-step-card">
                <div className="arch-step-top">
                  <span className="split-badge tabular-nums">01</span>
                  <HardDrive size={16} strokeWidth={1.9} />
                </div>
                <strong>On-Device Storage</strong>
                <p className="info-text">Transactions, budgets, and compressed receipts live inside your browser via localStorage &amp; IndexedDB.</p>
              </div>
              <div className="arch-step-card">
                <div className="arch-step-top">
                  <span className="split-badge tabular-nums">02</span>
                  <Lock size={16} strokeWidth={1.9} />
                </div>
                <strong>Client-Side Cryptography</strong>
                <p className="info-text">Salted SHA-256 PIN lock and AES-256-GCM encrypted backups execute locally via WebCrypto APIs.</p>
              </div>
              <div className="arch-step-card">
                <div className="arch-step-top">
                  <span className="split-badge tabular-nums">03</span>
                  <UploadCloud size={16} strokeWidth={1.9} />
                </div>
                <strong>Portable Zero Lock-In</strong>
                <p className="info-text">Download encrypted vaults, raw JSON snapshots, or CSV spreadsheets anytime—move devices in seconds.</p>
              </div>
            </div>
          </section>

          <section className="card public-calc-strip" aria-labelledby="calc-strip-title">
            <div className="public-calc-left">
              <h2 id="calc-strip-title" className="card-title">
                Interactive Wealth &amp; Loan Snapshot
              </h2>
              <p className="info-text">
                Test monthly SIP goals or EMI payments right here—open the full app for Debt Avalanche vs. Snowball and Bill Split tools.
              </p>
              <div className="analytics-subtabs" role="group" aria-label="Quick planner mode">
                <button
                  type="button"
                  className={`subtab-btn ${calcPreviewMode === 'sip' ? 'active' : ''}`}
                  onClick={() => setCalcPreviewMode('sip')}
                >
                  SIP Goal Planner
                </button>
                <button
                  type="button"
                  className={`subtab-btn ${calcPreviewMode === 'emi' ? 'active' : ''}`}
                  onClick={() => setCalcPreviewMode('emi')}
                >
                  Loan EMI (9.5%)
                </button>
              </div>
            </div>

            <div className="public-calc-right">
              <div className="form-row-2">
                <div className="form-group">
                  <div className="calc-result-row">
                    <label htmlFor="pub-target" className="form-label">
                      {calcPreviewMode === 'sip' ? 'Target Corpus' : 'Loan Principal'}
                    </label>
                    <span className="info-text tabular-nums" style={{ fontSize: '0.74rem' }}>
                      {formatCurrency(Math.max(1000, Number(sipGoal) || 0), 'INR')}
                    </span>
                  </div>
                  <input
                    id="pub-target"
                    type="number"
                    className="input tabular-nums"
                    value={sipGoal}
                    onChange={(e) => setSipGoal(e.target.value)}
                  />
                  <Slider.Root
                    className="radix-slider-root"
                    min={25000}
                    max={2500000}
                    step={25000}
                    value={[Math.min(2500000, Math.max(25000, Number(sipGoal) || 500000))]}
                    onValueChange={([v]) => setSipGoal(String(v))}
                  >
                    <Slider.Track className="radix-slider-track">
                      <Slider.Range className="radix-slider-range" />
                    </Slider.Track>
                    <Slider.Thumb
                      className="radix-slider-thumb"
                      aria-label={calcPreviewMode === 'sip' ? 'Target Corpus slider' : 'Loan Principal slider'}
                    />
                  </Slider.Root>
                </div>
                <div className="form-group">
                  <div className="calc-result-row">
                    <label htmlFor="pub-months" className="form-label">Horizon Months</label>
                    <span className="info-text tabular-nums" style={{ fontSize: '0.74rem' }}>
                      {Math.max(3, Math.min(360, Number(sipMonths) || 24))} mo
                    </span>
                  </div>
                  <input
                    id="pub-months"
                    type="number"
                    min={3}
                    max={360}
                    className="input tabular-nums"
                    value={sipMonths}
                    onChange={(e) => setSipMonths(e.target.value)}
                  />
                  <Slider.Root
                    className="radix-slider-root"
                    min={6}
                    max={120}
                    step={3}
                    value={[Math.min(120, Math.max(6, Number(sipMonths) || 24))]}
                    onValueChange={([v]) => setSipMonths(String(v))}
                  >
                    <Slider.Track className="radix-slider-track">
                      <Slider.Range className="radix-slider-range" />
                    </Slider.Track>
                    <Slider.Thumb className="radix-slider-thumb" aria-label="Horizon Months slider" />
                  </Slider.Root>
                </div>
              </div>
              <div className="calc-result-box tabular-nums" style={{ gap: 10 }}>
                <div className="calc-result-row">
                  <span className="info-text">{liveCalcSummary.primaryLabel}</span>
                  <strong style={{ fontSize: '1.15rem', color: 'var(--accent-text)' }}>
                    {formatCurrency(liveCalcSummary.primaryValue, 'INR')}/mo
                  </strong>
                </div>
                <div className="allocation-bar" aria-hidden="true">
                  <motion.span
                    className="allocation-seg-savings"
                    animate={{ width: `${liveCalcSummary.ratioPct}%` }}
                    transition={{ duration: 0.35, ease: HERO_EASE }}
                  />
                  <motion.span
                    className="allocation-seg-wants"
                    animate={{ width: `${100 - liveCalcSummary.ratioPct}%` }}
                    transition={{ duration: 0.35, ease: HERO_EASE }}
                  />
                </div>
                <div className="calc-result-row info-text" style={{ fontSize: '0.78rem' }}>
                  <span>{liveCalcSummary.firstStatLabel}: <strong>{formatCurrency(liveCalcSummary.firstStatVal, 'INR')}</strong></span>
                  <span>{liveCalcSummary.secondStatLabel}: <strong>{formatCurrency(liveCalcSummary.secondStatVal, 'INR')}</strong></span>
                </div>
              </div>
            </div>
          </section>

          <section id="compare" className="card" aria-labelledby="compare-heading">
            <div className="public-section-head">
              <h2 id="compare-heading" className="public-section-title">
                Why {PUBLIC_SITE_CONFIG.siteName} Beats Paid &amp; SMS Trackers
              </h2>
            </div>
            <div className="comparison-table-wrap">
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th className="compare-highlight-col">{PUBLIC_SITE_CONFIG.siteName}</th>
                    <th>Paid Apps (Monarch / Copilot)</th>
                    <th>SMS Trackers</th>
                    <th>Manual Spreadsheets</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Price</td>
                    <td className="compare-highlight-col"><strong>Free Forever ($0)</strong></td>
                    <td>$99–$109 / year</td>
                    <td>Free + paywalled reports</td>
                    <td>Free, high manual effort</td>
                  </tr>
                  <tr>
                    <td>Bank Passwords / SMS Access</td>
                    <td className="compare-highlight-col"><strong>Never Required</strong></td>
                    <td>Bank aggregator login</td>
                    <td>Reads SMS inbox</td>
                    <td>None</td>
                  </tr>
                  <tr>
                    <td>Encrypted Portable Backup</td>
                    <td className="compare-highlight-col"><Check size={14} /> AES-256 Vault + CSV</td>
                    <td>Vendor lock-in</td>
                    <td>Basic CSV only</td>
                    <td>Unencrypted local file</td>
                  </tr>
                  <tr>
                    <td>Pay-Cycle Start Day &amp; i18n</td>
                    <td className="compare-highlight-col"><strong>Day 1–28 · EN / HI / GU</strong></td>
                    <td>Calendar month · EN only</td>
                    <td>Limited</td>
                    <td>Custom formula setup</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="card" aria-labelledby="faq-heading">
            <div className="public-section-head">
              <h2 id="faq-heading" className="public-section-title">Frequently Asked Questions</h2>
            </div>
            <Accordion.Root type="single" collapsible defaultValue="faq-free" className="faq-list">
              <Accordion.Item value="faq-free" className="faq-item">
                <Accordion.Header style={{ margin: 0 }}>
                  <Accordion.Trigger className="faq-trigger">
                    <span>Is {PUBLIC_SITE_CONFIG.siteName} really free without hidden Pro paywalls?</span>
                    <ChevronDown size={16} className="faq-chevron" aria-hidden="true" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="faq-content">
                  <p className="info-text">
                    Yes. Budgets, Bank CSV imports, Split Expenses, Friend IOUs, Financial Calculators, 4 Fintech Themes, and AES-GCM encrypted backups are 100% free forever with zero paywalls and zero ads.
                  </p>
                </Accordion.Content>
              </Accordion.Item>

              <Accordion.Item value="faq-storage" className="faq-item">
                <Accordion.Header style={{ margin: 0 }}>
                  <Accordion.Trigger className="faq-trigger">
                    <span>Where is my financial data stored?</span>
                    <ChevronDown size={16} className="faq-chevron" aria-hidden="true" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="faq-content">
                  <p className="info-text">
                    100% locally inside your browser (<code>localStorage</code> and <code>IndexedDB</code> for receipt images). Nothing is uploaded to remote servers unless you manually download a backup file.
                  </p>
                </Accordion.Content>
              </Accordion.Item>

              <Accordion.Item value="faq-backup" className="faq-item">
                <Accordion.Header style={{ margin: 0 }}>
                  <Accordion.Trigger className="faq-trigger">
                    <span>Can I move my ledger to another phone or laptop?</span>
                    <ChevronDown size={16} className="faq-chevron" aria-hidden="true" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="faq-content">
                  <p className="info-text">
                    Yes. Visit Backup &amp; Reports to export an Excel-ready CSV, raw JSON snapshot, or password-protected AES-256 <code>.epbackup</code> file and restore it on any browser.
                  </p>
                </Accordion.Content>
              </Accordion.Item>

              <Accordion.Item value="faq-compliance" className="faq-item">
                <Accordion.Header style={{ margin: 0 }}>
                  <Accordion.Trigger className="faq-trigger">
                    <span>Is this compliant with India DPDP / RBI / SEBI and Global GDPR?</span>
                    <ChevronDown size={16} className="faq-chevron" aria-hidden="true" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="faq-content">
                  <p className="info-text">
                    Yes. {PUBLIC_SITE_CONFIG.siteName} operates strictly as offline personal bookkeeping &amp; calculator software (non-advisory), stores zero tracking cookies, and provides full one-click data export &amp; erasure.
                  </p>
                </Accordion.Content>
              </Accordion.Item>
            </Accordion.Root>
          </section>

          <section className="public-closing-band">
            <div>
              <h2>Start logging in under 10 seconds.</h2>
              <p className="info-text">
                No credit card, no email spam, no bank credentials—open your private ledger right now.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary public-hero-cta public-cta-btn" onClick={onLaunchApp}>
                <Calculator size={15} />
                <span>Open Free App</span>
                <ArrowRight size={15} className="cta-arrow-shift" />
              </button>
            </div>
          </section>
        </main>

        <footer className="public-footer">
          <div className="info-text" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} />
            <span>Local-first personal finance tool · No bank credentials stored · 100% free &amp; ad-free</span>
          </div>
          <div className="public-footer-links">
            <button type="button" className="consent-link-btn" onClick={onTryDemo}>
              Try Live Demo
            </button>
            <button type="button" className="consent-link-btn" onClick={onLaunchApp}>
              Open Free App
            </button>
            <button type="button" className="consent-link-btn" onClick={() => onOpenLegal('privacy')}>
              Privacy Policy
            </button>
            <button type="button" className="consent-link-btn" onClick={() => onOpenLegal('terms')}>
              Terms &amp; Disclaimer
            </button>
            <button type="button" className="consent-link-btn" onClick={() => onOpenLegal('about')}>
              About &amp; Contact
            </button>
          </div>
        </footer>
      </div>
    </Tooltip.Provider>
  );
};

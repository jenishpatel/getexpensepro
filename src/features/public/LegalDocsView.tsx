import React, { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion, useScroll, useSpring } from 'motion/react';
import { ArrowLeft, CheckCircle2, ExternalLink, Mail, Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo.tsx';
import { PUBLIC_SITE_CONFIG } from '../../config/site.ts';
import type { LegalTab } from '../../App.tsx';

interface LegalDocsViewProps {
  initialTab?: LegalTab;
  onBack: () => void;
  onLaunchApp: () => void;
  onTryDemo?: () => void;
}

const LEGAL_TAB_ITEMS: Array<{ id: LegalTab; label: string }> = [
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Financial Disclaimer' },
  { id: 'about', label: 'About & Contact' }
];

export const LegalDocsView: React.FC<LegalDocsViewProps> = ({
  initialTab = 'privacy',
  onBack,
  onLaunchApp,
  onTryDemo
}) => {
  const { scrollYProgress } = useScroll();
  const scrollBarScale = useSpring(scrollYProgress, { stiffness: 300, damping: 32, restDelta: 0.001 });
  const [tab, setTab] = useState<LegalTab>(initialTab);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div className="public-shell">
      <header className="public-topbar-wrap">
        <div className="public-topbar">
          <button type="button" className="public-brand-btn" onClick={onBack}>
            <span className="brand-mark" aria-hidden="true">
              <BrandLogo size={18} />
            </span>
            <strong>{PUBLIC_SITE_CONFIG.siteName}</strong>
          </button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={onBack}>
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
            {onTryDemo && (
              <button type="button" className="btn btn-sm" onClick={onTryDemo}>
                <Sparkles size={14} />
                <span>Try Demo</span>
              </button>
            )}
            <button type="button" className="btn btn-sm btn-primary public-cta-btn" onClick={onLaunchApp}>
              Open Free App
            </button>
          </div>
        </div>
        <motion.div className="scroll-progress-line" style={{ scaleX: scrollBarScale }} aria-hidden="true" />
      </header>

      <main className="legal-container">
        <Tabs.Root
          value={tab}
          onValueChange={(v) => setTab(v as LegalTab)}
          activationMode="automatic"
        >
          <Tabs.List className="radix-tabs-list" aria-label="Legal and compliance documents">
            {LEGAL_TAB_ITEMS.map(({ id, label }) => {
              const active = tab === id;
              return (
                <Tabs.Trigger
                  key={id}
                  value={id}
                  className={`radix-tab-trigger ${active ? 'active' : ''}`}
                >
                  {active && (
                    <motion.span
                      layoutId="legal-active-pill"
                      className="radix-tab-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  )}
                  <span>{label}</span>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>

          <Tabs.Content value="privacy" className="card legal-article" style={{ marginTop: 14 }}>
            <div className="legal-header-row">
              <ShieldCheck size={22} strokeWidth={1.9} />
              <div>
                <h1 className="legal-doc-title">Privacy Policy</h1>
                <p className="info-text">
                  Effective Date: {PUBLIC_SITE_CONFIG.effectiveDate} · Applies Globally &amp; India (DPDP Act, 2023 / GDPR)
                </p>
              </div>
            </div>

            <div className="legal-summary-grid" aria-label="Privacy policy summary">
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> 100% browser storage</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Zero ads &amp; zero tracking cookies</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Zero bank login or SMS reading</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Full export &amp; instant erase</div>
            </div>

            <h2>1. Local-First Financial Data (Zero Server Storage)</h2>
            <p>
              <strong>{PUBLIC_SITE_CONFIG.siteName}</strong> stores your transactions, budgets, accounts, savings goals, auto-rules, and PIN hashes
              exclusively on your own device using browser <code>localStorage</code> and <code>IndexedDB</code> (for optional compressed receipt photos).
              We do not require account registration, do not ask for bank credentials, do not scrape SMS inboxes, and never upload or sell your financial ledger.
            </p>

            <h2>2. Zero Advertising Trackers &amp; Cookies</h2>
            <p>
              {PUBLIC_SITE_CONFIG.siteName} operates 100% ad-free with no third-party ad networks, no cross-site tracking cookies, and no behavioral profiling.
              All interface state (language, currency, dark mode, and optional local PIN lock) remains strictly in browser storage on your device.
            </p>

            <h2>3. Your Rights (India DPDP Act 2023, EU/UK GDPR &amp; CCPA)</h2>
            <p>
              Because your financial data never leaves your browser, you hold full direct control: export portable snapshots anytime via{' '}
              <strong>Backup &amp; Reports</strong> (JSON, CSV, or AES-256 encrypted <code>.epbackup</code>) and erase all stored data immediately via{' '}
              <strong>Settings &rarr; Reset All Data</strong> or clearing browser site storage.
            </p>
          </Tabs.Content>

          <Tabs.Content value="terms" className="card legal-article" style={{ marginTop: 14 }}>
            <div className="legal-header-row">
              <Scale size={22} strokeWidth={1.9} />
              <div>
                <h1 className="legal-doc-title">Terms of Use &amp; Financial Disclaimer</h1>
                <p className="info-text">Effective Date: {PUBLIC_SITE_CONFIG.effectiveDate}</p>
              </div>
            </div>

            <div className="legal-summary-grid">
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Non-advisory bookkeeping tool</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Not SEBI or RBI regulated entity</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Keep periodic local backups</div>
            </div>

            <h2>1. Educational &amp; Self-Bookkeeping Tool Only (SEBI / RBI Notice)</h2>
            <p>
              {PUBLIC_SITE_CONFIG.siteName} is personal bookkeeping and financial calculation software provided strictly for informational and budgeting convenience.
              It is <strong>not</strong> a SEBI-registered investment advisor, RBI-regulated Account Aggregator, bank, NBFC, credit bureau, or certified tax/CA advisor.
              SIP return projections, Loan EMI estimates, Debt Avalanche/Snowball payoffs, Cash Runway, and 50/30/20 metrics are mathematical illustrations based solely on your inputs.
            </p>

            <h2>2. User Responsibility &amp; Local Backups</h2>
            <p>
              Because {PUBLIC_SITE_CONFIG.siteName} runs offline-first in browser storage, clearing browser site data or losing a device removes unbacked local records.
              Always download regular backups (<code>.json</code> or encrypted <code>.epbackup</code>) before switching browsers or wiping device storage.
              If you enable a 4-digit PIN lock or export an encrypted <code>.epbackup</code> vault, forgotten passphrases cannot be recovered by us.
            </p>

            <h2>3. Acceptable Use</h2>
            <p>
              Provided free of charge &ldquo;as is&rdquo; under the MIT License without warranty of uninterrupted availability or financial suitability.
            </p>
          </Tabs.Content>

          <Tabs.Content value="about" className="card legal-article" style={{ marginTop: 14 }}>
            <div className="legal-header-row">
              <Mail size={22} strokeWidth={1.9} />
              <div>
                <h1 className="legal-doc-title">About &amp; Contact / Grievance Redressal</h1>
                <p className="info-text">Effective Date: {PUBLIC_SITE_CONFIG.effectiveDate}</p>
              </div>
            </div>

            <div className="legal-summary-grid">
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> Zero-Server Local Architecture</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> 100% Free &amp; Ad-Free</div>
              <div className="legal-summary-pill"><CheckCircle2 size={14} /> EN / HI / GU + Multi-Currency</div>
            </div>

            <h2>About {PUBLIC_SITE_CONFIG.siteName}</h2>
            <p>
              {PUBLIC_SITE_CONFIG.siteName} is built as a fast, calm, local-first alternative to expensive monthly subscription trackers and invasive SMS-reading finance apps.
              Designed for India &amp; Global users with multi-currency (<code>INR</code>, <code>USD</code>, <code>EUR</code>, <code>GBP</code>) and English, Hindi &amp; Gujarati language support.
            </p>

            <h2>Contact &amp; Privacy Inquiries</h2>
            <p>
              For bug reports, accessibility feedback, GDPR/CCPA requests, or India DPDP inquiries,{' '}
              {PUBLIC_SITE_CONFIG.contactEmail ? (
                <>
                  email{' '}
                  <a href={`mailto:${PUBLIC_SITE_CONFIG.contactEmail}`}>
                    {PUBLIC_SITE_CONFIG.contactEmail}
                  </a>{' '}
                  or{' '}
                </>
              ) : null}
              open a thread on{' '}
              <a href={PUBLIC_SITE_CONFIG.issuesUrl} target="_blank" rel="noopener noreferrer">
                GitHub Issues
              </a>
              . You can also launch the app immediately with no account required.
            </p>
            <div>
              <button type="button" className="btn btn-primary" onClick={onLaunchApp}>
                <span>Launch Free {PUBLIC_SITE_CONFIG.siteName} App</span>
                <ExternalLink size={14} />
              </button>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </main>
    </div>
  );
};

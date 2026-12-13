// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App, resolveInitialSurfaceMode } from '../src/App.tsx';
import { LegalDocsView } from '../src/features/public/LegalDocsView.tsx';
import { PublicLandingView } from '../src/features/public/PublicLandingView.tsx';
import { DashboardView } from '../src/features/dashboard/DashboardView.tsx';
import { FinanceStoreProvider } from '../src/hooks/useFinanceStore.tsx';

beforeEach(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function pressTab(tabEl: HTMLElement) {
  fireEvent.mouseDown(tabEl, { button: 0 });
  fireEvent.click(tabEl);
}

test('resolveInitialSurfaceMode routes first-time, returning, app=1, and legal query URLs accurately', () => {
  expect(resolveInitialSurfaceMode('', 0, false)).toEqual({ mode: 'landing' });
  expect(resolveInitialSurfaceMode('', 5, false)).toEqual({ mode: 'app' });
  expect(resolveInitialSurfaceMode('', 0, true)).toEqual({ mode: 'app' });
  expect(resolveInitialSurfaceMode('?app=1', 0, false)).toEqual({ mode: 'app' });
  expect(resolveInitialSurfaceMode('?page=privacy', 12, true)).toEqual({ mode: 'legal', legalTab: 'privacy' });
  expect(resolveInitialSurfaceMode('?page=terms', 0, false)).toEqual({ mode: 'legal', legalTab: 'terms' });
  expect(resolveInitialSurfaceMode('?page=about', 0, false)).toEqual({ mode: 'legal', legalTab: 'about' });
});

test('PublicLandingView renders ad-free value prop, live theme preview, showcase tabs, FAQ accordion, and architecture', async () => {
  const onLaunch = vi.fn();
  const onDemo = vi.fn();
  const onLegal = vi.fn();
  render(
    <PublicLandingView onLaunchApp={onLaunch} onTryDemo={onDemo} onOpenLegal={onLegal} />
  );

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Free Forever/i);
  expect(screen.getByText(/-₹220\.00/i)).toBeInTheDocument();
  expect(screen.getByText(/Built for every personal money workflow/i)).toBeInTheDocument();
  expect(screen.getByText(/Zero-Server Architecture Built for Instant Speed/i)).toBeInTheDocument();
  expect(screen.getByRole('slider', { name: /Target Corpus slider/i })).toBeInTheDocument();
  expect(document.querySelector('script[src*="adsbygoogle"]')).toBeNull();

  pressTab(screen.getByRole('tab', { name: /Rollover & 50\/30\/20/i }));
  expect(await screen.findByText(/Custom salary pay-cycles/i)).toBeInTheDocument();

  pressTab(screen.getByRole('tab', { name: /Debt Payoff Engine/i }));
  expect(await screen.findByText(/Compare Debt Avalanche vs\. Snowball/i)).toBeInTheDocument();

  fireEvent.click(screen.getAllByRole('button', { name: /^Copilot$/i })[0]);
  expect(document.body.dataset.surface).toBe('copilot');
  expect(document.body.classList.contains('dark-mode')).toBe(true);
  fireEvent.click(screen.getAllByRole('button', { name: /^Paper$/i })[0]);
  expect(document.body.dataset.surface).toBe('paper');
  expect(document.body.classList.contains('dark-mode')).toBe(false);

  fireEvent.click(screen.getByRole('button', { name: /Where is my financial data stored\?/i }));
  expect(screen.getByText(/Nothing is uploaded to remote servers/i)).toBeInTheDocument();

  fireEvent.click(screen.getAllByRole('button', { name: /Open Free App/i })[0]);
  expect(onLaunch).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getAllByRole('button', { name: /Privacy Policy/i })[0]);
  expect(onLegal).toHaveBeenCalledWith('privacy');
});

test('LegalDocsView covers ad-free Privacy, India/Global terms, and About via Radix Tabs', () => {
  render(
    <LegalDocsView initialTab="privacy" onBack={() => {}} onLaunchApp={() => {}} onTryDemo={() => {}} />
  );

  expect(screen.getAllByText(/DPDP/i).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/GDPR/i).length).toBeGreaterThan(0);
  expect(screen.getByText(/100% ad-free/i)).toBeInTheDocument();

  pressTab(screen.getByRole('tab', { name: /Terms & Financial Disclaimer/i }));
  expect(screen.getAllByText(/SEBI/i).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/RBI/i).length).toBeGreaterThan(0);

  pressTab(screen.getByRole('tab', { name: /About & Contact/i }));
  expect(screen.getByRole('heading', { name: /About & Contact/i })).toBeInTheDocument();
  expect(screen.queryByText(/support@getexpensepro\.com/i)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /GitHub Issues/i })).toHaveAttribute(
    'href',
    'https://github.com/jenishpatel/getexpensepro/issues'
  );
});

test('Demo mode lets user return to landing page or clear demo to start real ledger', async () => {
  render(
    <FinanceStoreProvider>
      <App />
    </FinanceStoreProvider>
  );

  fireEvent.click(await screen.findByRole('button', { name: /Try Interactive Demo/i }));
  expect(await screen.findByText(/Exploring sample data locally/i)).toBeInTheDocument();
  expect(localStorage.getItem('expensepro_demo_mode')).toBe('1');

  const backButtons = screen.getAllByRole('button', { name: /Back to Landing Page/i });
  expect(backButtons.length).toBeGreaterThanOrEqual(2);
  fireEvent.click(backButtons[1]);
  expect(await screen.findByRole('heading', { level: 1, name: /Free Forever/i })).toBeInTheDocument();

  fireEvent.click(screen.getAllByRole('button', { name: /Open Free App/i })[0]);
  fireEvent.click(await screen.findByRole('button', { name: /Start Real App \(Clear Demo\)/i }));

  expect(screen.queryByText(/Exploring sample data locally/i)).not.toBeInTheDocument();
  expect(localStorage.getItem('expensepro_demo_mode')).toBeNull();
  expect(JSON.parse(localStorage.getItem('transactions') || '[]')).toEqual([]);
});

test('DashboardView displays Backup Safety Nudge after 15+ real transactions and allows snoozing', () => {
  const seedTxs = Array.from({ length: 16 }, (_, idx) => ({
    id: idx + 1,
    text: `Expense ${idx + 1}`,
    amount: -100,
    type: 'expense',
    date: '2026-12-10',
    category: 'Food',
    accountId: 'acc-cash'
  }));
  localStorage.setItem('transactions', JSON.stringify(seedTxs));

  render(
    <FinanceStoreProvider>
      <DashboardView onNavigate={() => {}} onOpenNewTransaction={() => {}} onOpenCalculators={() => {}} />
    </FinanceStoreProvider>
  );

  expect(screen.getByText(/Protect your local ledger/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Later$/i }));
  expect(screen.queryByText(/Protect your local ledger/i)).not.toBeInTheDocument();
});

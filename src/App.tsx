import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Plus, Rocket, Sparkles } from 'lucide-react';
import { Sidebar, type AppView } from './components/layout/Sidebar.tsx';
import { TopNavbar } from './components/layout/TopNavbar.tsx';
import { MobileDock } from './components/layout/MobileDock.tsx';
import type { PaletteCommand } from './components/ui/CommandPalette.tsx';
import { PinLockScreen } from './components/ui/PinLockScreen.tsx';
import { DashboardView } from './features/dashboard/DashboardView.tsx';
import { TransactionDrawer, type DrawerDraftPreset } from './features/ledger/TransactionDrawer.tsx';
import { useFinanceStore } from './hooks/useFinanceStore.tsx';
import { useI18n } from './hooks/useI18n.tsx';
import type { RecurringRule, Transaction } from './types/finance.ts';

export type LegalTab = 'privacy' | 'terms' | 'about';
export type SurfaceMode = 'landing' | 'app' | 'legal';

const LEGAL_TABS: LegalTab[] = ['privacy', 'terms', 'about'];

export function resolveInitialSurfaceMode(
  search: string,
  txCount: number,
  sessionDismissed: boolean
): { mode: SurfaceMode; legalTab?: LegalTab } {
  const params = new URLSearchParams(search);
  const page = params.get('page') as LegalTab | null;
  if (page && LEGAL_TABS.includes(page)) {
    return { mode: 'legal', legalTab: page };
  }
  if (params.get('app') === '1' || txCount > 0 || sessionDismissed) {
    return { mode: 'app' };
  }
  return { mode: 'landing' };
}

const PublicLandingView = lazy(() =>
  import('./features/public/PublicLandingView.tsx').then((m) => ({ default: m.PublicLandingView }))
);
const LegalDocsView = lazy(() =>
  import('./features/public/LegalDocsView.tsx').then((m) => ({ default: m.LegalDocsView }))
);

const LedgerView = lazy(() => import('./features/ledger/LedgerView.tsx').then((m) => ({ default: m.LedgerView })));
const BudgetsView = lazy(() => import('./features/budgets/BudgetsView.tsx').then((m) => ({ default: m.BudgetsView })));
const AccountsGoalsView = lazy(() => import('./features/accounts-goals/AccountsGoalsView.tsx').then((m) => ({ default: m.AccountsGoalsView })));
const AnalyticsView = lazy(() => import('./features/analytics/AnalyticsView.tsx').then((m) => ({ default: m.AnalyticsView })));
const BackupView = lazy(() => import('./features/backup/BackupView.tsx').then((m) => ({ default: m.BackupView })));
const SettingsView = lazy(() => import('./features/settings/SettingsView.tsx').then((m) => ({ default: m.SettingsView })));
const CommandPalette = lazy(() => import('./components/ui/CommandPalette.tsx').then((m) => ({ default: m.CommandPalette })));
const ShortcutsModal = lazy(() => import('./components/ui/ShortcutsModal.tsx').then((m) => ({ default: m.ShortcutsModal })));
const CalculatorsModal = lazy(() => import('./components/ui/CalculatorsModal.tsx').then((m) => ({ default: m.CalculatorsModal })));

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export const App: React.FC = () => {
  const {
    state,
    isLocked,
    isDemoMode,
    updateSettings,
    cycleLanguage,
    lockNow,
    loadDemoData,
    exitDemoAndStartFresh,
    exportJsonBackup,
    exportAllCsv
  } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const initialSurface = useMemo(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem('expensepro_entered_app') === '1';
    } catch {
      dismissed = false;
    }
    return resolveInitialSurfaceMode(
      typeof window !== 'undefined' ? window.location.search : '',
      state.transactions.length,
      dismissed
    );
  }, []);

  const [surfaceMode, setSurfaceMode] = useState<SurfaceMode>(initialSurface.mode);
  const [legalTab, setLegalTab] = useState<LegalTab>(initialSurface.legalTab || 'privacy');
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState('');
  const [ledgerTagFilter, setLedgerTagFilter] = useState('');
  const [ledgerDateFilter, setLedgerDateFilter] = useState('');
  const [ledgerSearchSeed, setLedgerSearchSeed] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
  const [draftPreset, setDraftPreset] = useState<DrawerDraftPreset | null>(null);

  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [calculatorsOpen, setCalculatorsOpen] = useState(false);

  const ledgerSearchRef = useRef<HTMLInputElement | null>(null);

  const openFreeApp = () => {
    try {
      sessionStorage.setItem('expensepro_entered_app', '1');
    } catch {
      // Ignore storage restriction
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('page');
      url.searchParams.set('app', '1');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
    setSurfaceMode('app');
  };

  const openPublicHome = () => {
    try {
      sessionStorage.removeItem('expensepro_entered_app');
    } catch {
      // Ignore storage restriction
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('page');
      url.searchParams.delete('app');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
    setSurfaceMode('landing');
  };

  const openLegalPage = (tab: LegalTab) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('app');
      url.searchParams.set('page', tab);
      window.history.replaceState({}, '', url.pathname + url.search);
    }
    setLegalTab(tab);
    setSurfaceMode('legal');
  };

  const openNewTransaction = () => {
    setEditingTx(null);
    setEditingRule(null);
    setDraftPreset(null);
    setDrawerOpen(true);
  };

  const openPresetTransaction = (preset: DrawerDraftPreset) => {
    setEditingTx(null);
    setEditingRule(null);
    setDraftPreset(preset);
    setDrawerOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setEditingRule(null);
    setDraftPreset(null);
    setDrawerOpen(true);
  };

  const openEditRule = (rule: RecurringRule) => {
    setEditingTx(null);
    setEditingRule(rule);
    setDraftPreset(null);
    setDrawerOpen(true);
  };

  const navigateToLedgerWithCategory = (category: string) => {
    setLedgerTagFilter('');
    setLedgerDateFilter('');
    setLedgerSearchSeed('');
    setLedgerCategoryFilter(category);
    setActiveView('ledger');
  };

  const navigateToLedgerWithTag = (tag: string) => {
    setLedgerCategoryFilter('');
    setLedgerDateFilter('');
    setLedgerSearchSeed('');
    setLedgerTagFilter(tag);
    setActiveView('ledger');
  };

  const navigateToLedgerWithDate = (dateStr: string) => {
    setLedgerCategoryFilter('');
    setLedgerTagFilter('');
    setLedgerSearchSeed('');
    setLedgerDateFilter(dateStr);
    setActiveView('ledger');
  };

  const navigateToLedgerWithSearch = (query: string) => {
    setLedgerCategoryFilter('');
    setLedgerTagFilter('');
    setLedgerDateFilter('');
    setLedgerSearchSeed(query);
    setActiveView('ledger');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLocked || surfaceMode !== 'app') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isEditableElement(e.target) || drawerOpen || commandOpen) return;

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        setActiveView('ledger');
        window.setTimeout(() => ledgerSearchRef.current?.focus(), 40);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openNewTransaction();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, surfaceMode, drawerOpen, commandOpen]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const list: PaletteCommand[] = [
      { id: 'cmd-new-tx', label: t('cmdNewTx', 'New Transaction'), hint: 'N', run: openNewTransaction },
      { id: 'cmd-overview', label: t('cmdDashboard', 'Go to Dashboard Overview'), hint: t('viewWord', 'View'), run: () => setActiveView('overview') },
      { id: 'cmd-ledger', label: t('cmdLedger', 'Go to Transaction Ledger'), hint: t('viewWord', 'View'), run: () => setActiveView('ledger') },
      { id: 'cmd-budgets', label: t('cmdBudgets', 'Go to Monthly Budgets'), hint: t('viewWord', 'View'), run: () => setActiveView('budgets') },
      { id: 'cmd-accounts', label: t('cmdAccounts', 'Go to Accounts & Goals'), hint: t('viewWord', 'View'), run: () => setActiveView('accounts') },
      { id: 'cmd-analytics', label: t('cmdAnalytics', 'Go to Analytics & Trends'), hint: t('viewWord', 'View'), run: () => setActiveView('analytics') },
      { id: 'cmd-backup', label: t('cmdBackup', 'Go to Backup & Reports'), hint: t('viewWord', 'View'), run: () => setActiveView('backup') },
      { id: 'cmd-settings', label: t('cmdSettings', 'Go to Settings'), hint: t('viewWord', 'View'), run: () => setActiveView('settings') },
      {
        id: 'cmd-dark',
        label: state.settings.darkMode ? t('cmdLightMode', 'Switch to Light Mode') : t('cmdDarkMode', 'Switch to Dark Mode'),
        hint: t('themeWord', 'Theme'),
        run: () => updateSettings({ darkMode: !state.settings.darkMode })
      },
      {
        id: 'cmd-privacy',
        label: state.settings.privacyMode ? t('cmdShowAmounts', 'Show Monetary Amounts') : t('cmdHideAmounts', 'Hide Amounts (Privacy Mode)'),
        hint: t('privacyWord', 'Privacy'),
        run: () => updateSettings({ privacyMode: !state.settings.privacyMode })
      },
      { id: 'cmd-lang', label: t('switchLanguage', 'Switch Language'), hint: state.settings.lang.toUpperCase(), run: cycleLanguage },
      { id: 'cmd-csv', label: t('exportAllCsv', 'Export All CSV'), hint: 'CSV', run: exportAllCsv },
      { id: 'cmd-json', label: t('exportJsonBackup', 'Download JSON Backup'), hint: 'JSON', run: exportJsonBackup },
      { id: 'cmd-calc', label: t('calculatorsTitle', 'Calculators & Planners'), hint: 'Tool', run: () => setCalculatorsOpen(true) },
      { id: 'cmd-print', label: t('printReport', 'Print / Save PDF'), hint: 'PDF', run: () => window.print() },
      { id: 'cmd-shortcuts', label: t('shortcutsTitle', 'Keyboard Shortcuts'), hint: '?', run: () => setShortcutsOpen(true) }
    ];

    if (state.settings.pinHash) {
      list.push({ id: 'cmd-lock', label: t('lockNowBtn', 'Lock App Now'), hint: 'PIN', run: lockNow });
    }
    return list;
  }, [state.settings, t, updateSettings, cycleLanguage, exportAllCsv, exportJsonBackup, lockNow]);

  if (surfaceMode === 'landing') {
    return (
      <>
        <Suspense
          fallback={
            <div className="view-container">
              <div className="card info-text">Loading ExpensePro...</div>
            </div>
          }
        >
          <PublicLandingView
            onLaunchApp={openFreeApp}
            onTryDemo={() => {
              if (state.transactions.length === 0) loadDemoData();
              openFreeApp();
            }}
            onOpenLegal={openLegalPage}
          />
        </Suspense>
      </>
    );
  }

  if (surfaceMode === 'legal') {
    return (
      <>
        <Suspense
          fallback={
            <div className="view-container">
              <div className="card info-text">Loading legal documents...</div>
            </div>
          }
        >
          <LegalDocsView
            initialTab={legalTab}
            onBack={() => (state.transactions.length > 0 ? openFreeApp() : openPublicHome())}
            onLaunchApp={openFreeApp}
            onTryDemo={() => {
              if (state.transactions.length === 0) loadDemoData();
              openFreeApp();
            }}
          />
        </Suspense>
      </>
    );
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        {t('skipToContent', 'Skip to main content')}
      </a>
      <div className="app-shell">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenCalculators={() => setCalculatorsOpen(true)}
          onOpenLanding={openPublicHome}
          onOpenLegal={() => openLegalPage('privacy')}
        />

        <div className="main-content">
          <TopNavbar
            activeView={activeView}
            onSelectView={setActiveView}
            onOpenLanding={openPublicHome}
            onOpenCommandPalette={() => setCommandOpen(true)}
            onOpenNewTransaction={openNewTransaction}
          />

          {isDemoMode && (
            <div className="demo-mode-banner no-print" role="region" aria-label="Demo mode controls">
              <div className="demo-banner-copy">
                <Sparkles size={15} strokeWidth={2} />
                <span>
                  <strong>Demo Mode</strong> — Exploring sample data locally. Nothing leaves your browser.
                </span>
              </div>
              <div className="demo-banner-actions">
                <button type="button" className="btn btn-sm" onClick={openPublicHome}>
                  <ArrowLeft size={14} strokeWidth={1.9} />
                  <span>Back to Landing Page</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    exitDemoAndStartFresh();
                    setActiveView('overview');
                  }}
                >
                  <Rocket size={14} strokeWidth={1.9} />
                  <span>Start Real App (Clear Demo)</span>
                </button>
              </div>
            </div>
          )}

          <main id="main-content">
            <Suspense
              fallback={
                <div className="view-container">
                  <div className="card info-text">Loading view...</div>
                </div>
              }
            >
              {activeView === 'overview' && (
                <DashboardView
                  onNavigate={(view, catFilter) => {
                    if (catFilter) {
                      navigateToLedgerWithCategory(catFilter);
                    } else {
                      setActiveView(view);
                    }
                  }}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenCalculators={() => setCalculatorsOpen(true)}
                />
              )}

              {activeView === 'ledger' && (
                <LedgerView
                  searchInputRef={ledgerSearchRef}
                  initialCategoryFilter={ledgerCategoryFilter}
                  initialTagFilter={ledgerTagFilter}
                  initialDateFilter={ledgerDateFilter}
                  initialSearchSeed={ledgerSearchSeed}
                  onClearExternalFilters={() => {
                    setLedgerCategoryFilter('');
                    setLedgerTagFilter('');
                    setLedgerDateFilter('');
                    setLedgerSearchSeed('');
                  }}
                  onEditTransaction={openEditTransaction}
                  onNewWithPreset={openPresetTransaction}
                  onOpenNew={openNewTransaction}
                />
              )}

              {activeView === 'budgets' && <BudgetsView />}

              {activeView === 'accounts' && (
                <AccountsGoalsView onOpenPlanner={() => setCalculatorsOpen(true)} />
              )}

              {activeView === 'analytics' && (
                <AnalyticsView
                  onFilterLedgerByCategory={navigateToLedgerWithCategory}
                  onFilterLedgerByTag={navigateToLedgerWithTag}
                  onFilterLedgerByDate={navigateToLedgerWithDate}
                  onFilterLedgerBySearch={navigateToLedgerWithSearch}
                />
              )}

              {activeView === 'backup' && <BackupView />}

              {activeView === 'settings' && (
                <SettingsView
                  onEditRule={openEditRule}
                  onOpenBackup={() => setActiveView('backup')}
                  onOpenCalculators={() => setCalculatorsOpen(true)}
                  onOpenLegal={() => openLegalPage('privacy')}
                />
              )}
            </Suspense>
          </main>
        </div>

        <MobileDock activeView={activeView} onSelectView={setActiveView} />
        <button
          type="button"
          className="mobile-fab no-print"
          aria-label={t('addTransaction', 'Add Transaction')}
          onClick={openNewTransaction}
        >
          <Plus size={22} strokeWidth={2.4} />
        </button>
      </div>

      <TransactionDrawer
        open={drawerOpen}
        onOpenChange={(v) => {
          setDrawerOpen(v);
          if (!v) {
            setEditingTx(null);
            setEditingRule(null);
            setDraftPreset(null);
          }
        }}
        editingTx={editingTx}
        editingRule={editingRule}
        draftPreset={draftPreset}
      />

      <Suspense fallback={null}>
        {commandOpen && <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} commands={commands} />}
        {shortcutsOpen && <ShortcutsModal open={shortcutsOpen} onOpenChange={setShortcutsOpen} />}
        {calculatorsOpen && <CalculatorsModal open={calculatorsOpen} onOpenChange={setCalculatorsOpen} />}
      </Suspense>

      {isLocked && <PinLockScreen />}
    </>
  );
};

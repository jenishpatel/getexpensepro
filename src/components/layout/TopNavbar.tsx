import React from 'react';
import { Eye, EyeOff, Globe, Home, Lock, Moon, Plus, Search, Settings, Sun } from 'lucide-react';
import { LANG_LABELS, useI18n } from '../../hooks/useI18n.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { UiTooltip } from '../ui/UiTooltip.tsx';
import type { AppView } from './Sidebar.tsx';

interface TopNavbarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenLanding?: () => void;
  onOpenCommandPalette: () => void;
  onOpenNewTransaction: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  activeView,
  onSelectView,
  onOpenLanding,
  onOpenCommandPalette,
  onOpenNewTransaction
}) => {
  const { state, updateSettings, cycleLanguage, lockNow } = useFinanceStore();
  const { t, lang } = useI18n(state.settings.lang);

  const viewTitles: Record<AppView, string> = {
    overview: t('dashboard', 'Dashboard'),
    ledger: t('transactions', 'Transactions'),
    budgets: t('budgets', 'Budgets'),
    accounts: t('accountsGoals', 'Accounts & Goals'),
    analytics: t('analytics', 'Analytics'),
    backup: t('exportImport', 'Backup & Reports'),
    settings: t('settings', 'Settings')
  };

  return (
    <header className="top-navbar no-print">
      <div className="top-nav-left">
        {onOpenLanding && (
          <UiTooltip content={t('backToLandingBtn', 'Back to Landing Page')}>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('backToLandingBtn', 'Back to Landing Page')}
              onClick={onOpenLanding}
            >
              <Home size={16} strokeWidth={1.8} />
            </button>
          </UiTooltip>
        )}
        <h1 className="top-view-title">{viewTitles[activeView]}</h1>
      </div>

      <div className="top-bar-actions">
        <button
          type="button"
          className="cmd-trigger-btn"
          onClick={onOpenCommandPalette}
          aria-label={t('commandPlaceholder', 'Command palette')}
        >
          <Search size={14} strokeWidth={1.9} />
          <span className="cmd-trigger-label">{t('quickJumpLabel', 'Jump')}</span>
          <span className="cmd-kbd">Ctrl K</span>
        </button>

        <UiTooltip content={t('togglePrivacy', 'Toggle Privacy Mode')}>
          <button
            type="button"
            className={`icon-btn ${state.settings.privacyMode ? 'active' : ''}`}
            aria-label={t('togglePrivacy', 'Toggle Privacy Mode')}
            aria-pressed={state.settings.privacyMode}
            onClick={() => updateSettings({ privacyMode: !state.settings.privacyMode })}
          >
            {state.settings.privacyMode ? <EyeOff size={16} strokeWidth={1.8} /> : <Eye size={16} strokeWidth={1.8} />}
          </button>
        </UiTooltip>

        <UiTooltip content={t('toggleDarkMode', 'Toggle Dark Mode')}>
          <button
            type="button"
            className={`icon-btn ${state.settings.darkMode ? 'active' : ''}`}
            aria-label={t('toggleDarkMode', 'Toggle Dark Mode')}
            aria-pressed={state.settings.darkMode}
            onClick={() => updateSettings({ darkMode: !state.settings.darkMode })}
          >
            {state.settings.darkMode ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
          </button>
        </UiTooltip>

        <UiTooltip content={t('switchLanguage', 'Switch Language')}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={cycleLanguage}
            aria-label={t('switchLanguage', 'Switch Language')}
          >
            <Globe size={14} strokeWidth={1.8} />
            <span>{LANG_LABELS[lang]}</span>
          </button>
        </UiTooltip>

        {state.settings.pinHash && (
          <UiTooltip content={t('lockNowBtn', 'Lock App Now')}>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('lockNowBtn', 'Lock App Now')}
              onClick={lockNow}
            >
              <Lock size={15} strokeWidth={1.8} />
            </button>
          </UiTooltip>
        )}

        <UiTooltip content={t('settings', 'Settings')}>
          <button
            type="button"
            className="icon-btn mobile-only-settings"
            aria-label={t('settings', 'Settings')}
            onClick={() => onSelectView('settings')}
          >
            <Settings size={16} strokeWidth={1.8} />
          </button>
        </UiTooltip>

        <button type="button" className="btn btn-primary btn-sm nav-desktop-cta" onClick={onOpenNewTransaction}>
          <Plus size={15} strokeWidth={2.2} />
          <span>{t('addTransaction', 'Add Transaction')}</span>
        </button>
      </div>
    </header>
  );
};

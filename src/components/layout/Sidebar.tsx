import React from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CreditCard,
  Database,
  Home,
  LayoutDashboard,
  Lock,
  PieChart,
  Settings,
  ShieldCheck
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';

export type AppView = 'overview' | 'ledger' | 'budgets' | 'accounts' | 'analytics' | 'backup' | 'settings';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenShortcuts: () => void;
  onOpenCalculators: () => void;
  onOpenLanding?: () => void;
  onOpenLegal?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  onOpenShortcuts,
  onOpenCalculators,
  onOpenLanding,
  onOpenLegal
}) => {
  const { state, lockNow } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const navItems: Array<{ id: AppView; label: string; Icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t('dashboard', 'Dashboard'), Icon: LayoutDashboard },
    { id: 'ledger', label: t('transactions', 'Transactions'), Icon: BookOpen },
    { id: 'budgets', label: t('budgets', 'Budgets'), Icon: PieChart },
    { id: 'accounts', label: t('accountsGoals', 'Accounts & Goals'), Icon: CreditCard },
    { id: 'analytics', label: t('analytics', 'Analytics'), Icon: BarChart3 },
    { id: 'backup', label: t('exportImport', 'Backup & Reports'), Icon: Database },
    { id: 'settings', label: t('settings', 'Settings'), Icon: Settings }
  ];

  return (
    <aside className="sidebar no-print" aria-label={t('navPrimary', 'Primary Navigation')}>
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          <BrandLogo size={19} />
        </span>
        <div className="brand-text-group">
          <span className="brand-title">{t('appTitle', 'GetExpensePro')}</span>
          <span className="brand-subtitle">{t('brandTagline', 'Personal Finance Ledger')}</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(({ id, label, Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectView(id)}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  className="nav-pill-active"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                />
              )}
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button type="button" className="btn btn-sm" onClick={onOpenCalculators}>
          <Calculator size={14} strokeWidth={1.8} />
          <span>{t('calculatorsTitle', 'Calculators & Planners')}</span>
        </button>
        {state.settings.pinHash && (
          <button type="button" className="btn btn-sm" onClick={lockNow}>
            <Lock size={14} strokeWidth={1.8} />
            <span>{t('lockNowBtn', 'Lock App Now')}</span>
          </button>
        )}
        <button type="button" className="btn btn-sm" onClick={onOpenShortcuts}>
          <span className="cmd-kbd">?</span>
          <span>{t('shortcutsTitle', 'Keyboard Shortcuts')}</span>
        </button>
        {onOpenLanding && (
          <button type="button" className="btn btn-sm" onClick={onOpenLanding}>
            <Home size={14} strokeWidth={1.8} />
            <span>{t('landingPageBtn', 'Landing Page')}</span>
          </button>
        )}
        {onOpenLegal && (
          <button type="button" className="btn btn-sm" onClick={onOpenLegal}>
            <ShieldCheck size={14} strokeWidth={1.8} />
            <span>{t('privacyTermsBtn', 'Privacy & Terms')}</span>
          </button>
        )}
      </div>
    </aside>
  );
};

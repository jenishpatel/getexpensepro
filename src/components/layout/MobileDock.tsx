import React from 'react';
import { BarChart3, BookOpen, CreditCard, LayoutDashboard, PieChart } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import type { AppView } from './Sidebar.tsx';

interface MobileDockProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

export const MobileDock: React.FC<MobileDockProps> = ({ activeView, onSelectView }) => {
  const { state } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const items: Array<{ id: AppView; label: string; Icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t('dashboard', 'Dashboard'), Icon: LayoutDashboard },
    { id: 'ledger', label: t('transactions', 'Transactions'), Icon: BookOpen },
    { id: 'budgets', label: t('budgets', 'Budgets'), Icon: PieChart },
    { id: 'accounts', label: t('accounts', 'Accounts'), Icon: CreditCard },
    { id: 'analytics', label: t('analytics', 'Analytics'), Icon: BarChart3 }
  ];

  return (
    <nav className="mobile-dock no-print" aria-label={t('navMobile', 'Mobile Navigation')}>
      {items.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={`mobile-dock-btn ${activeView === id ? 'active' : ''}`}
          onClick={() => onSelectView(id)}
          aria-current={activeView === id ? 'page' : undefined}
        >
          <Icon size={18} strokeWidth={1.8} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
};

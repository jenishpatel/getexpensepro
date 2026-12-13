import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Copy, Edit2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MonthStepper } from '../../components/ui/MonthStepper.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import {
  calculate503020Breakdown,
  calculateBudgetPace,
  calculateEffectiveBudgetLimit,
  calculateMonthlyBudgetTotals
} from '../../core/finance.ts';
import { formatCurrency, getLocalDateString, getLocalMonthString } from '../../core/formatters.ts';
import { getCategoryVisual } from '../../utils/categoryVisuals.tsx';
import { BudgetModal } from './BudgetModal.tsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import type { Budget } from '../../types/finance.ts';

export const BudgetsView: React.FC = () => {
  const { state, deleteBudget, copyPreviousMonthBudgets } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [selectedMonth, setSelectedMonth] = useState(() => getLocalMonthString());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const todayStr = getLocalDateString();
  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const monthBudgets = useMemo(
    () => state.budgets.filter((b) => b.month === selectedMonth),
    [state.budgets, selectedMonth]
  );

  const payCycleStartDay = state.settings.payCycleStartDay || 1;
  const totals = useMemo(
    () => calculateMonthlyBudgetTotals(state.budgets, state.transactions, selectedMonth, payCycleStartDay),
    [state.budgets, state.transactions, selectedMonth, payCycleStartDay]
  );
  const allocation = useMemo(
    () => calculate503020Breakdown(state.transactions, selectedMonth, payCycleStartDay),
    [state.transactions, selectedMonth, payCycleStartDay]
  );

  const handleCopyPrevious = () => {
    const res = copyPreviousMonthBudgets(selectedMonth);
    if (res.count > 0) {
      toast.success(`${res.count} ${t('copiedBudgetsMsg', 'budgets copied from previous month.')}`);
    } else {
      toast.info(t('noBudgetsToCopyMsg', 'No new budgets available to copy from previous month.'));
    }
  };

  return (
    <div className="view-container">
      <div className="toolbar-row">
        <MonthStepper
          id="budgets-month-input"
          label={t('monthLabel', 'Month')}
          month={selectedMonth}
          onChange={setSelectedMonth}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={handleCopyPrevious}>
            <Copy size={15} strokeWidth={1.8} />
            <span>{t('copyPrevBudgetsBtn', 'Copy Previous Month')}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingBudget(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} strokeWidth={2} />
            <span>{t('addBudgetBtn', 'Add Budget')}</span>
          </button>
        </div>
      </div>

      <section className="budget-summary-strip">
        <div className="kpi-card">
          <span className="kpi-header">{t('totalBudgeted', 'Total Budgeted')}</span>
          <span className="kpi-value tabular-nums">{fmt(totals.totalLimit)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-header">{t('totalSpentLabel', 'Total Spent')}</span>
          <span className="kpi-value expense tabular-nums">{fmt(totals.totalSpent)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-header">{t('remainingLabel', 'Remaining')}</span>
          <span className={`kpi-value tabular-nums ${totals.totalRemaining >= 0 ? 'income' : 'expense'}`}>
            {fmt(totals.totalRemaining)}
          </span>
        </div>
      </section>

      {allocation.total > 0 && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">{t('needsWantsSavingsTitle', '50 / 30 / 20 Allocation')}</h2>
            <span className="info-text tabular-nums">Target: 50% Needs · 30% Wants · 20% Savings</span>
          </div>
          <div className="allocation-bar" aria-label={t('needsWantsSavingsTitle', '50 / 30 / 20 Allocation')}>
            {allocation.needsPct > 0 && <span className="allocation-seg-needs" style={{ width: `${allocation.needsPct}%` }} />}
            {allocation.wantsPct > 0 && <span className="allocation-seg-wants" style={{ width: `${allocation.wantsPct}%` }} />}
            {allocation.savingsPct > 0 && <span className="allocation-seg-savings" style={{ width: `${allocation.savingsPct}%` }} />}
          </div>
          <div className="info-text tabular-nums" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <span>Needs: <strong>{allocation.needsPct}%</strong> ({fmt(allocation.needs)})</span>
            <span>Wants: <strong>{allocation.wantsPct}%</strong> ({fmt(allocation.wants)})</span>
            <span>Savings: <strong>{allocation.savingsPct}%</strong> ({fmt(allocation.savings)})</span>
          </div>
        </section>
      )}

      {monthBudgets.length === 0 ? (
        <div className="card">
          <EmptyState
            variant="budget"
            title={t('monthlyBudgets', 'Monthly Budgets')}
            description={t('noBudgetsMonth', 'No budgets set for this month yet. Add one or copy last month.')}
            actionLabel={t('addBudgetBtn', 'Add Budget')}
            onAction={() => {
              setEditingBudget(null);
              setModalOpen(true);
            }}
          />
        </div>
      ) : (
        <section className="cards-grid-3">
          {monthBudgets.map((b) => {
            const effectiveLimit = calculateEffectiveBudgetLimit(b, state.budgets, state.transactions, payCycleStartDay);
            const carryOver = Math.max(0, Math.round((effectiveLimit - b.limit) * 100) / 100);
            const pace = calculateBudgetPace({ ...b, limit: effectiveLimit }, state.transactions, todayStr, payCycleStartDay);
            const { Icon, color, bg } = getCategoryVisual(b.category, 'expense');
            const fillClass =
              pace.status === 'exceeded' ? 'danger' : pace.status === 'warning' ? 'warning' : '';

            return (
              <article key={b.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="tx-icon" style={{ backgroundColor: bg, color }}>
                      <Icon size={17} strokeWidth={1.8} />
                    </span>
                    <div>
                      <strong>{b.category}</strong>
                      <div className="info-text tabular-nums">{Math.round(pace.rawPercentage)}%</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${b.category} budget`}
                      onClick={() => {
                        setEditingBudget(b);
                        setModalOpen(true);
                      }}
                    >
                      <Edit2 size={14} strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${b.category} budget`}
                      onClick={() => setConfirmDeleteId(b.id)}
                    >
                      <Trash2 size={14} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                <div className="progress-track">
                  <motion.div
                    className={`progress-fill ${fillClass}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${pace.clampedPercentage}%` }}
                    transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                  <span className="tabular-nums">
                    {t('spentLabel', 'Spent')}: <strong>{fmt(pace.spent)}</strong>
                  </span>
                  <span className="tabular-nums">
                    {t('limitLabel', 'Limit')}: <strong>{fmt(effectiveLimit)}</strong>
                    {carryOver > 0 && (
                      <span className="split-badge" style={{ marginLeft: 6 }}>+{fmt(carryOver)}</span>
                    )}
                  </span>
                </div>

                <div className="info-text tabular-nums">
                  {pace.remaining >= 0
                    ? `${fmt(pace.dailyAllowance)}/day ${t('safeAllowanceLabel', 'safe daily allowance')}`
                    : `${fmt(Math.abs(pace.remaining))} ${t('overBudgetLabel', 'over budget')}`}
                </div>
              </article>
            );
          })}
        </section>
      )}

      <BudgetModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        defaultMonth={selectedMonth}
        editingBudget={editingBudget}
      />

      <ConfirmDialog
        open={confirmDeleteId !== null}
        onOpenChange={(v) => { if (!v) setConfirmDeleteId(null); }}
        title={t('deleteBudgetTitle', 'Delete Budget?')}
        message={t('deleteBudgetMsg', 'Are you sure you want to delete this budget limit?')}
        confirmLabel={t('deleteBtn', 'Delete')}
        cancelLabel={t('cancelBtn', 'Cancel')}
        onConfirm={() => {
          if (confirmDeleteId !== null) deleteBudget(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
};

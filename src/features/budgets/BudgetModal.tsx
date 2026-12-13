import React, { useEffect, useState } from 'react';
import { AppDialog } from '../../components/ui/AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import type { Budget } from '../../types/finance.ts';

interface BudgetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMonth: string;
  editingBudget: Budget | null;
}

export const BudgetModal: React.FC<BudgetModalProps> = ({
  open,
  onOpenChange,
  defaultMonth,
  editingBudget
}) => {
  const { state, addBudget, updateBudget } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [category, setCategory] = useState(state.categories[0] || 'Food');
  const [limit, setLimit] = useState('');
  const [month, setMonth] = useState(defaultMonth);
  const [rollover, setRollover] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingBudget) {
      setCategory(editingBudget.category);
      setLimit(String(editingBudget.limit));
      setMonth(editingBudget.month);
      setRollover(Boolean(editingBudget.rollover));
    } else {
      setCategory(state.categories[0] || 'Food');
      setLimit('');
      setMonth(defaultMonth);
      setRollover(false);
    }
  }, [open, editingBudget, defaultMonth, state.categories]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(limit);
    if (!Number.isFinite(num) || num <= 0) {
      setError(t('invalidAmountErr', 'Enter a positive budget limit.'));
      return;
    }
    if (editingBudget) {
      updateBudget({ id: editingBudget.id, category, limit: num, month, rollover });
    } else {
      addBudget({ category, limit: num, month, rollover });
    }
    onOpenChange(false);
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingBudget ? t('editBudgetTitle', 'Edit Budget') : t('addBudgetTitle', 'New Monthly Budget')}
    >
      <form onSubmit={handleSubmit} className="form-group" style={{ gap: 12 }}>
        {error && <div className="error-message show">{error}</div>}
        <div className="form-group">
          <label htmlFor="budget-cat-select" className="form-label">
            {t('categoryLabel', 'Category')}
          </label>
          <select
            id="budget-cat-select"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {state.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="budget-limit-input" className="form-label">
              {t('budgetLimitLabel', 'Monthly Limit')}
            </label>
            <input
              id="budget-limit-input"
              type="number"
              step="0.01"
              min="1"
              className="input tabular-nums"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="5000"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="budget-month-input" className="form-label">
              {t('monthLabel', 'Month')}
            </label>
            <input
              id="budget-month-input"
              type="month"
              className="input"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              required
            />
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
          <input type="checkbox" checked={rollover} onChange={(e) => setRollover(e.target.checked)} />
          <span>{t('rolloverLabel', 'Rollover unused balance to next month')}</span>
        </label>

        <div className="btn-modal-group">
          <button type="button" className="btn" onClick={() => onOpenChange(false)}>
            {t('cancelBtn', 'Cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            {editingBudget ? t('saveChangesBtn', 'Save Changes') : t('saveBudgetBtn', 'Save Budget')}
          </button>
        </div>
      </form>
    </AppDialog>
  );
};

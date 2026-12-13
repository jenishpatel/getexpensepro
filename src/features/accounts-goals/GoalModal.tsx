import React, { useEffect, useState } from 'react';
import { AppDialog } from '../../components/ui/AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import type { SavingsGoal } from '../../types/finance.ts';

interface GoalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGoal: SavingsGoal | null;
}

export const GoalModal: React.FC<GoalModalProps> = ({ open, onOpenChange, editingGoal }) => {
  const { state, addGoal, updateGoal } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingGoal) {
      setName(editingGoal.name);
      setTargetAmount(String(editingGoal.targetAmount));
      setSavedAmount(String(editingGoal.savedAmount));
      setTargetDate(editingGoal.targetDate || '');
    } else {
      setName('');
      setTargetAmount('');
      setSavedAmount('0');
      setTargetDate('');
    }
  }, [open, editingGoal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(targetAmount);
    const savedNum = Number(savedAmount);
    if (!name.trim() || !Number.isFinite(targetNum) || targetNum <= 0 || !Number.isFinite(savedNum) || savedNum < 0) {
      setError(t('invalidGoalErr', 'Enter a goal name, positive target amount, and non-negative saved balance.'));
      return;
    }
    const payload = {
      name: name.trim(),
      targetAmount: targetNum,
      savedAmount: savedNum,
      targetDate: targetDate || undefined
    };
    if (editingGoal) {
      updateGoal({ id: editingGoal.id, ...payload });
    } else {
      addGoal(payload);
    }
    onOpenChange(false);
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingGoal ? t('editGoalTitle', 'Edit Goal') : t('addGoalTitle', 'New Savings Goal')}
    >
      <form onSubmit={handleSubmit} className="form-group" style={{ gap: 12 }}>
        {error && <div className="error-message show">{error}</div>}
        <div className="form-group">
          <label htmlFor="goal-name-input" className="form-label">
            {t('goalNameLabel', 'Goal Name')}
          </label>
          <input
            id="goal-name-input"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Emergency Fund"
            required
          />
        </div>
        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="goal-target-input" className="form-label">
              {t('targetAmountLabel', 'Target Amount')}
            </label>
            <input
              id="goal-target-input"
              type="number"
              step="0.01"
              min="1"
              className="input tabular-nums"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="goal-saved-input" className="form-label">
              {t('savedAmountLabel', 'Already Saved')}
            </label>
            <input
              id="goal-saved-input"
              type="number"
              step="0.01"
              min="0"
              className="input tabular-nums"
              value={savedAmount}
              onChange={(e) => setSavedAmount(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="goal-date-input" className="form-label">
            {t('targetDateLabel', 'Target Date (Optional)')}
          </label>
          <input
            id="goal-date-input"
            type="date"
            className="input"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
          />
        </div>
        <div className="btn-modal-group">
          <button type="button" className="btn" onClick={() => onOpenChange(false)}>
            {t('cancelBtn', 'Cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            {editingGoal ? t('saveChangesBtn', 'Save Changes') : t('saveGoalBtn', 'Save Goal')}
          </button>
        </div>
      </form>
    </AppDialog>
  );
};

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Calculator, CheckCircle2, Edit2, Plus, Target, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import {
  calculateAccountBalances,
  calculateAccountPeriodFlow,
  calculateGoalMonthlyPace,
  calculateIouBalances
} from '../../core/finance.ts';
import { formatCurrency, getLocalDateString, getLocalMonthString } from '../../core/formatters.ts';
import { getAccountIcon } from '../../utils/categoryVisuals.tsx';
import { AccountModal } from './AccountModal.tsx';
import { GoalModal } from './GoalModal.tsx';
import { AppDialog } from '../../components/ui/AppDialog.tsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import type { Account, SavingsGoal } from '../../types/finance.ts';

export const AccountsGoalsView: React.FC<{ onOpenPlanner?: () => void }> = ({ onOpenPlanner }) => {
  const { state, deleteAccount, deleteGoal, contributeGoal } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [deleteAccId, setDeleteAccId] = useState<string | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [deleteGoalId, setDeleteGoalId] = useState<number | null>(null);

  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAccountId, setContribAccountId] = useState(state.accounts[0]?.id || '');
  const [contribAmount, setContribAmount] = useState('');

  const todayStr = getLocalDateString();
  const monthStr = getLocalMonthString();
  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const balances = useMemo(
    () => calculateAccountBalances(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );
  const periodFlow = useMemo(
    () => calculateAccountPeriodFlow(state.transactions, monthStr),
    [state.transactions, monthStr]
  );
  const iouBalances = useMemo(() => calculateIouBalances(state.transactions), [state.transactions]);

  const handleContribSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const num = Number(contribAmount);
    if (!Number.isFinite(num) || num <= 0) return;
    contributeGoal(contribGoal.id, contribAccountId || state.accounts[0]?.id || '', num);
    toast.success(t('goalContributedMsg', 'Contribution added to goal and ledger.'));
    setContribGoal(null);
    setContribAmount('');
  };

  return (
    <div className="view-container">
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">{t('accountsSectionTitle', 'Accounts & Wallets')}</h2>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditingAccount(null);
              setAccountModalOpen(true);
            }}
          >
            <Plus size={15} strokeWidth={2} />
            <span>{t('addAccountBtn', 'Add Account')}</span>
          </button>
        </div>

        <div className="cards-grid-3">
          {state.accounts.map((acc) => {
            const Icon = getAccountIcon(acc.type);
            const balance = balances.get(acc.id) ?? acc.openingBalance;
            const flow = periodFlow.get(acc.id) || { inflow: 0, outflow: 0 };

            return (
              <article key={acc.id} className="kpi-card account-wallet-card" data-account-type={acc.type}>
                <div className="card-header" style={{ marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon size={17} strokeWidth={1.9} />
                    <strong>{acc.name}</strong>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${acc.name}`}
                      onClick={() => {
                        setEditingAccount(acc);
                        setAccountModalOpen(true);
                      }}
                    >
                      <Edit2 size={14} strokeWidth={1.8} />
                    </button>
                    {state.accounts.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Delete ${acc.name}`}
                        onClick={() => setDeleteAccId(acc.id)}
                      >
                        <Trash2 size={14} strokeWidth={1.8} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="kpi-value tabular-nums">{fmt(balance)}</div>
                <div className="kpi-meta tabular-nums">
                  <span style={{ color: 'var(--income-color)' }}>+{fmt(flow.inflow)}</span>
                  <span>/</span>
                  <span style={{ color: 'var(--expense-color)' }}>-{fmt(flow.outflow)}</span>
                  <span>({monthStr})</span>
                </div>
                {acc.type === 'card' && acc.creditLimit && acc.creditLimit > 0 && (() => {
                  const used = balance < 0 ? Math.abs(balance) : 0;
                  const utilPct = Math.min(100, Math.round((used / acc.creditLimit) * 100));
                  const barCls = utilPct > 70 ? 'danger' : utilPct > 30 ? 'warning' : '';
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                      <div className="progress-track">
                        <div className={`progress-fill ${barCls}`} style={{ width: `${utilPct}%` }} />
                      </div>
                      <span className="info-text tabular-nums" style={{ fontSize: '0.74rem' }}>
                        {t('utilizationLabel', 'Utilization')}: {utilPct}% · Limit {fmt(acc.creditLimit)}
                      </span>
                    </div>
                  );
                })()}
              </article>
            );
          })}
        </div>
      </section>

      {iouBalances.length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">{t('pendingIousTitle', 'Pending Reimbursements (IOUs)')}</h2>
          </div>
          <div className="upcoming-list">
            {iouBalances.map((item) => (
              <div key={item.counterparty} className="upcoming-row">
                <div>
                  <strong>{item.counterparty}</strong>
                  <div className="info-text">{item.count} open split{item.count === 1 ? '' : 's'}</div>
                </div>
                <strong className="tabular-nums" style={{ color: 'var(--income-color)' }}>
                  +{fmt(item.pendingAmount)}
                </strong>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">{t('goalsSectionTitle', 'Savings Goals')}</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onOpenPlanner && (
              <button type="button" className="btn btn-sm" onClick={onOpenPlanner}>
                <Calculator size={15} strokeWidth={1.8} />
                <span>{t('sipTab', 'SIP Goal Planner')}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
            >
              <Plus size={15} strokeWidth={2} />
              <span>{t('addGoalBtn', 'Add Goal')}</span>
            </button>
          </div>
        </div>

        {state.goals.length === 0 ? (
          <EmptyState
            variant="goal"
            title={t('goalsSectionTitle', 'Savings Goals')}
            description={t('noGoalsText', 'Create a savings target to track your monthly pace.')}
            actionLabel={t('addGoalBtn', 'Add Goal')}
            onAction={() => {
              setEditingGoal(null);
              setGoalModalOpen(true);
            }}
          />
        ) : (
          <div className="cards-grid-2">
            {state.goals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min(100, (g.savedAmount / g.targetAmount) * 100) : 0;
              const pace = calculateGoalMonthlyPace(g, todayStr);

              return (
                <article key={g.id} className="kpi-card" style={{ gap: 10 }}>
                  <div className="card-header" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Target size={17} strokeWidth={1.9} />
                      <strong>{g.name}</strong>
                      <span className="split-badge tabular-nums">{Math.round(pct)}%</span>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setContribGoal(g);
                          setContribAccountId(state.accounts[0]?.id || '');
                          setContribAmount('');
                        }}
                      >
                        + {t('contributeBtn', 'Contribute')}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Edit ${g.name}`}
                        onClick={() => {
                          setEditingGoal(g);
                          setGoalModalOpen(true);
                        }}
                      >
                        <Edit2 size={14} strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Delete ${g.name}`}
                        onClick={() => setDeleteGoalId(g.id)}
                      >
                        <Trash2 size={14} strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>

                  <div className="progress-track">
                    <motion.div
                      className="progress-fill"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', alignItems: 'center' }}>
                    <span className="tabular-nums">
                      {fmt(g.savedAmount)} / <strong>{fmt(g.targetAmount)}</strong>
                    </span>
                    {pct >= 100 ? (
                      <motion.span
                        className="delta-badge positive tabular-nums"
                        initial={{ scale: 0.88, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      >
                        <CheckCircle2 size={13} strokeWidth={2.2} />
                        <span>100%</span>
                      </motion.span>
                    ) : (
                      <span className="tabular-nums">{Math.round(pct)}%</span>
                    )}
                  </div>

                  {pace.remaining > 0 && g.targetDate && (
                    <div className="info-text tabular-nums">
                      {t('monthlyNeededLabel', 'Pace needed')}: <strong>{fmt(pace.monthlyNeeded)}/mo</strong> ({g.targetDate})
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AccountModal open={accountModalOpen} onOpenChange={setAccountModalOpen} editingAccount={editingAccount} />
      <GoalModal open={goalModalOpen} onOpenChange={setGoalModalOpen} editingGoal={editingGoal} />

      <AppDialog
        open={Boolean(contribGoal)}
        onOpenChange={(v) => { if (!v) setContribGoal(null); }}
        title={contribGoal ? `${t('contributeBtn', 'Contribute')}: ${contribGoal.name}` : ''}
      >
        <form onSubmit={handleContribSubmit} className="form-group" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="contrib-acc" className="form-label">
              {t('fromAccountLabel', 'From Account')}
            </label>
            <select
              id="contrib-acc"
              className="input"
              value={contribAccountId}
              onChange={(e) => setContribAccountId(e.target.value)}
            >
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="contrib-amt" className="form-label">
              {t('amountLabel', 'Amount')}
            </label>
            <input
              id="contrib-amt"
              type="number"
              step="0.01"
              min="1"
              className="input tabular-nums"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              required
            />
          </div>
          <div className="btn-modal-group">
            <button type="button" className="btn" onClick={() => setContribGoal(null)}>
              {t('cancelBtn', 'Cancel')}
            </button>
            <button type="submit" className="btn btn-primary">
              {t('saveBtn', 'Confirm Contribution')}
            </button>
          </div>
        </form>
      </AppDialog>

      <ConfirmDialog
        open={deleteAccId !== null}
        onOpenChange={(v) => { if (!v) setDeleteAccId(null); }}
        title={t('deleteAccountTitle', 'Delete Account?')}
        message={t('deleteAccountMsg', 'Transactions linked to this account will fall back to your primary account.')}
        confirmLabel={t('deleteBtn', 'Delete')}
        cancelLabel={t('cancelBtn', 'Cancel')}
        onConfirm={() => {
          if (deleteAccId) deleteAccount(deleteAccId);
          setDeleteAccId(null);
        }}
      />

      <ConfirmDialog
        open={deleteGoalId !== null}
        onOpenChange={(v) => { if (!v) setDeleteGoalId(null); }}
        title={t('deleteGoalTitle', 'Delete Goal?')}
        message={t('deleteGoalMsg', 'Remove this savings goal? Existing ledger entries stay intact.')}
        confirmLabel={t('deleteBtn', 'Delete')}
        cancelLabel={t('cancelBtn', 'Cancel')}
        onConfirm={() => {
          if (deleteGoalId !== null) deleteGoal(deleteGoalId);
          setDeleteGoalId(null);
        }}
      />
    </div>
  );
};

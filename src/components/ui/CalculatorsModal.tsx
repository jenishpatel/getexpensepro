import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Calculator, ShieldCheck, Target, Users } from 'lucide-react';
import { toast } from 'sonner';
import { AppDialog } from './AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import { calculateDebtPayoffPlan, calculateLoanEmi, calculateSipProjection } from '../../core/finance.ts';
import { addMonthsClamped, formatCurrency, getLocalDateString } from '../../core/formatters.ts';

interface CalculatorsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type CalcTab = 'sip' | 'emi' | 'split' | 'debt';

export const CalculatorsModal: React.FC<CalculatorsModalProps> = ({ open, onOpenChange }) => {
  const { state, addGoal } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [tab, setTab] = useState<CalcTab>('sip');

  const [goalName, setGoalName] = useState('Target Corpus');
  const [sipTarget, setSipTarget] = useState('250000');
  const [sipRate, setSipRate] = useState('12');
  const [sipMonths, setSipMonths] = useState('24');

  const [loanPrincipal, setLoanPrincipal] = useState('500000');
  const [loanRate, setLoanRate] = useState('9.5');
  const [loanMonths, setLoanMonths] = useState('36');

  const [billAmount, setBillAmount] = useState('2400');
  const [billTipPct, setBillTipPct] = useState('10');
  const [billPeople, setBillPeople] = useState('4');

  const [debt1Bal, setDebt1Bal] = useState('25000');
  const [debt1Apr, setDebt1Apr] = useState('24');
  const [debt2Bal, setDebt2Bal] = useState('12000');
  const [debt2Apr, setDebt2Apr] = useState('14');
  const [extraDebtPay, setExtraDebtPay] = useState('2000');

  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const sipResult = useMemo(
    () => calculateSipProjection(Number(sipTarget), Number(sipRate), Number(sipMonths)),
    [sipTarget, sipRate, sipMonths]
  );

  const emiResult = useMemo(
    () => calculateLoanEmi(Number(loanPrincipal), Number(loanRate), Number(loanMonths)),
    [loanPrincipal, loanRate, loanMonths]
  );

  const billResult = useMemo(() => {
    const base = Math.max(0, Number(billAmount) || 0);
    const tip = base * (Math.max(0, Number(billTipPct) || 0) / 100);
    const total = base + tip;
    const people = Math.max(1, Math.round(Number(billPeople) || 1));
    return { total, tip, perPerson: total / people };
  }, [billAmount, billTipPct, billPeople]);

  const debtPlan = useMemo(
    () =>
      calculateDebtPayoffPlan(
        [
          { name: 'Debt A', balance: Number(debt1Bal) || 0, annualRatePct: Number(debt1Apr) || 0, minPayment: 1500 },
          { name: 'Debt B', balance: Number(debt2Bal) || 0, annualRatePct: Number(debt2Apr) || 0, minPayment: 1000 }
        ],
        Number(extraDebtPay) || 0
      ),
    [debt1Bal, debt1Apr, debt2Bal, debt2Apr, extraDebtPay]
  );

  const handleCreateGoal = () => {
    const target = Number(sipTarget);
    const months = Math.max(1, Math.round(Number(sipMonths) || 1));
    if (!Number.isFinite(target) || target <= 0) return;
    addGoal({
      name: goalName.trim() || 'Savings Goal',
      targetAmount: target,
      savedAmount: 0,
      targetDate: addMonthsClamped(getLocalDateString(), months)
    });
    toast.success(`Created savings goal "${goalName.trim() || 'Savings Goal'}".`);
    onOpenChange(false);
  };

  const tabs: Array<{ id: CalcTab; label: string; Icon: typeof Target }> = [
    { id: 'sip', label: t('sipTab', 'SIP Goal Planner'), Icon: Target },
    { id: 'emi', label: t('emiTab', 'Loan EMI'), Icon: Calculator },
    { id: 'split', label: t('billSplitTab', 'Bill Split'), Icon: Users },
    { id: 'debt', label: t('debtPayoffTab', 'Debt Payoff'), Icon: ShieldCheck }
  ];

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('calculatorsTitle', 'Calculators & Planners')}
      maxWidth={560}
    >
      <div className="analytics-subtabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 16 }}>
        {tabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              className={`subtab-btn ${active ? 'active' : ''}`}
              onClick={() => setTab(id)}
              style={{ position: 'relative', zIndex: 1 }}
            >
              {active && (
                <motion.span
                  layoutId="calc-tab-pill"
                  className="segmented-pill-active"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                />
              )}
              <Icon size={14} strokeWidth={1.9} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'sip' && (
        <div className="form-group" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="calc-goal-name" className="form-label">Goal Title</label>
            <input id="calc-goal-name" className="input" value={goalName} onChange={(e) => setGoalName(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="calc-sip-target" className="form-label">Target Amount</label>
              <input id="calc-sip-target" type="number" className="input tabular-nums" value={sipTarget} onChange={(e) => setSipTarget(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="calc-sip-rate" className="form-label">Expected Return (% p.a.)</label>
              <input id="calc-sip-rate" type="number" step="0.5" className="input tabular-nums" value={sipRate} onChange={(e) => setSipRate(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="calc-sip-months" className="form-label">Timeline (Months)</label>
            <input id="calc-sip-months" type="number" min="1" className="input tabular-nums" value={sipMonths} onChange={(e) => setSipMonths(e.target.value)} />
          </div>

          <div className="calc-result-box">
            <div className="calc-result-row">
              <span>Required Monthly SIP</span>
              <strong className="tabular-nums" style={{ fontSize: '1.15rem', color: 'var(--accent-text)' }}>
                {fmt(sipResult.monthlyInvestment)}/mo
              </strong>
            </div>
            <div className="calc-result-row info-text">
              <span>Principal Invested</span>
              <span className="tabular-nums">{fmt(sipResult.totalInvested)}</span>
            </div>
            <div className="calc-result-row info-text">
              <span>Estimated Returns</span>
              <span className="tabular-nums" style={{ color: 'var(--income-color)' }}>+{fmt(sipResult.estimatedGain)}</span>
            </div>
          </div>

          <div className="btn-modal-group">
            <button type="button" className="btn btn-primary" onClick={handleCreateGoal}>
              Create Savings Goal from Plan
            </button>
          </div>
        </div>
      )}

      {tab === 'emi' && (
        <div className="form-group" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="calc-loan-p" className="form-label">Loan Principal</label>
            <input id="calc-loan-p" type="number" className="input tabular-nums" value={loanPrincipal} onChange={(e) => setLoanPrincipal(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="calc-loan-r" className="form-label">Interest Rate (% p.a.)</label>
              <input id="calc-loan-r" type="number" step="0.1" className="input tabular-nums" value={loanRate} onChange={(e) => setLoanRate(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="calc-loan-m" className="form-label">Tenure (Months)</label>
              <input id="calc-loan-m" type="number" min="1" className="input tabular-nums" value={loanMonths} onChange={(e) => setLoanMonths(e.target.value)} />
            </div>
          </div>

          <div className="calc-result-box">
            <div className="calc-result-row">
              <span>Monthly EMI</span>
              <strong className="tabular-nums" style={{ fontSize: '1.15rem', color: 'var(--expense-color)' }}>
                {fmt(emiResult.emi)}/mo
              </strong>
            </div>
            <div className="calc-result-row info-text">
              <span>Total Interest Payable</span>
              <span className="tabular-nums">{fmt(emiResult.totalInterest)}</span>
            </div>
            <div className="calc-result-row info-text">
              <span>Total Repayment</span>
              <span className="tabular-nums">{fmt(emiResult.totalPayment)}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'split' && (
        <div className="form-group" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="calc-bill-amt" className="form-label">Total Bill</label>
            <input id="calc-bill-amt" type="number" className="input tabular-nums" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="calc-bill-tip" className="form-label">Tip / Tax (%)</label>
              <input id="calc-bill-tip" type="number" min="0" className="input tabular-nums" value={billTipPct} onChange={(e) => setBillTipPct(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="calc-bill-ppl" className="form-label">People</label>
              <input id="calc-bill-ppl" type="number" min="1" className="input tabular-nums" value={billPeople} onChange={(e) => setBillPeople(e.target.value)} />
            </div>
          </div>

          <div className="calc-result-box">
            <div className="calc-result-row">
              <span>Per Person Share</span>
              <strong className="tabular-nums" style={{ fontSize: '1.15rem', color: 'var(--accent-text)' }}>
                {fmt(billResult.perPerson)}
              </strong>
            </div>
            <div className="calc-result-row info-text">
              <span>Tip / Tax Added</span>
              <span className="tabular-nums">{fmt(billResult.tip)}</span>
            </div>
            <div className="calc-result-row info-text">
              <span>Grand Total</span>
              <span className="tabular-nums">{fmt(billResult.total)}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'debt' && (
        <div className="form-group" style={{ gap: 12 }}>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="debt1-bal" className="form-label">Card / Loan A Balance</label>
              <input id="debt1-bal" type="number" className="input tabular-nums" value={debt1Bal} onChange={(e) => setDebt1Bal(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="debt1-apr" className="form-label">APR (%)</label>
              <input id="debt1-apr" type="number" className="input tabular-nums" value={debt1Apr} onChange={(e) => setDebt1Apr(e.target.value)} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="debt2-bal" className="form-label">Card / Loan B Balance</label>
              <input id="debt2-bal" type="number" className="input tabular-nums" value={debt2Bal} onChange={(e) => setDebt2Bal(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="debt2-apr" className="form-label">APR (%)</label>
              <input id="debt2-apr" type="number" className="input tabular-nums" value={debt2Apr} onChange={(e) => setDebt2Apr(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="debt-extra" className="form-label">Extra Monthly Repayment</label>
            <input id="debt-extra" type="number" className="input tabular-nums" value={extraDebtPay} onChange={(e) => setExtraDebtPay(e.target.value)} />
          </div>

          <div className="calc-result-box">
            <div className="calc-result-row">
              <span>Avalanche (Highest APR first)</span>
              <strong className="tabular-nums" style={{ color: 'var(--accent-text)' }}>
                {debtPlan.avalanche.months} mo · {fmt(debtPlan.avalanche.totalInterest)} int
              </strong>
            </div>
            <div className="calc-result-row info-text">
              <span>Snowball (Lowest balance first)</span>
              <span className="tabular-nums">
                {debtPlan.snowball.months} mo · {fmt(debtPlan.snowball.totalInterest)} int
              </span>
            </div>
          </div>
        </div>
      )}
    </AppDialog>
  );
};

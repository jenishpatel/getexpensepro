import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  Calculator,
  Download,
  Flame,
  HeartPulse,
  Info,
  Plus,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import {
  calculateEmergencyRunway,
  calculateFinancialHealthScore,
  calculateFixedBurnSummary,
  calculateMoMDelta,
  calculatePeriodSummary,
  calculateSafeToSpend,
  calculateTotalNetWorth,
  generateSmartInsights,
  getDueBillAlerts,
  getUpcomingRecurringItems
} from '../../core/finance.ts';
import {
  addMonthsClamped,
  formatCurrency,
  getLocalDateString,
  getLocalMonthString,
  getPayCycleBounds
} from '../../core/formatters.ts';
import { CategoryDoughnutChart, CashflowSeriesChart } from '../../components/charts/FinanceCharts.tsx';
import { CashflowSparklineSvg, HealthGaugeSvg } from '../../components/charts/MotionGraphics.tsx';
import { MonthStepper } from '../../components/ui/MonthStepper.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import type { AppView } from '../../components/layout/Sidebar.tsx';

interface DashboardViewProps {
  onNavigate: (view: AppView, categoryFilter?: string) => void;
  onOpenNewTransaction: () => void;
  onOpenCalculators: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenNewTransaction,
  onOpenCalculators
}) => {
  const { state, needsBackupNudge, snoozeBackupNudge, exportJsonBackup, recordRecurringNow, loadDemoData } = useFinanceStore();
  const { t, intlLocale } = useI18n(state.settings.lang);

  const [selectedMonth, setSelectedMonth] = useState(() => getLocalMonthString());
  const todayStr = getLocalDateString();

  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const payCycleStartDay = state.settings.payCycleStartDay || 1;
  const cycleBounds = useMemo(
    () => getPayCycleBounds(selectedMonth, payCycleStartDay),
    [selectedMonth, payCycleStartDay]
  );

  const monthTransactions = useMemo(
    () =>
      payCycleStartDay > 1
        ? state.transactions.filter((tx) => tx.date >= cycleBounds.startDate && tx.date <= cycleBounds.endDate)
        : state.transactions.filter((tx) => tx.date.startsWith(selectedMonth)),
    [state.transactions, selectedMonth, payCycleStartDay, cycleBounds]
  );

  const summary = useMemo(() => calculatePeriodSummary(monthTransactions), [monthTransactions]);
  const netWorth = useMemo(
    () => calculateTotalNetWorth(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );
  const momDelta = useMemo(
    () => calculateMoMDelta(state.transactions, selectedMonth, payCycleStartDay),
    [state.transactions, selectedMonth, payCycleStartDay]
  );
  const runway = useMemo(
    () => calculateEmergencyRunway(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );
  const safeToSpend = useMemo(
    () =>
      calculateSafeToSpend({
        accounts: state.accounts,
        transactions: state.transactions,
        recurringRules: state.recurringTransactions,
        todayStr
      }),
    [state.accounts, state.transactions, state.recurringTransactions, todayStr]
  );
  const fixedBurn = useMemo(
    () => calculateFixedBurnSummary(state.recurringTransactions),
    [state.recurringTransactions]
  );
  const health = useMemo(
    () =>
      calculateFinancialHealthScore(
        summary,
        runway.monthsRunway,
        state.budgets,
        state.transactions,
        selectedMonth,
        payCycleStartDay
      ),
    [summary, runway.monthsRunway, state.budgets, state.transactions, selectedMonth, payCycleStartDay]
  );

  const insights = useMemo(
    () =>
      generateSmartInsights(
        state.transactions,
        state.budgets,
        selectedMonth,
        state.settings.currency,
        state.settings.privacyMode,
        t,
        payCycleStartDay
      ),
    [state.transactions, state.budgets, selectedMonth, state.settings.currency, state.settings.privacyMode, t, payCycleStartDay]
  );

  const upcomingItems = useMemo(
    () => getUpcomingRecurringItems(state.recurringTransactions, todayStr, 4, state.transactions),
    [state.recurringTransactions, todayStr, state.transactions]
  );

  const dueAlerts = useMemo(
    () => getDueBillAlerts(state.recurringTransactions, todayStr, state.transactions, 3),
    [state.recurringTransactions, todayStr, state.transactions]
  );

  const trendSeries = useMemo(() => {
    const labels: string[] = [];
    const incomeSeries: number[] = [];
    const expenseSeries: number[] = [];
    for (let i = -5; i <= 0; i++) {
      const m = addMonthsClamped(`${selectedMonth}-01`, i).slice(0, 7);
      const [yy, mm] = m.split('-').map(Number);
      const d = new Date(yy, mm - 1, 1);
      labels.push(d.toLocaleDateString(intlLocale, { month: 'short' }));
      const mTxs =
        payCycleStartDay > 1
          ? (() => {
              const b = getPayCycleBounds(m, payCycleStartDay);
              return state.transactions.filter((tx) => tx.date >= b.startDate && tx.date <= b.endDate);
            })()
          : state.transactions.filter((tx) => tx.date.startsWith(m));
      const mSummary = calculatePeriodSummary(mTxs);
      incomeSeries.push(mSummary.totalIncome);
      expenseSeries.push(mSummary.totalExpenses);
    }
    return { labels, incomeSeries, expenseSeries };
  }, [state.transactions, selectedMonth, intlLocale, payCycleStartDay]);

  const netSparkSeries = useMemo(
    () => trendSeries.incomeSeries.map((inc, i) => inc - (trendSeries.expenseSeries[i] || 0)),
    [trendSeries]
  );

  return (
    <div className="view-container">
      <div className="toolbar-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <MonthStepper
            id="dash-month-input"
            label={t('periodLabel', 'Period')}
            month={selectedMonth}
            onChange={setSelectedMonth}
          />
          {payCycleStartDay > 1 && (
            <span className="split-badge tabular-nums">
              {cycleBounds.startDate} to {cycleBounds.endDate}
            </span>
          )}
        </div>
        <button type="button" className="btn btn-sm" onClick={onOpenCalculators}>
          <Calculator size={15} strokeWidth={1.9} />
          <span>{t('calculatorsTitle', 'Calculators & Planners')}</span>
        </button>
      </div>

      {state.transactions.length === 0 && (
        <section className="welcome-onboarding-card" aria-label={t('welcomeTitle', 'Start Your Private Ledger')}>
          <div>
            <h2 className="card-title">{t('welcomeTitle', 'Start Your Private Ledger')}</h2>
            <p className="info-text" style={{ marginTop: 4 }}>
              {t(
                'welcomeDesc',
                'Track expenses, set monthly budgets, and visualize runway—stored 100% locally on your device.'
              )}
            </p>
          </div>
          <div className="welcome-actions">
            <button type="button" className="btn" onClick={loadDemoData}>
              <Sparkles size={15} strokeWidth={1.8} />
              <span>{t('loadDemoData', 'Load Sample Demo Data')}</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenNewTransaction}>
              <Plus size={15} strokeWidth={2} />
              <span>{t('addTransaction', 'Add Transaction')}</span>
            </button>
          </div>
        </section>
      )}

      {needsBackupNudge && (
        <section className="card storage-health-bar" role="region" aria-label={t('backupNudgeTitle', 'Backup safety reminder')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={18} strokeWidth={1.9} />
            <div>
              <strong>{t('backupNudgeTitle', 'Protect your local ledger')}</strong>
              <div className="info-text">
                {t(
                  'backupNudgeDesc',
                  'Your data lives safely in this browser. Download a periodic JSON or encrypted backup before switching devices.'
                )}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void exportJsonBackup()}>
              <Download size={14} />
              <span>{t('downloadBackupNow', 'Download Backup')}</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('backup')}>
              {t('encryptedVaultBtn', 'Encrypted Vault')}
            </button>
            <button type="button" className="btn btn-sm" onClick={snoozeBackupNudge}>
              {t('laterBtn', 'Later')}
            </button>
          </div>
        </section>
      )}

      {dueAlerts.length > 0 && (
        <section className="card" aria-label={t('dueBillsTitle', 'Bills Due Soon')}>
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BellRing size={17} strokeWidth={2} />
              <span>{t('dueBillsTitle', 'Bills Due Soon')}</span>
            </h2>
          </div>
          <div className="upcoming-list">
            {dueAlerts.map((item) => (
              <div key={item.id} className="upcoming-row">
                <div>
                  <strong>{item.text}</strong>
                  <div className="info-text">
                    {item.daysUntil === 0
                      ? t('dueTodayLabel', 'Due today')
                      : `${item.daysUntil} ${t('daysLeftLabel', 'days left')}`}{' '}
                    · {item.nextDate}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="tabular-nums" style={{ fontWeight: 700 }}>
                    {fmt(Math.abs(item.amount))}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const status = recordRecurringNow(item.id, item.nextDate);
                      if (status === 'recorded') toast.success(t('recordedNow', 'Recorded transaction.'));
                    }}
                  >
                    {t('payNowBtn', 'Record Now')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <motion.section
        className="kpi-strip"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      >
        <div className="kpi-card kpi-card-lead">
          <div className="kpi-header">
            <span>{t('netWorthLabel', 'Total Net Worth')}</span>
            <ShieldCheck size={16} strokeWidth={1.8} />
          </div>
          <div className="kpi-value tabular-nums">{fmt(netWorth)}</div>
          <div style={{ margin: '2px 0' }}>
            <CashflowSparklineSvg values={netSparkSeries} width={196} height={38} />
          </div>
          <div className="kpi-meta">
            <span className="runway-pill tabular-nums">
              <Flame size={12} strokeWidth={2} />
              {runway.monthsRunway > 0
                ? `${runway.monthsRunway} ${t('monthsRunwaySuffix', 'mo runway')}`
                : t('runwayLabel', 'Cash runway')}
            </span>
            <span className="delta-badge positive tabular-nums">
              {t('safeToSpendLabel', 'Safe / day')}: {fmt(safeToSpend.safeDailyAmount)}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span>{t('totalIncome', 'Total Income')}</span>
            <ArrowUpRight size={16} strokeWidth={1.8} />
          </div>
          <div className="kpi-value income tabular-nums">{fmt(summary.totalIncome)}</div>
          <div className="kpi-meta">
            <span className={`delta-badge ${momDelta.incomeDeltaPercent >= 0 ? 'positive' : 'negative'} tabular-nums`}>
              {momDelta.incomeDeltaPercent >= 0 ? '+' : ''}
              {momDelta.incomeDeltaPercent}% {t('vsLastMonth', 'vs prev mo')}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span>{t('totalExpenses', 'Total Expenses')}</span>
            <ArrowDownRight size={16} strokeWidth={1.8} />
          </div>
          <div className="kpi-value expense tabular-nums">{fmt(summary.totalExpenses)}</div>
          <div className="kpi-meta">
            <span className={`delta-badge ${momDelta.expenseDeltaPercent <= 0 ? 'positive' : 'negative'} tabular-nums`}>
              {momDelta.expenseDeltaPercent >= 0 ? '+' : ''}
              {momDelta.expenseDeltaPercent}% {t('vsLastMonth', 'vs prev mo')}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span>{t('netSavings', 'Net Savings')}</span>
            <Sparkles size={16} strokeWidth={1.8} />
          </div>
          <div className={`kpi-value tabular-nums ${summary.netSavings >= 0 ? 'income' : 'expense'}`}>
            {fmt(summary.netSavings)}
          </div>
          <div className="kpi-meta">
            <span>
              {t('highestSpendingCategory', 'Top Category')}: <strong>{summary.highestCategory}</strong>
            </span>
          </div>
        </div>
      </motion.section>

      <section className="card">
        <div className="health-card-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <HeartPulse size={17} strokeWidth={2} />
              <h2 className="card-title">{t('healthScoreTitle', 'Financial Health')}</h2>
              <span className="delta-badge positive">{health.grade}</span>
            </div>
            <div className="progress-track">
              <motion.div
                className={`progress-fill ${health.score < 40 ? 'danger' : health.score < 65 ? 'warning' : ''}`}
                initial={{ width: 0 }}
                animate={{ width: `${health.score}%` }}
                transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              />
            </div>
            <span className="info-text tabular-nums">
              {t('savingsRateLabel', 'Savings Rate')}: <strong>{health.savingsRatePercent}%</strong> ·{' '}
              {t('runwayLabel', 'Cash runway')}: <strong>{runway.monthsRunway} mo</strong>
            </span>
          </div>
          <HealthGaugeSvg score={health.score} size={84} />
        </div>
      </section>

      <section className="charts-row">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t('categoryDistribution', 'Category Distribution')}</h2>
            <span className="info-text">{t('clickSliceHint', 'Click slice to filter Ledger')}</span>
          </div>
          <CategoryDoughnutChart
            categoryExpenses={summary.categoryExpenses}
            currency={state.settings.currency}
            privacyMode={state.settings.privacyMode}
            darkMode={state.settings.darkMode}
            totalCaption={t('totalExpenseLabel', 'Expenses')}
            emptyText={t('noExpensesPeriod', 'No expenses recorded in this period.')}
            onSelectCategory={(cat) => onNavigate('ledger', cat)}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t('cashflowTrendTitle', '6-Month Cashflow')}</h2>
          </div>
          <CashflowSeriesChart
            kind="line"
            labels={trendSeries.labels}
            incomeSeries={trendSeries.incomeSeries}
            expenseSeries={trendSeries.expenseSeries}
            incomeLabel={t('incomeLabel', 'Income')}
            expenseLabel={t('expenseLabel', 'Expense')}
            currency={state.settings.currency}
            privacyMode={state.settings.privacyMode}
            darkMode={state.settings.darkMode}
            emptyText={t('noDataCharts', 'No cashflow data yet.')}
          />
        </div>
      </section>

      <section className="dashboard-two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t('smartInsights', 'Smart Insights')}</h2>
          </div>
          <div className="insights-list">
            {insights.length === 0 ? (
              <EmptyState
                variant="chart"
                title={t('noInsightsTitle', 'No alerts yet')}
                description={t('noInsightsDesc', 'Add transactions and monthly budgets to see spending pace and threshold insights.')}
              />
            ) : (
              insights.map((ins) => (
                <div key={ins.id} className={`insight-item ${ins.severity}`}>
                  {ins.severity === 'danger' || ins.severity === 'warning' ? (
                    <AlertTriangle size={17} strokeWidth={2} />
                  ) : (
                    <Info size={17} strokeWidth={2} />
                  )}
                  <div>
                    <div style={{ fontWeight: 600 }}>{ins.title}</div>
                    <div className="info-text">{ins.detail}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t('upcomingTitle', 'Upcoming Recurring')}</h2>
              {fixedBurn.activeCount > 0 && (
                <div className="info-text tabular-nums" style={{ marginTop: 2 }}>
                  {t('fixedBurnTitle', 'Subscriptions & Fixed Burn')}: <strong>{fmt(fixedBurn.monthlyFixedBurn)}/mo</strong> ({fmt(fixedBurn.annualizedBurn)}/yr)
                </div>
              )}
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('settings')}>
              {t('manageRulesBtn', 'Manage Rules')}
            </button>
          </div>
          <div className="upcoming-list">
            {upcomingItems.length === 0 ? (
              <p className="empty-state-inline">{t('noUpcomingText', 'No active recurring bills or income scheduled.')}</p>
            ) : (
              upcomingItems.map((item) => (
                <div key={item.id} className="upcoming-row">
                  <div>
                    <strong>{item.text}</strong>
                    <div className="info-text">
                      {item.nextDate} · {item.category}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`tabular-nums ${item.amount >= 0 ? 'income' : 'expense'}`} style={{ fontWeight: 700 }}>
                      {fmt(Math.abs(item.amount))}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        const status = recordRecurringNow(item.id, item.nextDate);
                        if (status === 'recorded') toast.success(t('recordedNow', 'Recorded transaction.'));
                      }}
                    >
                      {t('payNowBtn', 'Record Now')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

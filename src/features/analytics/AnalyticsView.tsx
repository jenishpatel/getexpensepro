import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import * as Tabs from '@radix-ui/react-tabs';
import { CalendarDays, Store, Tag } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { UiTooltip } from '../../components/ui/UiTooltip.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import {
  calculateMonthlyDailyHeatmap,
  calculatePeriodSummary,
  calculateTagSpend,
  calculateTopPayees,
  resolveTransactionType
} from '../../core/finance.ts';
import {
  addDaysLocal,
  addMonthsClamped,
  formatCurrency,
  getLocalDateString,
  getLocalMonthString,
  parseLocalDate
} from '../../core/formatters.ts';
import {
  CashflowSeriesChart,
  CategoryBarChart,
  CategoryDoughnutChart
} from '../../components/charts/FinanceCharts.tsx';
import { MonthStepper } from '../../components/ui/MonthStepper.tsx';

type AnalyticsSubtab = 'trends' | 'daily' | 'monthly' | 'yearly';

interface AnalyticsViewProps {
  onFilterLedgerByCategory: (category: string) => void;
  onFilterLedgerByTag: (tag: string) => void;
  onFilterLedgerByDate: (dateStr: string) => void;
  onFilterLedgerBySearch: (query: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  onFilterLedgerByCategory,
  onFilterLedgerByTag,
  onFilterLedgerByDate,
  onFilterLedgerBySearch
}) => {
  const { state } = useFinanceStore();
  const { t, intlLocale } = useI18n(state.settings.lang);

  const [subtab, setSubtab] = useState<AnalyticsSubtab>('trends');
  const [selectedMonth, setSelectedMonth] = useState(() => getLocalMonthString());
  const todayStr = getLocalDateString();

  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const chartData = useMemo(() => {
    const labels: string[] = [];
    const incomeSeries: number[] = [];
    const expenseSeries: number[] = [];
    const byDate = new Map<string, typeof state.transactions>();
    const byMonth = new Map<string, typeof state.transactions>();
    const byYear = new Map<string, typeof state.transactions>();

    state.transactions.forEach((tx) => {
      if (!tx.date) return;
      const mKey = tx.date.slice(0, 7);
      const yKey = tx.date.slice(0, 4);
      const dBucket = byDate.get(tx.date);
      if (dBucket) dBucket.push(tx); else byDate.set(tx.date, [tx]);
      const mBucket = byMonth.get(mKey);
      if (mBucket) mBucket.push(tx); else byMonth.set(mKey, [tx]);
      const yBucket = byYear.get(yKey);
      if (yBucket) yBucket.push(tx); else byYear.set(yKey, [tx]);
    });

    let scopedTransactions = state.transactions;

    if (subtab === 'daily') {
      scopedTransactions = byDate.get(todayStr) || [];
      for (let i = -6; i <= 0; i++) {
        const dStr = addDaysLocal(todayStr, i);
        const dObj = parseLocalDate(dStr);
        labels.push(dObj ? dObj.toLocaleDateString(intlLocale, { weekday: 'short', day: 'numeric' }) : dStr);
        const s = calculatePeriodSummary(byDate.get(dStr) || []);
        incomeSeries.push(s.totalIncome);
        expenseSeries.push(s.totalExpenses);
      }
    } else if (subtab === 'monthly' || subtab === 'trends') {
      scopedTransactions = byMonth.get(selectedMonth) || [];
      const countBack = subtab === 'trends' ? 11 : 5;
      for (let i = -countBack; i <= 0; i++) {
        const m = addMonthsClamped(`${selectedMonth}-01`, i).slice(0, 7);
        const [yy, mm] = m.split('-').map(Number);
        const d = new Date(yy, mm - 1, 1);
        labels.push(d.toLocaleDateString(intlLocale, { month: 'short', year: '2-digit' }));
        const s = calculatePeriodSummary(byMonth.get(m) || []);
        incomeSeries.push(s.totalIncome);
        expenseSeries.push(s.totalExpenses);
      }
    } else {
      const currentYear = Number(selectedMonth.slice(0, 4));
      scopedTransactions = byYear.get(String(currentYear)) || [];
      for (let y = currentYear - 3; y <= currentYear; y++) {
        const yKey = String(y);
        labels.push(yKey);
        const s = calculatePeriodSummary(byYear.get(yKey) || []);
        incomeSeries.push(s.totalIncome);
        expenseSeries.push(s.totalExpenses);
      }
    }

    const summary = calculatePeriodSummary(scopedTransactions);
    const txCount = scopedTransactions.filter((tx) => resolveTransactionType(tx) !== 'transfer').length;
    return { labels, incomeSeries, expenseSeries, summary, txCount };
  }, [state.transactions, subtab, selectedMonth, todayStr, intlLocale]);

  const heatmapCells = useMemo(
    () => calculateMonthlyDailyHeatmap(state.transactions, selectedMonth),
    [state.transactions, selectedMonth]
  );

  const firstWeekdayOffset = useMemo(() => {
    const d = parseLocalDate(`${selectedMonth}-01`);
    return d ? d.getDay() : 0;
  }, [selectedMonth]);

  const tagSpend = useMemo(() => calculateTagSpend(state.transactions), [state.transactions]);
  const maxTagSpend = tagSpend[0]?.amount || 1;
  const topPayees = useMemo(() => calculateTopPayees(state.transactions, 5), [state.transactions]);
  const maxPayeeSpend = topPayees[0]?.total || 1;

  return (
    <div className="view-container">
      <div className="toolbar-row">
        <Tabs.Root value={subtab} onValueChange={(v) => setSubtab(v as AnalyticsSubtab)}>
          <Tabs.List className="analytics-subtabs" aria-label={t('analyticsViews', 'Analytics views')}>
            {(['trends', 'daily', 'monthly', 'yearly'] as AnalyticsSubtab[]).map((tab) => {
              const active = subtab === tab;
              return (
                <Tabs.Trigger
                  key={tab}
                  value={tab}
                  className={`subtab-btn ${active ? 'active' : ''}`}
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-tab-pill"
                      className="segmented-pill-active"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  )}
                  {t(`analytics_${tab}`, tab.charAt(0).toUpperCase() + tab.slice(1))}
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>
        </Tabs.Root>

        <MonthStepper
          id="analytics-month"
          label={t('monthLabel', 'Month')}
          month={selectedMonth}
          onChange={setSelectedMonth}
        />
      </div>

      <section className="budget-summary-strip">
        <div className="kpi-card">
          <span className="kpi-header">{t('totalIncome', 'Total Income')}</span>
          <span className="kpi-value income tabular-nums">{fmt(chartData.summary.totalIncome)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-header">{t('totalExpenses', 'Total Expenses')}</span>
          <span className="kpi-value expense tabular-nums">{fmt(chartData.summary.totalExpenses)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-header">{t('entriesCountLabel', 'Entries')}</span>
          <span className="kpi-value tabular-nums">{chartData.txCount}</span>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">{t('cashflowSeriesTitle', 'Income vs Expense Series')}</h2>
        </div>
        <CashflowSeriesChart
          kind="bar"
          labels={chartData.labels}
          incomeSeries={chartData.incomeSeries}
          expenseSeries={chartData.expenseSeries}
          incomeLabel={t('incomeLabel', 'Income')}
          expenseLabel={t('expenseLabel', 'Expense')}
          currency={state.settings.currency}
          privacyMode={state.settings.privacyMode}
          darkMode={state.settings.darkMode}
          emptyText={t('noDataCharts', 'No cashflow data yet.')}
        />
      </section>

      <section className="charts-row">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t('categoryBarTitle', 'Top Categories')}</h2>
          </div>
          <CategoryBarChart
            categoryExpenses={chartData.summary.categoryExpenses}
            currency={state.settings.currency}
            privacyMode={state.settings.privacyMode}
            darkMode={state.settings.darkMode}
            datasetLabel={t('totalExpenseLabel', 'Expenses')}
            emptyText={t('noExpensesPeriod', 'No expenses recorded in this period.')}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t('expenseBreakdownTitle', 'Expense Breakdown')}</h2>
            <span className="info-text">{t('clickSliceHint', 'Click slice to filter Ledger')}</span>
          </div>
          <CategoryDoughnutChart
            categoryExpenses={chartData.summary.categoryExpenses}
            currency={state.settings.currency}
            privacyMode={state.settings.privacyMode}
            darkMode={state.settings.darkMode}
            totalCaption={t('totalExpenseLabel', 'Expenses')}
            emptyText={t('noExpensesPeriod', 'No expenses recorded in this period.')}
            onSelectCategory={onFilterLedgerByCategory}
          />
        </div>
      </section>

      <section className="charts-row">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarDays size={17} strokeWidth={1.9} />
              <span>{t('heatmapTitle', 'Daily Spending Heatmap')}</span>
            </h2>
            <div className="heatmap-legend">
              <span>{t('lessLabel', 'Less')}</span>
              {(['0', '1', '2', '3', '4'] as const).map((lvl) => (
                <span key={lvl} className="heatmap-swatch" style={{ backgroundColor: `var(--heatmap-${lvl})` }} />
              ))}
              <span>{t('moreLabel', 'More')}</span>
            </div>
          </div>

          <div className="heatmap-grid" aria-label={t('heatmapTitle', 'Daily Spending Heatmap')}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
              <div key={wd} className="heatmap-weekday">
                {wd}
              </div>
            ))}
            {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
              <div key={`sp-${idx}`} className="heatmap-cell spacer" aria-hidden="true" />
            ))}
            {heatmapCells.map((cell) => {
              const btn = (
                <button
                  key={cell.date}
                  type="button"
                  className="heatmap-cell heatmap-cell-btn"
                  data-level={cell.level}
                  disabled={cell.amount === 0}
                  onClick={() => onFilterLedgerByDate(cell.date)}
                  aria-label={`${cell.date}: ${fmt(cell.amount)}`}
                >
                  <span className="tabular-nums" style={{ fontWeight: 700 }}>
                    {cell.day}
                  </span>
                  {cell.amount > 0 && (
                    <span className="heatmap-cell-amt tabular-nums" style={{ fontSize: '0.68rem', opacity: 0.9 }}>
                      {fmt(cell.amount)}
                    </span>
                  )}
                </button>
              );

              if (cell.amount === 0) return btn;

              return (
                <UiTooltip key={cell.date} side="top" content={`${cell.date} · ${fmt(cell.amount)}`}>
                  {btn}
                </UiTooltip>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag size={17} strokeWidth={1.9} />
              <span>{t('topTagsTitle', 'Spending by Tag')}</span>
            </h2>
          </div>

          {tagSpend.length === 0 ? (
            <p className="empty-state-inline">
              {t('noTagSpendText', 'Add #tags like #travel or #weekly to expenses to see tag totals here.')}
            </p>
          ) : (
            <div className="tag-breakdown-list">
              {tagSpend.map((row) => (
                <div key={row.tag} className="tag-breakdown-row">
                  <div className="tag-breakdown-meta">
                    <button
                      type="button"
                      className="tag-pill clickable"
                      onClick={() => onFilterLedgerByTag(row.tag)}
                    >
                      #{row.tag} ({row.count})
                    </button>
                    <strong className="tabular-nums">{fmt(row.amount)}</strong>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(4, Math.round((row.amount / maxTagSpend) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Store size={17} strokeWidth={1.9} />
            <span>{t('topPayeesTitle', 'Top Merchants & Payees')}</span>
          </h2>
        </div>

        {topPayees.length === 0 ? (
          <p className="empty-state-inline">{t('noExpensesPeriod', 'No expenses recorded in this period.')}</p>
        ) : (
          <div className="tag-breakdown-list">
            {topPayees.map((payee) => (
              <div key={payee.name} className="tag-breakdown-row">
                <div className="tag-breakdown-meta">
                  <button
                    type="button"
                    className="tag-pill clickable"
                    onClick={() => onFilterLedgerBySearch(payee.name)}
                  >
                    {payee.name} ({payee.count})
                  </button>
                  <strong className="tabular-nums">{fmt(payee.total)}</strong>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.max(4, Math.round((payee.total / maxPayeeSpend) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

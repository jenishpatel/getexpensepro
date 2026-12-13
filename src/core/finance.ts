import type {
  Account,
  AutoCategoryRule,
  Budget,
  LedgerFilterOptions,
  RecurringRule,
  SavingsGoal,
  SmartInsight,
  Transaction,
  TransactionType
} from '../types/finance.ts';
import { addDaysLocal, addMonthsClamped, formatCurrency, getPayCycleBounds, parseLocalDate } from './formatters.ts';
import { getOccurrenceDate } from './recurrence.ts';

function isTxInBillingPeriod(date: string, monthStr: string, payCycleStartDay = 1): boolean {
  if (!date) return false;
  if ((payCycleStartDay || 1) <= 1) return date.startsWith(monthStr);
  const { startDate, endDate } = getPayCycleBounds(monthStr, payCycleStartDay);
  return date >= startDate && date <= endDate;
}

export function resolveTransactionType(tx: Pick<Transaction, 'type' | 'amount'>): TransactionType {
  if (tx.type === 'transfer' || tx.type === 'income' || tx.type === 'expense') {
    return tx.type;
  }
  return Number(tx.amount) < 0 ? 'expense' : 'income';
}

/**
 * Returns effective expense amount after subtracting any friend/shared IOU owed portion.
 */
function effectiveExpenseAbs(tx: Transaction): number {
  const abs = Math.abs(Number(tx.amount) || 0);
  if (tx.iou && Number(tx.iou.owedAmount) > 0) {
    return Math.max(0, abs - Math.abs(Number(tx.iou.owedAmount) || 0));
  }
  return abs;
}

/**
 * Invokes `cb(category, amount)` across either explicit split allocations or the single category.
 */
function forEachCategoryShare(tx: Transaction, cb: (category: string, amount: number) => void): void {
  const abs = Math.abs(Number(tx.amount) || 0);
  const netAbs = effectiveExpenseAbs(tx);
  const scale = abs > 0 ? netAbs / abs : 1;
  if (Array.isArray(tx.splits) && tx.splits.length > 0) {
    tx.splits.forEach((s) => {
      const share = Math.abs(Number(s.amount) || 0) * scale;
      if (share > 0) cb(s.category || tx.category || 'Other', Math.round(share * 100) / 100);
    });
    return;
  }
  if (netAbs > 0) {
    cb(tx.category || 'Other', netAbs);
  }
}

export function calculatePeriodSummary(transactions: Transaction[]) {
  let totalIncome = 0;
  let totalExpenses = 0;
  const categoryExpenses: Record<string, number> = {};

  transactions.forEach((t) => {
    const type = resolveTransactionType(t);
    if (type === 'transfer') return;
    const abs = Math.abs(Number(t.amount) || 0);
    if (type === 'income') {
      totalIncome += abs;
    } else {
      const netExp = effectiveExpenseAbs(t);
      totalExpenses += netExp;
      forEachCategoryShare(t, (cat, share) => {
        categoryExpenses[cat] = (categoryExpenses[cat] || 0) + share;
      });
    }
  });

  let highestCategory = 'N/A';
  let maxCatSpend = 0;
  for (const [cat, val] of Object.entries(categoryExpenses)) {
    if (val > maxCatSpend) {
      maxCatSpend = val;
      highestCategory = cat;
    }
  }

  return {
    totalIncome,
    totalExpenses,
    netSavings: totalIncome - totalExpenses,
    highestCategory,
    highestCategoryAmount: maxCatSpend,
    categoryExpenses
  };
}

export function calculateMoMDelta(transactions: Transaction[], monthStr: string, payCycleStartDay = 1) {
  const prevMonthStr = addMonthsClamped(`${monthStr}-01`, -1).slice(0, 7);
  const curr = calculatePeriodSummary(transactions.filter((t) => isTxInBillingPeriod(t.date, monthStr, payCycleStartDay)));
  const prev = calculatePeriodSummary(transactions.filter((t) => isTxInBillingPeriod(t.date, prevMonthStr, payCycleStartDay)));

  const calcPct = (c: number, p: number) => {
    if (p === 0) return c > 0 ? 100 : 0;
    return Math.round(((c - p) / p) * 100);
  };

  return {
    month: monthStr,
    previousMonth: prevMonthStr,
    currentIncome: curr.totalIncome,
    previousIncome: prev.totalIncome,
    incomeDeltaPercent: calcPct(curr.totalIncome, prev.totalIncome),
    currentExpenses: curr.totalExpenses,
    previousExpenses: prev.totalExpenses,
    expenseDeltaPercent: calcPct(curr.totalExpenses, prev.totalExpenses)
  };
}

export function calculateAccountBalances(accounts: Account[], transactions: Transaction[]): Map<string, number> {
  const balances = new Map<string, number>();
  accounts.forEach((acc) => {
    balances.set(acc.id, Number(acc.openingBalance) || 0);
  });

  const fallbackId = accounts[0]?.id;
  transactions.forEach((t) => {
    const type = resolveTransactionType(t);
    const abs = Math.abs(Number(t.amount) || 0);
    const fromId = balances.has(t.accountId) ? t.accountId : fallbackId;
    if (!fromId) return;

    if (type === 'income') {
      balances.set(fromId, (balances.get(fromId) ?? 0) + abs);
    } else if (type === 'expense') {
      const reimbursed = t.iou?.settled && Number(t.iou.owedAmount) > 0
        ? Math.min(abs, Math.abs(Number(t.iou.owedAmount) || 0))
        : 0;
      balances.set(fromId, (balances.get(fromId) ?? 0) - abs + reimbursed);
    } else if (type === 'transfer') {
      const toId = t.toAccountId && balances.has(t.toAccountId) ? t.toAccountId : undefined;
      if (!toId || toId !== fromId) {
        balances.set(fromId, (balances.get(fromId) ?? 0) - abs);
        if (toId) {
          balances.set(toId, (balances.get(toId) ?? 0) + abs);
        }
      }
    }
  });

  return balances;
}

export function calculateBudgetProgress(budget: Budget, transactions: Transaction[], payCycleStartDay = 1) {
  let spent = 0;
  transactions.forEach((t) => {
    if (resolveTransactionType(t) !== 'expense' || !isTxInBillingPeriod(t.date, budget.month, payCycleStartDay)) return;
    forEachCategoryShare(t, (cat, share) => {
      if (cat === budget.category) spent += share;
    });
  });

  const limit = Number(budget.limit) || 0;
  const remaining = limit - spent;
  const rawPct = limit > 0 ? (spent / limit) * 100 : 0;

  let status: 'healthy' | 'warning' | 'exceeded' = 'healthy';
  let progressClass = 'progress-green';
  if (rawPct >= 100) {
    status = 'exceeded';
    progressClass = 'progress-red';
  } else if (rawPct >= 80) {
    status = 'warning';
    progressClass = 'progress-yellow';
  }

  return {
    spent,
    remaining,
    rawPercentage: rawPct,
    clampedPercentage: Math.min(100, rawPct),
    status,
    progressClass
  };
}

export function generateSmartInsights(
  transactions: Transaction[],
  budgets: Budget[],
  monthStr: string,
  currency: string = 'INR',
  hidden: boolean = false,
  tr: (key: string, fallback: string) => string = (_k, fb) => fb,
  payCycleStartDay = 1
): SmartInsight[] {
  const insights: SmartInsight[] = [];
  const monthBudgets = budgets.filter((b) => b.month === monthStr);

  monthBudgets.forEach((b) => {
    const effectiveLimit = calculateEffectiveBudgetLimit(b, budgets, transactions, payCycleStartDay);
    const prog = calculateBudgetProgress({ ...b, limit: effectiveLimit }, transactions, payCycleStartDay);
    if (prog.status === 'exceeded') {
      insights.push({
        id: `budget-exceeded-${b.category}`,
        severity: 'danger',
        title: `${b.category} ${tr('insightBudgetExceeded', 'budget exceeded')}`,
        detail: `${tr('spent', 'Spent')} ${formatCurrency(prog.spent, currency, hidden)} / ${formatCurrency(effectiveLimit, currency, hidden)} (${Math.round(prog.rawPercentage)}%).`
      });
    } else if (prog.status === 'warning') {
      insights.push({
        id: `budget-warning-${b.category}`,
        severity: 'warning',
        title: `${b.category} ${tr('insightBudgetNearing', 'nearing limit')}`,
        detail: `${Math.round(prog.rawPercentage)}% ${tr('used', 'used')} · ${formatCurrency(prog.remaining, currency, hidden)} ${tr('remainingWord', 'remaining')}.`
      });
    }
  });

  const mom = calculateMoMDelta(transactions, monthStr, payCycleStartDay);
  if (mom.previousExpenses > 0 || mom.currentExpenses > 0) {
    const dirWord = mom.expenseDeltaPercent > 0
      ? tr('higherWord', 'higher')
      : mom.expenseDeltaPercent < 0
        ? tr('lowerWord', 'lower')
        : '';
    const severity = mom.expenseDeltaPercent > 15 ? 'warning' : 'info';
    insights.push({
      id: 'mom-expense',
      severity,
      title: dirWord === ''
        ? tr('insightSpendingSteady', 'Spending steady vs last month')
        : `${tr('insightSpendingPrefix', 'Spending')} ${Math.abs(mom.expenseDeltaPercent)}% ${dirWord} ${tr('insightVsLastMonth', 'than last month')}`,
      detail: `${formatCurrency(mom.currentExpenses, currency, hidden)} ${tr('insightThisMonthVs', 'this month vs')} ${formatCurrency(mom.previousExpenses, currency, hidden)} ${tr('insightLastMonth', 'last month')}.`
    });
  }

  const monthSummary = calculatePeriodSummary(transactions.filter((t) => isTxInBillingPeriod(t.date, monthStr, payCycleStartDay)));
  if (monthSummary.highestCategory !== 'N/A' && monthSummary.totalExpenses > 0) {
    const share = Math.round((monthSummary.highestCategoryAmount / monthSummary.totalExpenses) * 100);
    insights.push({
      id: 'top-category',
      severity: 'info',
      title: `${tr('topCategory', 'Top category')}: ${monthSummary.highestCategory}`,
      detail: `${share}% ${tr('insightOfSpend', "of this month's spending")} (${formatCurrency(monthSummary.highestCategoryAmount, currency, hidden)}).`
    });
  }

  return insights;
}

export function filterAndSortTransactions(transactions: Transaction[], options: LedgerFilterOptions = {}): Transaction[] {
  const {
    period = 'all',
    todayStr = '',
    startDate = '',
    endDate = '',
    type = 'all',
    category = 'all',
    accountId = 'all',
    tag = 'all',
    search = '',
    sortBy = 'date-desc'
  } = options;

  const currentMonth = todayStr.slice(0, 7);
  const currentYear = todayStr.slice(0, 4);
  const lastMonth = todayStr ? addMonthsClamped(`${currentMonth}-01`, -1).slice(0, 7) : '';

  const result = transactions.filter((t) => {
    if (period === 'today' && todayStr && t.date !== todayStr) return false;
    if (period === 'thisMonth' && currentMonth && !t.date.startsWith(currentMonth)) return false;
    if (period === 'lastMonth' && lastMonth && !t.date.startsWith(lastMonth)) return false;
    if (period === 'thisYear' && currentYear && !t.date.startsWith(currentYear)) return false;
    if (period === 'custom') {
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
    }

    const resolvedType = resolveTransactionType(t);
    if (type !== 'all' && resolvedType !== type) return false;
    if (category !== 'all') {
      const matchesPrimary = t.category === category;
      const matchesSplit = Array.isArray(t.splits) && t.splits.some((s) => s.category === category);
      if (!matchesPrimary && !matchesSplit) return false;
    }
    if (accountId !== 'all' && t.accountId !== accountId && t.toAccountId !== accountId) return false;
    if (tag !== 'all') {
      const targetTag = tag.toLowerCase();
      if (!Array.isArray(t.tags) || !t.tags.includes(targetTag)) return false;
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const qNoHash = q.startsWith('#') ? q.slice(1) : q;
      const matches =
        (t.text || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q) ||
        (Array.isArray(t.splits) && t.splits.some((s) => s.category.toLowerCase().includes(q))) ||
        (Array.isArray(t.tags) && t.tags.some((tg) => tg.includes(qNoHash))) ||
        Math.abs(Number(t.amount) || 0).toFixed(2).includes(q);
      if (!matches) return false;
    }

    return true;
  });

  return [...result].sort((a, b) => {
    if (sortBy === 'date-asc') return a.date.localeCompare(b.date) || a.id - b.id;
    if (sortBy === 'amount-desc') return Math.abs(b.amount) - Math.abs(a.amount);
    if (sortBy === 'amount-asc') return Math.abs(a.amount) - Math.abs(b.amount);
    return b.date.localeCompare(a.date) || b.id - a.id;
  });
}

export function calculateTotalNetWorth(accounts: Account[], transactions: Transaction[]): number {
  const balances = calculateAccountBalances(accounts, transactions);
  let total = 0;
  for (const val of balances.values()) {
    total += val;
  }
  return total;
}

export function calculateAccountPeriodFlow(transactions: Transaction[], monthStr: string): Map<string, { inflow: number; outflow: number }> {
  const flow = new Map<string, { inflow: number; outflow: number }>();
  const ensure = (id: string) => {
    if (!flow.has(id)) flow.set(id, { inflow: 0, outflow: 0 });
    return flow.get(id)!;
  };

  transactions.forEach((t) => {
    if (!t.date || !t.date.startsWith(monthStr)) return;
    const type = resolveTransactionType(t);
    const abs = Math.abs(Number(t.amount) || 0);
    if (type === 'income' && t.accountId) {
      ensure(t.accountId).inflow += abs;
    } else if (type === 'expense' && t.accountId) {
      ensure(t.accountId).outflow += abs;
      if (t.iou?.settled && Number(t.iou.owedAmount) > 0) {
        ensure(t.accountId).inflow += Math.min(abs, Math.abs(Number(t.iou.owedAmount) || 0));
      }
    } else if (type === 'transfer') {
      if (t.accountId && t.toAccountId && t.accountId === t.toAccountId) return;
      if (t.accountId) ensure(t.accountId).outflow += abs;
      if (t.toAccountId) ensure(t.toAccountId).inflow += abs;
    }
  });

  return flow;
}

export function getUpcomingRecurringItems(
  templates: RecurringRule[],
  todayStr: string,
  limit = 4,
  existingTransactions: Transaction[] = []
) {
  const todayDate = parseLocalDate(todayStr);
  if (!todayDate) return [];

  const existingKeys = new Set(
    existingTransactions
      .filter((t) => t.recurrentParentId != null)
      .map((t) => `${t.recurrentParentId}::${t.date}`)
  );

  const upcoming: Array<RecurringRule & { nextDate: string; daysUntil: number }> = [];
  templates.forEach((tpl) => {
    if (tpl.paused) return;
    const anchor = tpl.date;
    const endDate = tpl.recurrenceEndDate;
    if (!parseLocalDate(anchor) || (endDate && endDate < todayStr)) return;

    let step = 0;
    let nextDate: string | null = null;
    while (step < 1000) {
      const candidate = getOccurrenceDate(anchor, tpl.recurrence, step);
      if (!candidate) break;
      if (endDate && candidate > endDate) break;
      if (candidate >= todayStr && !existingKeys.has(`${tpl.id}::${candidate}`)) {
        nextDate = candidate;
        break;
      }
      step++;
    }

    if (nextDate) {
      const nextObj = parseLocalDate(nextDate)!;
      const daysUntil = Math.round((nextObj.getTime() - todayDate.getTime()) / 86400000);
      upcoming.push({ ...tpl, nextDate, daysUntil });
    }
  });

  return upcoming.sort((a, b) => a.nextDate.localeCompare(b.nextDate)).slice(0, limit);
}

export function calculateBudgetPace(budget: Budget, transactions: Transaction[], todayStr: string, payCycleStartDay = 1) {
  const prog = calculateBudgetProgress(budget, transactions, payCycleStartDay);
  const currentMonth = todayStr.slice(0, 7);
  const [year, month] = budget.month.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();

  let daysRemaining = 0;
  if (budget.month === currentMonth) {
    const dayOfMonth = Number(todayStr.slice(8, 10));
    daysRemaining = Math.max(1, daysInMonth - dayOfMonth + 1);
  } else if (budget.month > currentMonth) {
    daysRemaining = daysInMonth;
  }

  const dailyAllowance = daysRemaining > 0 && prog.remaining > 0 ? prog.remaining / daysRemaining : 0;

  let paceState: 'on-track' | 'watch' | 'exceeded' = 'on-track';
  if (prog.status === 'exceeded') {
    paceState = 'exceeded';
  } else if (budget.month === currentMonth) {
    const elapsedFraction = Number(todayStr.slice(8, 10)) / daysInMonth;
    const spentFraction = budget.limit > 0 ? prog.spent / budget.limit : 0;
    if (spentFraction > elapsedFraction + 0.12 || prog.status === 'warning') {
      paceState = 'watch';
    }
  }

  return { ...prog, daysRemaining, dailyAllowance, paceState };
}

export function calculateGoalMonthlyPace(goal: SavingsGoal, todayStr: string) {
  const target = Math.max(0, Number(goal.targetAmount) || 0);
  const saved = Math.max(0, Number(goal.savedAmount) || 0);
  const remaining = Math.max(0, target - saved);

  if (!goal.targetDate || remaining === 0) {
    return { remaining, monthsRemaining: 0, monthlyNeeded: 0 };
  }

  const today = parseLocalDate(todayStr);
  const targetDate = parseLocalDate(goal.targetDate);
  if (!today || !targetDate || targetDate <= today) {
    return { remaining, monthsRemaining: 0, monthlyNeeded: remaining };
  }

  const monthsDiff =
    (targetDate.getFullYear() - today.getFullYear()) * 12 +
    (targetDate.getMonth() - today.getMonth()) +
    (targetDate.getDate() >= today.getDate() ? 0 : -1);
  const monthsRemaining = Math.max(1, monthsDiff);

  return { remaining, monthsRemaining, monthlyNeeded: remaining / monthsRemaining };
}

export function groupTransactionsByDate(transactions: Transaction[], todayStr: string) {
  const yesterdayStr = addDaysLocal(todayStr, -1);
  const map = new Map<string, { date: string; label: string; items: Transaction[]; netAmount: number }>();

  transactions.forEach((tx) => {
    const key = tx.date || 'Unknown';
    if (!map.has(key)) {
      let label = key;
      if (key === todayStr) label = 'Today';
      else if (key === yesterdayStr) label = 'Yesterday';
      else {
        const d = parseLocalDate(key);
        if (d) {
          label = d.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: d.getFullYear() === Number(todayStr.slice(0, 4)) ? undefined : 'numeric'
          });
        }
      }
      map.set(key, { date: key, label, items: [], netAmount: 0 });
    }
    const group = map.get(key)!;
    group.items.push(tx);
    const type = resolveTransactionType(tx);
    if (type === 'income') group.netAmount += Math.abs(Number(tx.amount) || 0);
    else if (type === 'expense') group.netAmount -= Math.abs(Number(tx.amount) || 0);
  });

  return [...map.values()];
}

export function copyBudgetsFromMonth(budgets: Budget[], sourceMonth: string, targetMonth: string, idGen: () => number): Budget[] {
  if (!sourceMonth || !targetMonth || sourceMonth === targetMonth) return [];
  const existingCats = new Set(budgets.filter((b) => b.month === targetMonth).map((b) => b.category));
  return budgets
    .filter((b) => b.month === sourceMonth && !existingCats.has(b.category))
    .map((b) => ({
      id: idGen(),
      category: b.category,
      limit: Number(b.limit),
      month: targetMonth,
      rollover: Boolean(b.rollover)
    }));
}

export function buildGoalContribution({
  goal,
  accountId = '',
  amount,
  dateStr,
  txId
}: {
  goal: SavingsGoal;
  accountId?: string;
  amount: number;
  dateStr: string;
  txId: number;
}) {
  const numericAmount = Number(amount);
  if (!goal || !Number.isFinite(numericAmount) || numericAmount <= 0) return null;

  const updatedGoal: SavingsGoal = {
    ...goal,
    savedAmount: Number(goal.savedAmount || 0) + numericAmount
  };

  const transaction: Transaction | null = accountId
    ? {
        id: txId,
        text: `Goal: ${goal.name}`,
        amount: numericAmount,
        type: 'transfer',
        date: dateStr,
        category: 'Transfer',
        accountId,
        goalId: goal.id,
        goalName: goal.name,
        notes: `Savings contribution to ${goal.name}`
      }
    : null;

  return { updatedGoal, transaction };
}

export function applyBulkTransactionUpdate(
  transactions: Transaction[],
  ids: number[],
  patch: { category?: string; accountId?: string } = {}
): Transaction[] {
  const idSet = new Set(ids);
  return transactions.map((tx) => {
    if (!idSet.has(tx.id)) return tx;
    const type = resolveTransactionType(tx);
    const next: Transaction = { ...tx };
    if (patch.category && type !== 'transfer') {
      next.category = patch.category;
      delete next.splits;
    }
    if (patch.accountId) {
      if (type === 'transfer' && next.toAccountId === patch.accountId && tx.accountId) {
        next.toAccountId = tx.accountId;
      }
      next.accountId = patch.accountId;
    }
    return next;
  });
}

export function buildDuplicatedTransaction(tx: Transaction | undefined, newId: number, dateStr: string): Transaction | null {
  if (!tx) return null;
  const { recurrentParentId: _ignored, ...rest } = tx;
  return {
    ...rest,
    id: newId,
    date: dateStr
  };
}

export function getQuickEntryPresets(transactions: Transaction[], limit = 4) {
  const map = new Map<string, { text: string; category: string; type: TransactionType; amount: number; accountId: string; count: number; lastDate: string }>();
  transactions.forEach((tx) => {
    const type = resolveTransactionType(tx);
    if (type === 'transfer') return;
    const label = String(tx.text || '').trim();
    if (!label) return;
    const key = `${type}::${label.toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.count++;
      if ((tx.date || '') >= existing.lastDate) {
        existing.lastDate = tx.date || '';
        existing.amount = Math.abs(Number(tx.amount) || 0);
        existing.category = tx.category || existing.category;
        existing.accountId = tx.accountId || existing.accountId;
      }
    } else {
      map.set(key, {
        text: label,
        category: tx.category || 'Other',
        type,
        amount: Math.abs(Number(tx.amount) || 0),
        accountId: tx.accountId || '',
        count: 1,
        lastDate: tx.date || ''
      });
    }
  });

  return [...map.values()]
    .sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate))
    .slice(0, limit)
    .map(({ text, category, type, amount, accountId }) => ({ text, category, type, amount, accountId }));
}

export function calculateMonthlyBudgetTotals(
  budgets: Budget[],
  transactions: Transaction[],
  monthStr: string,
  payCycleStartDay = 1
) {
  const monthBudgets = budgets.filter((b) => b.month === monthStr);
  let totalLimit = 0;
  let totalSpent = 0;

  monthBudgets.forEach((b) => {
    const effectiveLimit = calculateEffectiveBudgetLimit(b, budgets, transactions, payCycleStartDay);
    const prog = calculateBudgetProgress({ ...b, limit: effectiveLimit }, transactions, payCycleStartDay);
    totalLimit += effectiveLimit;
    totalSpent += prog.spent;
  });

  const totalRemaining = totalLimit - totalSpent;
  const rawPercentage = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;
  let progressClass = 'progress-green';
  if (rawPercentage >= 100) progressClass = 'progress-red';
  else if (rawPercentage >= 80) progressClass = 'progress-yellow';

  return {
    count: monthBudgets.length,
    totalLimit,
    totalSpent,
    totalRemaining,
    rawPercentage,
    clampedPercentage: Math.min(100, rawPercentage),
    progressClass
  };
}

export function getDueBillAlerts(
  templates: RecurringRule[],
  todayStr: string,
  existingTransactions: Transaction[] = [],
  withinDays = 3
) {
  return getUpcomingRecurringItems(templates, todayStr, 10, existingTransactions).filter((item) => item.daysUntil <= withinDays);
}

/**
 * Aggregates expense volume and entry count per #tag.
 */
export function calculateTagSpend(transactions: Transaction[]): Array<{ tag: string; amount: number; count: number }> {
  const map = new Map<string, { amount: number; count: number }>();
  transactions.forEach((tx) => {
    if (resolveTransactionType(tx) !== 'expense' || !Array.isArray(tx.tags) || tx.tags.length === 0) return;
    const abs = Math.abs(Number(tx.amount) || 0);
    tx.tags.forEach((tag) => {
      const curr = map.get(tag) || { amount: 0, count: 0 };
      curr.amount += abs;
      curr.count++;
      map.set(tag, curr);
    });
  });
  return [...map.entries()]
    .map(([tag, info]) => ({ tag, ...info }))
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Builds day-by-day spending intensity (0..4) for a YYYY-MM month calendar heatmap.
 */
export function calculateMonthlyDailyHeatmap(
  transactions: Transaction[],
  monthStr: string
): Array<{ date: string; day: number; amount: number; level: 0 | 1 | 2 | 3 | 4 }> {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return [];
  const daysInMonth = new Date(y, m, 0).getDate();
  const spendByDate = new Map<string, number>();

  transactions.forEach((tx) => {
    if (!tx.date?.startsWith(monthStr) || resolveTransactionType(tx) !== 'expense') return;
    const abs = Math.abs(Number(tx.amount) || 0);
    spendByDate.set(tx.date, (spendByDate.get(tx.date) || 0) + abs);
  });

  let maxSpend = 0;
  for (const val of spendByDate.values()) {
    if (val > maxSpend) maxSpend = val;
  }

  const cells: Array<{ date: string; day: number; amount: number; level: 0 | 1 | 2 | 3 | 4 }> = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${monthStr}-${String(d).padStart(2, '0')}`;
    const amount = spendByDate.get(date) || 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (amount > 0 && maxSpend > 0) {
      const ratio = amount / maxSpend;
      if (ratio >= 0.75) level = 4;
      else if (ratio >= 0.45) level = 3;
      else if (ratio >= 0.2) level = 2;
      else level = 1;
    }
    cells.push({ date, day: d, amount, level });
  }
  return cells;
}

/**
 * Estimates cash runway in months from liquid non-card balances and monthly expense average.
 */
export function calculateEmergencyRunway(accounts: Account[], transactions: Transaction[]) {
  const balances = calculateAccountBalances(accounts, transactions);
  let liquidBalance = 0;
  accounts.forEach((acc) => {
    if (acc.type !== 'card') {
      liquidBalance += balances.get(acc.id) ?? 0;
    }
  });

  const monthlyTotals = new Map<string, number>();
  transactions.forEach((tx) => {
    if (resolveTransactionType(tx) !== 'expense' || !tx.date || tx.date.length < 7) return;
    const month = tx.date.slice(0, 7);
    monthlyTotals.set(month, (monthlyTotals.get(month) || 0) + Math.abs(Number(tx.amount) || 0));
  });

  const monthValues = [...monthlyTotals.values()];
  const avgMonthlySpend = monthValues.length > 0
    ? monthValues.reduce((a, b) => a + b, 0) / monthValues.length
    : 0;

  const monthsRunway = avgMonthlySpend > 0 && liquidBalance > 0
    ? Math.round((liquidBalance / avgMonthlySpend) * 10) / 10
    : 0;

  return { liquidBalance, avgMonthlySpend, monthsRunway };
}

/**
 * Computes a 0-100 Financial Health Score from monthly savings rate (40 pts),
 * liquid cash runway (30 pts), and budget adherence (30 pts).
 */
export function calculateFinancialHealthScore(
  summary: ReturnType<typeof calculatePeriodSummary>,
  monthsRunway: number,
  budgets: Budget[],
  transactions: Transaction[],
  monthStr: string,
  payCycleStartDay = 1
): { score: number; savingsRatePercent: number; grade: 'Excellent' | 'Strong' | 'Fair' | 'Needs Attention' } {
  const savingsRatePercent =
    summary.totalIncome > 0
      ? Math.round(((summary.totalIncome - summary.totalExpenses) / summary.totalIncome) * 100)
      : 0;

  const savingsPts =
    savingsRatePercent <= 0 ? 0 : Math.min(40, Math.round((savingsRatePercent / 30) * 40));
  const runwayPts = monthsRunway <= 0 ? 0 : Math.min(30, Math.round((monthsRunway / 6) * 30));

  const monthBudgets = budgets.filter((b) => b.month === monthStr);
  let budgetPts = 15;
  if (monthBudgets.length > 0) {
    const withinCount = monthBudgets.filter(
      (b) => calculateBudgetProgress(b, transactions, payCycleStartDay).status !== 'exceeded'
    ).length;
    budgetPts = Math.round((withinCount / monthBudgets.length) * 30);
  }

  const score = Math.max(0, Math.min(100, savingsPts + runwayPts + budgetPts));
  let grade: 'Excellent' | 'Strong' | 'Fair' | 'Needs Attention' = 'Needs Attention';
  if (score >= 80) grade = 'Excellent';
  else if (score >= 60) grade = 'Strong';
  else if (score >= 40) grade = 'Fair';

  return { score, savingsRatePercent, grade };
}

/**
 * Ranks top payees / merchant descriptions by total expense spend.
 */
export function calculateTopPayees(
  transactions: Transaction[],
  limit = 5
): Array<{ name: string; total: number; count: number }> {
  const map = new Map<string, { name: string; total: number; count: number }>();
  transactions.forEach((tx) => {
    if (resolveTransactionType(tx) !== 'expense') return;
    const clean = (tx.text || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    const abs = Math.abs(Number(tx.amount) || 0);
    const curr = map.get(key) || { name: clean, total: 0, count: 0 };
    curr.total += abs;
    curr.count++;
    map.set(key, curr);
  });
  return [...map.values()].sort((a, b) => b.total - a.total || b.count - a.count).slice(0, limit);
}

/**
 * Calculates required monthly SIP investment for a target corpus over N months.
 */
export function calculateSipProjection(targetAmount: number, annualReturnPct: number, months: number) {
  const target = Math.max(0, Number(targetAmount) || 0);
  const n = Math.max(1, Math.round(Number(months) || 1));
  const r = Math.max(0, Number(annualReturnPct) || 0) / 12 / 100;
  if (r === 0) {
    return { monthlyInvestment: target / n, totalInvested: target, estimatedGain: 0 };
  }
  const factor = ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  const monthlyInvestment = target / factor;
  const totalInvested = monthlyInvestment * n;
  return {
    monthlyInvestment,
    totalInvested,
    estimatedGain: Math.max(0, target - totalInvested)
  };
}

/**
 * Calculates fixed monthly loan EMI, total interest, and total payable.
 */
export function calculateLoanEmi(principal: number, annualRatePct: number, months: number) {
  const p = Math.max(0, Number(principal) || 0);
  const n = Math.max(1, Math.round(Number(months) || 1));
  const r = Math.max(0, Number(annualRatePct) || 0) / 12 / 100;
  if (r === 0) {
    return { emi: p / n, totalPayment: p, totalInterest: 0 };
  }
  const pow = Math.pow(1 + r, n);
  const emi = (p * r * pow) / (pow - 1);
  const totalPayment = emi * n;
  return { emi, totalPayment, totalInterest: Math.max(0, totalPayment - p) };
}

/**
 * Matches a transaction description against ordered user auto-categorization rules.
 */
export function matchAutoCategoryRule(
  description: string,
  rules: AutoCategoryRule[] = []
): AutoCategoryRule | null {
  const q = String(description ?? '').trim().toLowerCase();
  if (!q) return null;
  for (const rule of rules) {
    const kw = String(rule.keyword ?? '').trim().toLowerCase();
    if (kw && q.includes(kw)) return rule;
  }
  return null;
}

/**
 * Estimates real-time Daily Safe-to-Spend after reserving upcoming recurring bills this month.
 */
export function calculateSafeToSpend({
  accounts,
  transactions,
  recurringRules,
  todayStr
}: {
  accounts: Account[];
  transactions: Transaction[];
  recurringRules: RecurringRule[];
  todayStr: string;
}) {
  const balances = calculateAccountBalances(accounts, transactions);
  let liquidBalance = 0;
  accounts.forEach((acc) => {
    if (acc.type !== 'card') {
      liquidBalance += balances.get(acc.id) ?? 0;
    }
  });

  const monthEnd = `${todayStr.slice(0, 7)}-${String(
    new Date(Number(todayStr.slice(0, 4)), Number(todayStr.slice(5, 7)), 0).getDate()
  ).padStart(2, '0')}`;
  const upcomingThisMonth = getUpcomingRecurringItems(recurringRules, todayStr, 50, transactions).filter(
    (item) => resolveTransactionType(item) === 'expense' && item.nextDate <= monthEnd
  );
  const upcomingBillsTotal = upcomingThisMonth.reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const safeTotal = Math.max(0, liquidBalance - upcomingBillsTotal);

  const daysInMonth = Number(monthEnd.slice(8, 10)) || 30;
  const currentDay = Number(todayStr.slice(8, 10)) || 1;
  const daysRemaining = Math.max(1, daysInMonth - currentDay + 1);
  const safeDailyAmount = Math.round((safeTotal / daysRemaining) * 100) / 100;

  return { liquidBalance, upcomingBillsTotal, safeTotal, daysRemaining, safeDailyAmount };
}

/**
 * Calculates normalized monthly and annualized fixed burn from active recurring expenses.
 */
export function calculateFixedBurnSummary(rules: RecurringRule[]) {
  let monthlyFixedBurn = 0;
  let activeCount = 0;
  let subscriptionCount = 0;

  rules.forEach((rule) => {
    if (rule.paused || resolveTransactionType(rule) !== 'expense') return;
    activeCount++;
    if (rule.isSubscription) subscriptionCount++;
    const abs = Math.abs(Number(rule.amount) || 0);
    if (rule.recurrence === 'daily') monthlyFixedBurn += abs * 30;
    else if (rule.recurrence === 'weekly') monthlyFixedBurn += abs * 4.333;
    else if (rule.recurrence === 'yearly') monthlyFixedBurn += abs / 12;
    else monthlyFixedBurn += abs;
  });

  const roundedMonthly = Math.round(monthlyFixedBurn * 100) / 100;
  return {
    monthlyFixedBurn: roundedMonthly,
    annualizedBurn: Math.round(roundedMonthly * 12 * 100) / 100,
    activeCount,
    subscriptionCount
  };
}

export interface DebtItem {
  name: string;
  balance: number;
  annualRatePct: number;
  minPayment: number;
}

function simulateDebtStrategy(debts: DebtItem[], extraMonthly: number, strategy: 'avalanche' | 'snowball') {
  const items = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ ...d, rem: Number(d.balance) || 0 }));
  if (items.length === 0) return { months: 0, totalInterest: 0 };

  let months = 0;
  let totalInterest = 0;
  while (items.some((d) => d.rem > 0.01) && months < 600) {
    months++;
    items.forEach((d) => {
      if (d.rem <= 0) return;
      const monthlyRate = Math.max(0, d.annualRatePct) / 12 / 100;
      const interest = d.rem * monthlyRate;
      d.rem += interest;
      totalInterest += interest;
    });

    let extraPool = Math.max(0, Number(extraMonthly) || 0);
    items.forEach((d) => {
      if (d.rem <= 0) return;
      const minPay = Math.min(d.rem, Math.max(1, d.minPayment));
      d.rem -= minPay;
      if (d.rem <= 0.01) {
        extraPool += Math.max(0, d.minPayment - minPay);
      }
    });

    const active = items.filter((d) => d.rem > 0.01);
    active.sort((a, b) =>
      strategy === 'avalanche' ? b.annualRatePct - a.annualRatePct : a.rem - b.rem
    );

    for (const target of active) {
      if (extraPool <= 0) break;
      const pay = Math.min(target.rem, extraPool);
      target.rem -= pay;
      extraPool -= pay;
    }
  }

  return { months, totalInterest: Math.round(totalInterest * 100) / 100 };
}

/**
 * Compares Debt Avalanche (highest APR first) vs Debt Snowball (smallest balance first).
 */
export function calculateDebtPayoffPlan(debts: DebtItem[], extraMonthly = 0) {
  return {
    avalanche: simulateDebtStrategy(debts, extraMonthly, 'avalanche'),
    snowball: simulateDebtStrategy(debts, extraMonthly, 'snowball')
  };
}

/**
 * Returns budget limit including positive unspent balance carried forward when rollover is enabled.
 */
export function calculateEffectiveBudgetLimit(
  budget: Budget,
  allBudgets: Budget[],
  transactions: Transaction[],
  payCycleStartDay = 1
): number {
  const baseLimit = Number(budget.limit) || 0;
  if (!budget.rollover) return baseLimit;
  const prevMonth = addMonthsClamped(`${budget.month}-01`, -1).slice(0, 7);
  const prevBudget = allBudgets.find((b) => b.month === prevMonth && b.category === budget.category);
  if (!prevBudget) return baseLimit;
  const prevProg = calculateBudgetProgress(prevBudget, transactions, payCycleStartDay);
  const carryOver = Math.max(0, prevProg.remaining);
  return Math.round((baseLimit + carryOver) * 100) / 100;
}

const NEEDS_CATEGORIES = new Set(['Rent', 'Utilities', 'Food', 'Health', 'Education', 'Transport']);
const SAVINGS_CATEGORIES = new Set(['Investments']);

/**
 * Groups expenses for a period into Needs (50%), Wants (30%), and Savings/Investments (20%).
 */
export function calculate503020Breakdown(transactions: Transaction[], monthStr: string, payCycleStartDay = 1) {
  let needs = 0;
  let wants = 0;
  let savings = 0;

  transactions.forEach((tx) => {
    if (!isTxInBillingPeriod(tx.date, monthStr, payCycleStartDay) || resolveTransactionType(tx) !== 'expense') return;
    forEachCategoryShare(tx, (cat, share) => {
      if (SAVINGS_CATEGORIES.has(cat)) savings += share;
      else if (NEEDS_CATEGORIES.has(cat)) needs += share;
      else wants += share;
    });
  });

  const total = needs + wants + savings;
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
  return {
    needs: Math.round(needs * 100) / 100,
    wants: Math.round(wants * 100) / 100,
    savings: Math.round(savings * 100) / 100,
    total: Math.round(total * 100) / 100,
    needsPct: pct(needs),
    wantsPct: pct(wants),
    savingsPct: pct(savings)
  };
}

/**
 * Aggregates pending (unsettled) shared-expense IOU amounts owed per counterparty.
 */
export function calculateIouBalances(
  transactions: Transaction[]
): Array<{ counterparty: string; pendingAmount: number; count: number }> {
  const map = new Map<string, { counterparty: string; pendingAmount: number; count: number }>();
  transactions.forEach((tx) => {
    if (!tx.iou || tx.iou.settled) return;
    const owed = Math.abs(Number(tx.iou.owedAmount) || 0);
    const person = String(tx.iou.counterparty || '').trim();
    if (!person || owed <= 0) return;
    const key = person.toLowerCase();
    const curr = map.get(key) || { counterparty: person, pendingAmount: 0, count: 0 };
    curr.pendingAmount = Math.round((curr.pendingAmount + owed) * 100) / 100;
    curr.count++;
    map.set(key, curr);
  });
  return [...map.values()].sort((a, b) => b.pendingAmount - a.pendingAmount);
}

import { expect, test } from 'vitest';
import en from '../src/locales/en.json';
import hi from '../src/locales/hi.json';
import gu from '../src/locales/gu.json';
import {
  calculatePeriodSummary,
  calculateMoMDelta,
  calculateAccountBalances,
  calculateBudgetProgress,
  generateSmartInsights,
  filterAndSortTransactions,
  calculateTotalNetWorth,
  calculateAccountPeriodFlow,
  getUpcomingRecurringItems,
  calculateBudgetPace,
  calculateGoalMonthlyPace,
  groupTransactionsByDate,
  copyBudgetsFromMonth,
  buildGoalContribution,
  applyBulkTransactionUpdate,
  buildDuplicatedTransaction,
  getQuickEntryPresets,
  calculateMonthlyBudgetTotals,
  getDueBillAlerts,
  calculateTagSpend,
  calculateMonthlyDailyHeatmap,
  calculateEmergencyRunway,
  calculateFinancialHealthScore,
  calculateTopPayees,
  calculateSipProjection,
  calculateLoanEmi,
  calculateSafeToSpend,
  matchAutoCategoryRule,
  calculateFixedBurnSummary,
  calculateDebtPayoffPlan,
  calculateEffectiveBudgetLimit,
  calculate503020Breakdown,
  calculateIouBalances
} from '../src/core/finance.ts';
import {
  migrateLegacyState,
  validateBackupPayload,
  createDemoDataset,
  hashPinCode,
  verifyPinCode
} from '../src/core/storage.ts';
import { decryptBackupText, encryptBackupText, isEncryptedBackupEnvelope } from '../src/core/crypto.ts';
import { generateID } from '../src/utils/themes.ts';
import { isSafeRasterDataUrl } from '../src/services/receiptsDb.ts';
import type { Account, Budget, Transaction } from '../src/types/finance.ts';

const sampleAccounts: Account[] = [
  { id: 'acc-cash', name: 'Cash', type: 'cash', openingBalance: 1000 },
  { id: 'acc-bank', name: 'Bank / UPI', type: 'bank', openingBalance: 10000 }
];

const sampleTransactions: Transaction[] = [
  { id: 1, text: 'Salary', amount: 50000, type: 'income', date: '2026-12-01', category: 'Salary', accountId: 'acc-bank' },
  { id: 2, text: 'Groceries', amount: -2500, type: 'expense', date: '2026-12-05', category: 'Food', accountId: 'acc-cash', tags: ['weekly'] },
  { id: 3, text: 'ATM Withdrawal', amount: 3000, type: 'transfer', date: '2026-12-06', category: 'Transfer', accountId: 'acc-bank', toAccountId: 'acc-cash' },
  { id: 4, text: 'Last month rent', amount: -10000, type: 'expense', date: '2026-11-10', category: 'Rent', accountId: 'acc-bank' }
];

test('calculatePeriodSummary excludes transfers and credits split categories accurately', () => {
  const splitTx: Transaction = {
    id: 99,
    text: 'Supermart',
    amount: -2400,
    type: 'expense',
    date: '2026-12-08',
    category: 'Food',
    accountId: 'acc-bank',
    splits: [
      { category: 'Food', amount: 1400 },
      { category: 'Shopping', amount: 1000 }
    ]
  };
  const summary = calculatePeriodSummary([...sampleTransactions.slice(0, 3), splitTx]);
  expect(summary.totalIncome).toBe(50000);
  expect(summary.totalExpenses).toBe(4900);
  expect(summary.categoryExpenses.Food).toBe(3900);
  expect(summary.categoryExpenses.Shopping).toBe(1000);
});

test('calculateAccountBalances applies opening balances, transactions, and transfers', () => {
  const balances = calculateAccountBalances(sampleAccounts, sampleTransactions);
  expect(balances.get('acc-cash')).toBe(1500);
  expect(balances.get('acc-bank')).toBe(47000);
});

test('calculateBudgetProgress credits split transactions to each budgeted category', () => {
  const txs: Transaction[] = [
    ...sampleTransactions,
    {
      id: 12,
      text: 'Split Haul',
      amount: -1500,
      type: 'expense',
      date: '2026-12-09',
      category: 'Shopping',
      accountId: 'acc-bank',
      splits: [
        { category: 'Food', amount: 500 },
        { category: 'Shopping', amount: 1000 }
      ]
    }
  ];
  const foodBudget: Budget = { id: 1, category: 'Food', limit: 3000, month: '2026-12' };
  const progress = calculateBudgetProgress(foodBudget, txs);
  expect(progress.spent).toBe(3000);
  expect(progress.status).toBe('exceeded');
});

test('calculateMoMDelta computes percentage change vs previous month', () => {
  const delta = calculateMoMDelta(sampleTransactions, '2026-12');
  expect(delta.currentExpenses).toBe(2500);
  expect(delta.previousExpenses).toBe(10000);
  expect(delta.expenseDeltaPercent).toBe(-75);
});

test('generateSmartInsights surfaces budget warnings and spending comparisons', () => {
  const budgets: Budget[] = [{ id: 1, category: 'Food', limit: 2000, month: '2026-12' }];
  const insights = generateSmartInsights(sampleTransactions, budgets, '2026-12', 'INR');
  expect(insights.some((i) => i.severity === 'danger' && i.id === 'budget-exceeded-Food')).toBe(true);
  expect(insights.some((i) => i.id === 'mom-expense')).toBe(true);
});

test('filterAndSortTransactions supports tag, split category, period, account, and search filters', () => {
  const txs: Transaction[] = [
    ...sampleTransactions,
    {
      id: 50,
      text: 'Split Trip',
      amount: -1200,
      type: 'expense',
      date: '2026-12-11',
      category: 'Transport',
      accountId: 'acc-cash',
      tags: ['goa'],
      splits: [
        { category: 'Transport', amount: 800 },
        { category: 'Shopping', amount: 400 }
      ]
    }
  ];
  const byTag = filterAndSortTransactions(txs, { tag: 'goa' });
  expect(byTag.map((t) => t.id)).toEqual([50]);

  const bySplitCategory = filterAndSortTransactions(txs, { category: 'Shopping' });
  expect(bySplitCategory.map((t) => t.id)).toEqual([50]);

  const bySearchTag = filterAndSortTransactions(txs, { search: '#weekly' });
  expect(bySearchTag.map((t) => t.id)).toEqual([2]);
});

test('calculateMonthlyBudgetTotals, calculateTagSpend, calculateMonthlyDailyHeatmap, and calculateEmergencyRunway', () => {
  const budgets: Budget[] = [
    { id: 1, category: 'Food', limit: 3000, month: '2026-12' },
    { id: 2, category: 'Transport', limit: 1000, month: '2026-12' }
  ];
  const totals = calculateMonthlyBudgetTotals(budgets, sampleTransactions, '2026-12');
  expect(totals.totalLimit).toBe(4000);
  expect(totals.totalSpent).toBe(2500);

  const tagTotals = calculateTagSpend(sampleTransactions);
  expect(tagTotals).toEqual([{ tag: 'weekly', amount: 2500, count: 1 }]);

  const heatmap = calculateMonthlyDailyHeatmap(sampleTransactions, '2026-12');
  expect(heatmap.length).toBe(31);
  const dec5 = heatmap.find((d) => d.date === '2026-12-05');
  expect(dec5?.amount).toBe(2500);
  expect(dec5?.level).toBe(4);

  const runway = calculateEmergencyRunway(sampleAccounts, sampleTransactions);
  expect(runway.liquidBalance).toBe(48500);
  expect(runway.avgMonthlySpend).toBe(6250);
  expect(runway.monthsRunway).toBe(7.8);

  const summary = calculatePeriodSummary(sampleTransactions.filter((t) => t.date.startsWith('2026-12')));
  const health = calculateFinancialHealthScore(summary, runway.monthsRunway, budgets, sampleTransactions, '2026-12');
  expect(health.score).toBeGreaterThan(75);
  expect(health.savingsRatePercent).toBe(95);

  expect(calculateTopPayees(sampleTransactions, 3)[0]?.name).toBe('Last month rent');
  expect(calculateSipProjection(120000, 12, 12).monthlyInvestment).toBeGreaterThan(9000);
  expect(calculateLoanEmi(100000, 12, 12).emi).toBeGreaterThan(8800);
});

test('phase 1-3 domain helpers: SafeToSpend, AutoRules, FixedBurn, DebtPayoff, Rollover, 50/30/20, and IOUs', () => {
  const safe = calculateSafeToSpend({
    accounts: sampleAccounts,
    transactions: sampleTransactions,
    recurringRules: [
      { id: 1, text: 'Internet', amount: -1000, type: 'expense', date: '2026-12-20', category: 'Utilities', accountId: 'acc-bank', recurrence: 'monthly', recurrenceEndDate: '2027-12-20', isSubscription: true }
    ],
    todayStr: '2026-12-11'
  });
  expect(safe.upcomingBillsTotal).toBe(1000);
  expect(safe.safeDailyAmount).toBeGreaterThan(0);

  const ruleMatch = matchAutoCategoryRule('Order from Swiggy Instamart', [
    { id: 1, keyword: 'swiggy', category: 'Food', accountId: 'acc-bank', tag: 'dining' }
  ]);
  expect(ruleMatch?.category).toBe('Food');

  const burn = calculateFixedBurnSummary([
    { id: 1, text: 'Netflix', amount: -649, type: 'expense', date: '2026-12-01', category: 'Entertainment', accountId: 'acc-bank', recurrence: 'monthly', recurrenceEndDate: '', isSubscription: true },
    { id: 2, text: 'Paused Sub', amount: -999, type: 'expense', date: '2026-12-01', category: 'Entertainment', accountId: 'acc-bank', recurrence: 'monthly', recurrenceEndDate: '', paused: true, isSubscription: true }
  ]);
  expect(burn.monthlyFixedBurn).toBe(649);
  expect(burn.annualizedBurn).toBe(7788);

  const payoff = calculateDebtPayoffPlan(
    [
      { name: 'Small Card', balance: 10000, annualRatePct: 14, minPayment: 1000 },
      { name: 'High APR Card', balance: 25000, annualRatePct: 28, minPayment: 1500 }
    ],
    1500
  );
  expect(payoff.avalanche.totalInterest).toBeLessThanOrEqual(payoff.snowball.totalInterest);

  const novBudget: Budget = { id: 10, category: 'Food', limit: 4000, month: '2026-11' };
  const decBudget: Budget = { id: 11, category: 'Food', limit: 4000, month: '2026-12', rollover: true };
  // sampleTransactions had ₹3000 Rent in Nov (0 Food in Nov), so ₹4000 underspend carries over to Dec => ₹8000 effective
  expect(calculateEffectiveBudgetLimit(decBudget, [novBudget, decBudget], sampleTransactions)).toBe(8000);

  const breakdown = calculate503020Breakdown(sampleTransactions, '2026-12');
  expect(breakdown.needs + breakdown.wants + breakdown.savings).toBeGreaterThan(0);

  const iouTxs: Transaction[] = [
    { id: 50, text: 'Team Dinner', amount: -2000, type: 'expense', date: '2026-12-10', category: 'Food', accountId: 'acc-bank', iou: { counterparty: 'Alex', owedAmount: 1000, settled: false } },
    { id: 51, text: 'Movie Tickets', amount: -600, type: 'expense', date: '2026-12-11', category: 'Entertainment', accountId: 'acc-bank', iou: { counterparty: 'Alex', owedAmount: 300, settled: true } }
  ];
  expect(calculateIouBalances(iouTxs)).toEqual([{ counterparty: 'Alex', pendingAmount: 1000, count: 1 }]);
  expect(calculatePeriodSummary(iouTxs).totalExpenses).toBe(1300);
});

test('other pure helpers: net worth, flow, pace, copy budgets, goal contribution, bulk & duplicates, presets, due alerts', () => {
  expect(calculateTotalNetWorth(sampleAccounts, sampleTransactions)).toBe(48500);
  expect(calculateAccountPeriodFlow(sampleTransactions, '2026-12').get('acc-bank')).toEqual({ inflow: 50000, outflow: 3000 });
  expect(getUpcomingRecurringItems(
    [{ id: 1, text: 'Rent', amount: -10000, type: 'expense', date: '2026-11-15', category: 'Rent', accountId: 'acc-bank', recurrence: 'monthly', recurrenceEndDate: '2027-06-15' }],
    '2026-12-11'
  )[0]?.daysUntil).toBe(4);
  expect(getDueBillAlerts(
    [{ id: 1, text: 'Bill', amount: -500, type: 'expense', date: '2026-11-13', category: 'Utilities', accountId: 'acc-bank', recurrence: 'monthly', recurrenceEndDate: '2027-06-13' }],
    '2026-12-11',
    [],
    3
  ).length).toBe(1);
  expect(calculateBudgetPace({ id: 1, category: 'Food', limit: 6700, month: '2026-12' }, sampleTransactions, '2026-12-11').dailyAllowance).toBe(200);
  expect(calculateGoalMonthlyPace({ id: 1, name: 'Laptop', targetAmount: 100000, savedAmount: 40000, targetDate: '2027-06-11' }, '2026-12-11').monthlyNeeded).toBe(10000);
  expect(groupTransactionsByDate(sampleTransactions.slice(0, 2), '2026-12-05')[1]?.label).toBe('Today');
  let seq = 50;
  expect(copyBudgetsFromMonth([{ id: 1, category: 'Rent', limit: 15000, month: '2026-11' }], '2026-11', '2026-12', () => seq++).length).toBe(1);
  const contrib = buildGoalContribution({ goal: { id: 7, name: 'Fund', targetAmount: 10000, savedAmount: 1000 }, accountId: 'acc-bank', amount: 500, dateStr: '2026-12-11', txId: 888 });
  expect(contrib?.updatedGoal.savedAmount).toBe(1500);
  expect(applyBulkTransactionUpdate(sampleTransactions, [2], { category: 'Shopping' }).find((t) => t.id === 2)?.category).toBe('Shopping');
  expect(buildDuplicatedTransaction({ ...sampleTransactions[1], recurrentParentId: 4 }, 901, '2026-12-12')?.recurrentParentId).toBeUndefined();
  expect(getQuickEntryPresets(sampleTransactions, 2)[0]?.text).toBeTruthy();
});

test('storage helpers: migrateLegacyState, validateBackupPayload, createDemoDataset, and PIN hashing', async () => {
  const migrated = migrateLegacyState({
    transactions: [{ id: 1, text: 'Lunch', amount: -200, date: '2026-12-01', category: 'Food' }]
  });
  expect(migrated.transactions[0].type).toBe('expense');
  expect(validateBackupPayload(null).valid).toBe(false);
  const demo = createDemoDataset('2026-12-11');
  expect(validateBackupPayload(demo).valid).toBe(true);

  const hash1 = await hashPinCode('2580');
  const hash2 = await hashPinCode('2580');
  expect(hash1.startsWith('v2:')).toBe(true);
  expect(hash1).not.toBe(hash2);
  expect(await verifyPinCode('2580', hash1)).toBe(true);
  expect(await verifyPinCode('2580', hash2)).toBe(true);
  expect(await verifyPinCode('0000', hash1)).toBe(false);

  // Legacy unsalted v1 SHA-256 compatibility check
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode('expensepro-pin:2580'));
  const legacyHash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  expect(await verifyPinCode('2580', legacyHash)).toBe(true);
});

test('en, hi, and gu localization bundles maintain identical key sets and non-empty values', () => {
  const keys = Object.keys(en).sort();
  expect(Object.keys(hi).sort()).toEqual(keys);
  expect(Object.keys(gu).sort()).toEqual(keys);
  for (const key of keys) {
    expect((en as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
    expect((hi as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
    expect((gu as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
  }
});

test('copyBudgetsFromMonth preserves rollover and calculateMonthlyBudgetTotals includes carry-over', () => {
  const prevBudgets: Budget[] = [{ id: 1, category: 'Food', limit: 4000, month: '2026-12', rollover: true }];
  let nextId = 20;
  const copied = copyBudgetsFromMonth(prevBudgets, '2026-12', '2027-01', () => nextId++);
  expect(copied[0]?.rollover).toBe(true);

  const allBudgets = [...prevBudgets, ...copied];
  // 2026-12 spent 2500 on Food out of 4000 -> +1500 rollover into 2027-01 (effective 5500)
  const janTotals = calculateMonthlyBudgetTotals(allBudgets, sampleTransactions, '2027-01');
  expect(janTotals.totalLimit).toBe(5500);
});

test('encryptBackupText and decryptBackupText encrypt/decrypt vault payloads and reject wrong passphrase', async () => {
  const payload = JSON.stringify({ version: 3, transactions: sampleTransactions });
  const encrypted = await encryptBackupText(payload, 'vault-pass-99');
  expect(isEncryptedBackupEnvelope(JSON.parse(encrypted))).toBe(true);
  expect(encrypted).not.toContain('Groceries');

  const decrypted = await decryptBackupText(encrypted, 'vault-pass-99');
  expect(JSON.parse(decrypted).transactions).toHaveLength(sampleTransactions.length);
  await expect(decryptBackupText(encrypted, 'wrong-pass')).rejects.toThrow();
});

test('settled IOUs reconcile bank balance & flow, self-transfers stay neutral, generateID stays unique, and raster check rejects SVG', () => {
  const accs: Account[] = [{ id: 'acc-bank', name: 'Bank', type: 'bank', openingBalance: 10000 }];
  const txs: Transaction[] = [
    { id: 1, text: 'Lunch', amount: -2000, type: 'expense', date: '2026-12-10', category: 'Food', accountId: 'acc-bank', iou: { counterparty: 'Sam', owedAmount: 1000, settled: false } },
    { id: 2, text: 'Merged Transfer', amount: 3000, type: 'transfer', date: '2026-12-11', category: 'Transfer', accountId: 'acc-bank', toAccountId: 'acc-bank' }
  ];
  expect(calculateAccountBalances(accs, txs).get('acc-bank')).toBe(8000);
  expect(calculateAccountPeriodFlow(txs, '2026-12').get('acc-bank')).toEqual({ inflow: 0, outflow: 2000 });

  const settledTxs = [{ ...txs[0], iou: { ...txs[0].iou!, settled: true } }, txs[1]];
  expect(calculateAccountBalances(accs, settledTxs).get('acc-bank')).toBe(9000);
  expect(calculateAccountPeriodFlow(settledTxs, '2026-12').get('acc-bank')).toEqual({ inflow: 1000, outflow: 2000 });

  const batchIds = Array.from({ length: 1500 }, () => generateID());
  expect(new Set(batchIds).size).toBe(1500);

  expect(isSafeRasterDataUrl('data:image/jpeg;base64,AQID')).toBe(true);
  expect(isSafeRasterDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
});

test('custom pay-cycle start day is reflected consistently across MoM delta, budgets, insights, and 50/30/20', () => {
  const txs: Transaction[] = [
    { id: 1, text: 'Payday Salary', amount: 60000, type: 'income', date: '2026-11-26', category: 'Salary', accountId: 'acc-bank' },
    { id: 2, text: 'Groceries Nov 28', amount: -2500, type: 'expense', date: '2026-11-28', category: 'Food', accountId: 'acc-bank' }
  ];
  const budgets: Budget[] = [{ id: 1, category: 'Food', limit: 2000, month: '2026-12' }];
  expect(calculateBudgetProgress(budgets[0], txs, 25).spent).toBe(2500);
  expect(calculateMoMDelta(txs, '2026-12', 25).currentExpenses).toBe(2500);
  expect(calculate503020Breakdown(txs, '2026-12', 25).needs).toBe(2500);
  const insights = generateSmartInsights(txs, budgets, '2026-12', 'INR', false, (_k, fb) => fb, 25);
  expect(insights.some((i) => i.id === 'budget-exceeded-Food')).toBe(true);
});

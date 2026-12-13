import { expect, test } from 'vitest';
import {
  parseCsv,
  serializeCsv,
  importCsvText,
  parseCsvDateFlexible,
  buildTxFingerprint,
  importMappedCsvRows
} from '../src/core/csv.ts';
import { generatePendingInstances, getOccurrenceDate } from '../src/core/recurrence.ts';
import type { Account, RecurringRule, Transaction } from '../src/types/finance.ts';

function makeSequentialIdGen(start = 100) {
  let next = start;
  return () => next++;
}

test('parseCsv handles commas inside quotes, escaped quotes, and CRLF', () => {
  const csv = 'Date,Description,Amount,Category\r\n2026-01-10,"Coffee, ""latte"" and croissant",-240.50,Food\r\n';
  const rows = parseCsv(csv);
  expect(rows.length).toBe(2);
  expect(rows[1]).toEqual(['2026-01-10', 'Coffee, "latte" and croissant', '-240.50', 'Food']);
});

test('serializeCsv and importCsvText round-trip recurring links, tags, splits, and formula sanitization', () => {
  const accounts: Account[] = [{ id: 'acc-bank', name: 'Bank / UPI', type: 'bank', openingBalance: 0 }];
  const templates: RecurringRule[] = [
    {
      id: 1,
      text: '=Rent, Apt 4B',
      amount: -12000,
      type: 'expense',
      date: '2026-01-01',
      category: 'Rent',
      accountId: 'acc-bank',
      recurrence: 'monthly',
      recurrenceEndDate: '2026-12-01',
      lastGeneratedDate: '2026-02-01'
    }
  ];
  const transactions: Transaction[] = [
    {
      id: 2,
      text: 'Supermart Split',
      amount: -2400,
      type: 'expense',
      date: '2026-01-05',
      category: 'Food',
      accountId: 'acc-bank',
      tags: ['groceries', 'home'],
      splits: [
        { category: 'Food', amount: 1600 },
        { category: 'Shopping', amount: 800 }
      ]
    },
    {
      id: 3,
      text: '=Rent, Apt 4B',
      amount: -12000,
      type: 'expense',
      date: '2026-01-01',
      category: 'Rent',
      accountId: 'acc-bank',
      recurrentParentId: 1
    }
  ];

  const csv = serializeCsv(transactions, templates, accounts);
  expect(csv).toMatch(/'=Rent, Apt 4B/);

  const imported = importCsvText(csv, ['Food', 'Rent', 'Shopping'], accounts, makeSequentialIdGen(500));
  expect(imported.skippedCount).toBe(0);
  expect(imported.templates.length).toBe(1);
  expect(imported.transactions.length).toBe(2);
  const newTemplateId = imported.templates[0].id;
  const linkedInstance = imported.transactions.find((t) => t.category === 'Rent');
  expect(linkedInstance?.recurrentParentId).toBe(newTemplateId);
  expect(imported.transactions[0].tags).toEqual(['groceries', 'home']);
  expect(imported.transactions[0].splits).toEqual([
    { category: 'Food', amount: 1600 },
    { category: 'Shopping', amount: 800 }
  ]);
});

test('importCsvText accepts legacy 4-column CSV and rejects bad rows safely', () => {
  const legacy = [
    'Date,Description,Amount,Category',
    '2026-03-01,"Salary",50000,Salary',
    'bad-date,"Broken",100,Other',
    '2026-03-02,"Lunch",-250,CustomCat'
  ].join('\n');

  const result = importCsvText(legacy, ['Salary'], [{ id: 'acc-cash', name: 'Cash', type: 'cash', openingBalance: 0 }], makeSequentialIdGen(1));
  expect(result.transactions.length).toBe(2);
  expect(result.skippedCount).toBe(1);
  expect(result.transactions[0].type).toBe('income');
  expect(result.transactions[1].type).toBe('expense');
  expect(result.newCategories).toContain('CustomCat');
});

test('generatePendingInstances clamps month-end dates and supports daily, yearly, paused rules', () => {
  expect(getOccurrenceDate('2026-12-01', 'daily', 3)).toBe('2026-12-04');
  expect(getOccurrenceDate('2024-02-29', 'yearly', 1)).toBe('2025-02-28');

  const templates: RecurringRule[] = [
    {
      id: 10,
      text: 'Rent',
      amount: -10000,
      type: 'expense',
      date: '2026-01-31',
      category: 'Rent',
      accountId: 'acc-bank',
      recurrence: 'monthly',
      recurrenceEndDate: '2026-06-30',
      lastGeneratedDate: '2026-01-31'
    },
    {
      id: 21,
      text: 'Paused Membership',
      amount: -1200,
      type: 'expense',
      date: '2025-12-10',
      category: 'Utilities',
      accountId: 'acc-bank',
      recurrence: 'yearly',
      recurrenceEndDate: '2028-12-10',
      paused: true
    }
  ];

  const firstRun = generatePendingInstances(templates, [], '2026-03-31', makeSequentialIdGen(200));
  expect(firstRun.generated.map((t) => t.date)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);

  const secondRun = generatePendingInstances(firstRun.updatedTemplates, firstRun.generated, '2026-04-30', makeSequentialIdGen(300));
  expect(secondRun.generated.map((t) => t.date)).toEqual(['2026-04-30']);
});

test('parseCsvDateFlexible, buildTxFingerprint, and importMappedCsvRows handle bank statements & duplicate skip', () => {
  expect(parseCsvDateFlexible('14/02/2026', 'DD/MM/YYYY')).toBe('2026-02-14');
  expect(parseCsvDateFlexible('02/14/2026', 'MM/DD/YYYY')).toBe('2026-02-14');

  const accounts: Account[] = [{ id: 'acc-bank', name: 'Bank / UPI', type: 'bank', openingBalance: 0 }];
  const existing: Transaction[] = [
    { id: 1, text: 'Swiggy Order', amount: -450, type: 'expense', date: '2026-02-14', category: 'Food', accountId: 'acc-bank' }
  ];
  expect(buildTxFingerprint('2026-02-14', -450, 'Swiggy Order')).toBe('2026-02-14|-450.00|swiggy order');

  const bankCsv = [
    'TxnDate,Narration,Debit,Credit',
    '14/02/2026,Swiggy Order,450,',
    '14/02/2026,Metro Topup,120,',
    '15/02/2026,Metro Topup,120,',
    '16/02/2026,Client Payment,,5000'
  ].join('\n');

  const res = importMappedCsvRows({
    rows: parseCsv(bankCsv),
    mapping: {
      dateCol: 0,
      descriptionCol: 1,
      debitCol: 2,
      creditCol: 3,
      dateFormat: 'DD/MM/YYYY'
    },
    existingCategories: ['Food', 'Transport', 'Salary', 'Other'],
    existingAccounts: accounts,
    existingTransactions: existing,
    autoRules: [{ id: 10, keyword: 'metro', category: 'Transport', accountId: 'acc-bank', tag: 'commute' }],
    skipDuplicates: true,
    idGen: makeSequentialIdGen(200)
  });

  expect(res.duplicateSkippedCount).toBe(1);
  expect(res.transactions.length).toBe(3);
  expect(res.transactions[0].category).toBe('Transport');
  expect(res.transactions[0].tags).toEqual(['commute']);
  expect(res.transactions[2].type).toBe('income');
  expect(res.transactions[2].amount).toBe(5000);
});

import { expect, test } from 'vitest';
import {
  getLocalDateString,
  parseLocalDate,
  addDaysLocal,
  addMonthsClamped,
  getCurrencyMeta,
  formatCurrency,
  sanitizeCsvCell,
  evaluateAmountExpression,
  normalizeTags,
  parseQuickEntryText,
  getPayCycleBounds
} from '../src/core/formatters.ts';

test('getLocalDateString formats local calendar date without UTC shift', () => {
  const d = new Date(2026, 0, 5, 0, 15, 0);
  expect(getLocalDateString(d)).toBe('2026-01-05');
});

test('parseLocalDate parses YYYY-MM-DD as local midnight', () => {
  const d = parseLocalDate('2026-12-31');
  expect(d?.getFullYear()).toBe(2026);
  expect(d?.getMonth()).toBe(11);
  expect(d?.getDate()).toBe(31);
  expect(parseLocalDate('bad-date')).toBeNull();
});

test('addDaysLocal adds days across month and year boundaries', () => {
  expect(addDaysLocal('2026-02-27', 7)).toBe('2026-03-06');
  expect(addDaysLocal('2026-12-30', 3)).toBe('2027-01-02');
});

test('addMonthsClamped clamps to month end without drifting anchor', () => {
  expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
  expect(addMonthsClamped('2024-01-31', 1)).toBe('2024-02-29');
  expect(addMonthsClamped('2026-01-31', 2)).toBe('2026-03-31');
  expect(addMonthsClamped('2026-10-15', 3)).toBe('2027-01-15');
});

test('formatCurrency supports INR, USD, EUR, GBP and privacy mode', () => {
  expect(formatCurrency(1234.5, 'INR')).toBe('₹1,234.50');
  expect(formatCurrency(-99.5, 'USD')).toBe('-$99.50');
  expect(formatCurrency(500, 'EUR')).toBe('€500.00');
  expect(formatCurrency(500, 'GBP')).toBe('£500.00');
  expect(formatCurrency(5000, 'INR', true)).toBe('₹••••••');
});

test('getCurrencyMeta falls back to INR on unknown code', () => {
  expect(getCurrencyMeta('UNKNOWN').code).toBe('INR');
});

test('sanitizeCsvCell prefixes dangerous formula triggers on text cells', () => {
  expect(sanitizeCsvCell('=CMD("calc")')).toBe('\'=CMD("calc")');
  expect(sanitizeCsvCell('+1234')).toBe('\'+1234');
  expect(sanitizeCsvCell('-cmd')).toBe('\'-cmd');
  expect(sanitizeCsvCell('@SUM(A1)')).toBe('\'@SUM(A1)');
  expect(sanitizeCsvCell('Coffee')).toBe('Coffee');
});

test('evaluateAmountExpression safely evaluates numbers and arithmetic expressions', () => {
  expect(evaluateAmountExpression('450.5')).toBe(450.5);
  expect(evaluateAmountExpression('250+120')).toBe(370);
  expect(evaluateAmountExpression('1,800 / 3')).toBe(600);
  expect(evaluateAmountExpression('(120 + 30) * 2 - 50')).toBe(250);
  expect(Number.isNaN(evaluateAmountExpression('100 / 0'))).toBe(true);
  expect(Number.isNaN(evaluateAmountExpression('alert(1)'))).toBe(true);
  expect(Number.isNaN(evaluateAmountExpression(''))).toBe(true);
});

test('normalizeTags parses comma/space separated hashtags into deduplicated lowercase tags', () => {
  expect(normalizeTags('#Office, coffee  #COFFEE, #trip-goa')).toEqual([
    'office',
    'coffee',
    'trip-goa'
  ]);
  expect(normalizeTags(['Work', '#work', '  Travel '])).toEqual(['work', 'travel']);
});

test('parseQuickEntryText extracts amount expressions, tags, category, and account hints', () => {
  const cats = ['Food', 'Salary', 'Transport', 'Other'];
  const accs = [
    { id: 'acc-bank', name: 'Bank / UPI' },
    { id: 'acc-cash', name: 'Cash Wallet' }
  ];
  const parsed = parseQuickEntryText('7-Eleven 120+45 #snacks Food via Cash', cats, accs);
  expect(parsed).toEqual({
    text: '7-Eleven',
    amount: 165,
    type: 'expense',
    tags: ['snacks'],
    category: 'Food',
    accountId: 'acc-cash'
  });

  const income = parseQuickEntryText('Bonus +15000 Salary', cats, accs);
  expect(income?.type).toBe('income');
  expect(income?.amount).toBe(15000);
  expect(income?.category).toBe('Salary');
});

test('getPayCycleBounds computes calendar month and custom start-day windows with Feb clamping', () => {
  expect(getPayCycleBounds('2026-02', 1)).toEqual({ startDate: '2026-02-01', endDate: '2026-02-28' });
  expect(getPayCycleBounds('2026-02', 25)).toEqual({ startDate: '2026-01-25', endDate: '2026-02-24' });
  expect(getPayCycleBounds('2026-02', 31)).toEqual({ startDate: '2026-01-31', endDate: '2026-02-28' });
});

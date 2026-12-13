import type {
  Account,
  AppSettings,
  AutoCategoryRule,
  Budget,
  FinanceStateSnapshot,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionType
} from '../types/finance.ts';
import { addMonthsClamped, getLocalDateString, normalizeTags } from './formatters.ts';

export const DEFAULT_CATEGORIES = [
  'Food',
  'Transport',
  'Utilities',
  'Salary',
  'Entertainment',
  'Shopping',
  'Rent',
  'Health',
  'Education',
  'Investments',
  'Gifts',
  'Transfer',
  'Other'
];

export const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'acc-bank', name: 'Bank / UPI', type: 'bank', openingBalance: 0 },
  { id: 'acc-cash', name: 'Cash Wallet', type: 'cash', openingBalance: 0 },
  { id: 'acc-card', name: 'Credit Card', type: 'card', openingBalance: 0 }
];

export const DEFAULT_SETTINGS: AppSettings = {
  currency: 'INR',
  themeAccent: 'jade',
  darkMode: false,
  privacyMode: false,
  lang: 'en'
};

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPinCode(pin: string): Promise<string> {
  const randomBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(randomBytes);
  const salt = [...randomBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const hash = await sha256Hex(`expensepro-pin-v2:${salt}:${pin.trim()}`);
  return `v2:${salt}:${hash}`;
}

export async function verifyPinCode(pin: string, expectedHash: string): Promise<boolean> {
  if (!expectedHash) return true;
  if (expectedHash.startsWith('v2:')) {
    const [, salt, hash] = expectedHash.split(':');
    if (!salt || !hash) return false;
    const candidate = await sha256Hex(`expensepro-pin-v2:${salt}:${pin.trim()}`);
    return candidate === hash;
  }
  const legacyCandidate = await sha256Hex(`expensepro-pin:${pin.trim()}`);
  return legacyCandidate === expectedHash;
}

export function migrateLegacyState(raw: Record<string, unknown> = {}): FinanceStateSnapshot {
  const rawAccounts = Array.isArray(raw.accounts) ? raw.accounts : [];
  const accounts: Account[] = rawAccounts.length > 0
    ? rawAccounts.map((a: Record<string, unknown>) => ({
        id: String(a.id),
        name: String(a.name || 'Account'),
        type: (a.type as Account['type']) || 'bank',
        openingBalance: Number(a.openingBalance) || 0,
        creditLimit: a.creditLimit ? Number(a.creditLimit) : undefined,
        statementDay: a.statementDay ? Number(a.statementDay) : undefined
      }))
    : DEFAULT_ACCOUNTS.map((a) => ({ ...a }));

  const fallbackAccountId = accounts[0].id;
  const rawTransactions = Array.isArray(raw.transactions) ? raw.transactions : [];

  const transactions: Transaction[] = rawTransactions.map((t: Record<string, unknown>) => {
    const rawType = t.type as TransactionType;
    const type: TransactionType = ['income', 'expense', 'transfer'].includes(rawType)
      ? rawType
      : Number(t.amount) < 0
        ? 'expense'
        : 'income';
    const abs = Math.abs(Number(t.amount) || 0);
    return {
      ...(t as Partial<Transaction>),
      id: Number(t.id),
      text: String(t.text || 'Untitled'),
      type,
      amount: type === 'expense' ? -abs : abs,
      date: String(t.date || getLocalDateString()),
      category: String(t.category || (type === 'transfer' ? 'Transfer' : 'Other')),
      accountId: String(t.accountId || fallbackAccountId),
      toAccountId: type === 'transfer' && t.toAccountId ? String(t.toAccountId) : undefined,
      notes: t.notes ? String(t.notes) : '',
      tags: Array.isArray(t.tags) ? normalizeTags(t.tags as string[]) : undefined
    };
  });

  const rawRecurring = Array.isArray(raw.recurringTransactions) ? raw.recurringTransactions : [];
  const recurringTransactions: RecurringRule[] = rawRecurring.map((tpl: Record<string, unknown>) => {
    const rawType = tpl.type as TransactionType;
    const type: TransactionType = ['income', 'expense', 'transfer'].includes(rawType)
      ? rawType
      : Number(tpl.amount) < 0
        ? 'expense'
        : 'income';
    const abs = Math.abs(Number(tpl.amount) || 0);
    return {
      ...(tpl as Partial<RecurringRule>),
      id: Number(tpl.id),
      text: String(tpl.text || 'Recurring rule'),
      type,
      amount: type === 'expense' ? -abs : abs,
      date: String(tpl.date || getLocalDateString()),
      category: String(tpl.category || 'Other'),
      accountId: String(tpl.accountId || fallbackAccountId),
      recurrence: (tpl.recurrence as RecurringRule['recurrence']) || 'monthly',
      recurrenceEndDate: String(tpl.recurrenceEndDate || ''),
      paused: Boolean(tpl.paused)
    };
  });

  const budgets: Budget[] = Array.isArray(raw.budgets) ? (raw.budgets as Budget[]) : [];
  const goals: SavingsGoal[] = Array.isArray(raw.goals) ? (raw.goals as SavingsGoal[]) : [];
  const autoRules: AutoCategoryRule[] = Array.isArray(raw.autoRules) ? (raw.autoRules as AutoCategoryRule[]) : [];

  const categorySet = new Set(DEFAULT_CATEGORIES);
  if (Array.isArray(raw.categories)) {
    raw.categories.forEach((c) => {
      if (typeof c === 'string' && c.trim()) categorySet.add(c.trim());
    });
  }

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...((raw.settings as Partial<AppSettings>) || {})
  };

  return {
    transactions,
    recurringTransactions,
    budgets,
    categories: [...categorySet].sort(),
    accounts,
    goals,
    autoRules,
    settings
  };
}

export function validateBackupPayload(payload: unknown): { valid: boolean; error?: string } {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, error: 'Backup file must contain a JSON object.' };
  }
  const obj = payload as Record<string, unknown>;
  const arrayFields = ['transactions', 'recurringTransactions', 'budgets', 'categories', 'accounts', 'goals'];
  for (const key of arrayFields) {
    if (obj[key] !== undefined && !Array.isArray(obj[key])) {
      return { valid: false, error: `Invalid "${key}" list in backup file.` };
    }
  }
  if (!Array.isArray(obj.transactions)) {
    return { valid: false, error: 'Backup file is missing a transactions array.' };
  }
  return { valid: true };
}

export function createDemoDataset(todayStr = getLocalDateString()): FinanceStateSnapshot {
  const thisMonth = todayStr.slice(0, 7);
  const lastMonth = addMonthsClamped(`${thisMonth}-01`, -1).slice(0, 7);
  const twoMonthsAgo = addMonthsClamped(`${thisMonth}-01`, -2).slice(0, 7);

  const accounts: Account[] = [
    { id: 'acc-bank', name: 'HDFC Bank / UPI', type: 'bank', openingBalance: 24500 },
    { id: 'acc-cash', name: 'Cash Wallet', type: 'cash', openingBalance: 3200 },
    { id: 'acc-card', name: 'Credit Card', type: 'card', openingBalance: 0, creditLimit: 50000, statementDay: 15 }
  ];

  const transactions: Transaction[] = [
    { id: 1001, text: 'Monthly Tech Salary', amount: 65000, type: 'income', date: `${thisMonth}-01`, category: 'Salary', accountId: 'acc-bank', notes: 'Direct deposit', tags: ['payroll'] },
    { id: 1002, text: 'Apartment Rent', amount: -16500, type: 'expense', date: `${thisMonth}-02`, category: 'Rent', accountId: 'acc-bank', notes: 'Monthly rent', tags: ['home'] },
    {
      id: 1003,
      text: 'Fresh Mart Superstore',
      amount: -3450,
      type: 'expense',
      date: `${thisMonth}-04`,
      category: 'Food',
      accountId: 'acc-bank',
      notes: 'Groceries + home items',
      tags: ['essentials'],
      splits: [
        { category: 'Food', amount: 2450 },
        { category: 'Shopping', amount: 1000 }
      ]
    },
    { id: 1004, text: 'Metro & Auto Commute', amount: -1280, type: 'expense', date: `${thisMonth}-05`, category: 'Transport', accountId: 'acc-cash', notes: '', tags: ['commute'] },
    { id: 1005, text: 'ATM Cash Withdrawal', amount: 4000, type: 'transfer', date: `${thisMonth}-06`, category: 'Transfer', accountId: 'acc-bank', toAccountId: 'acc-cash', notes: 'Cash refill' },
    { id: 1006, text: 'Fiber Internet & Power Bill', amount: -2390, type: 'expense', date: `${thisMonth}-07`, category: 'Utilities', accountId: 'acc-bank', notes: '', tags: ['bills'] },
    { id: 1007, text: 'Specialty Coffee & Dinner', amount: -1850, type: 'expense', date: `${thisMonth}-08`, category: 'Food', accountId: 'acc-card', notes: 'Weekend outing', tags: ['dining'] },
    { id: 1008, text: 'Index Fund SIP', amount: -8000, type: 'expense', date: `${thisMonth}-09`, category: 'Investments', accountId: 'acc-bank', notes: 'Monthly SIP', tags: ['wealth'] },
    { id: 1009, text: 'Freelance UI Audit', amount: 12000, type: 'income', date: `${thisMonth}-10`, category: 'Salary', accountId: 'acc-bank', notes: 'Client milestone', tags: ['freelance'] },
    { id: 1010, text: 'Pharmacy & Vitamins', amount: -940, type: 'expense', date: todayStr, category: 'Health', accountId: 'acc-cash', notes: '', tags: ['health'] },
    { id: 1011, text: 'Monthly Tech Salary', amount: 65000, type: 'income', date: `${lastMonth}-01`, category: 'Salary', accountId: 'acc-bank', tags: ['payroll'] },
    { id: 1012, text: 'Apartment Rent', amount: -16500, type: 'expense', date: `${lastMonth}-02`, category: 'Rent', accountId: 'acc-bank', tags: ['home'] },
    { id: 1013, text: 'Groceries & Dining', amount: -6200, type: 'expense', date: `${lastMonth}-09`, category: 'Food', accountId: 'acc-card', tags: ['dining'] },
    { id: 1014, text: 'Running Shoes', amount: -4299, type: 'expense', date: `${lastMonth}-14`, category: 'Shopping', accountId: 'acc-card', tags: ['fitness'] },
    { id: 1015, text: 'Streaming & Movie Tickets', amount: -1450, type: 'expense', date: `${lastMonth}-19`, category: 'Entertainment', accountId: 'acc-bank' },
    { id: 1016, text: 'Monthly Tech Salary', amount: 62000, type: 'income', date: `${twoMonthsAgo}-01`, category: 'Salary', accountId: 'acc-bank', tags: ['payroll'] },
    { id: 1017, text: 'Apartment Rent', amount: -16500, type: 'expense', date: `${twoMonthsAgo}-02`, category: 'Rent', accountId: 'acc-bank', tags: ['home'] },
    { id: 1018, text: 'Online Course Subscription', amount: -3200, type: 'expense', date: `${twoMonthsAgo}-11`, category: 'Education', accountId: 'acc-card' },
    { id: 1019, text: 'Groceries', amount: -5100, type: 'expense', date: `${twoMonthsAgo}-16`, category: 'Food', accountId: 'acc-bank', tags: ['essentials'] }
  ];

  const recurringTransactions: RecurringRule[] = [
    {
      id: 2001,
      text: 'Apartment Rent',
      amount: -16500,
      type: 'expense',
      date: `${thisMonth}-02`,
      category: 'Rent',
      accountId: 'acc-bank',
      recurrence: 'monthly',
      recurrenceEndDate: addMonthsClamped(`${thisMonth}-02`, 12),
      lastGeneratedDate: `${thisMonth}-02`,
      tags: ['home']
    }
  ];

  const budgets: Budget[] = [
    { id: 3001, category: 'Food', limit: 6000, month: thisMonth },
    { id: 3002, category: 'Rent', limit: 16500, month: thisMonth },
    { id: 3003, category: 'Utilities', limit: 3000, month: thisMonth },
    { id: 3004, category: 'Transport', limit: 2500, month: thisMonth }
  ];

  const goals: SavingsGoal[] = [
    { id: 4001, name: 'Emergency Fund (6 mo)', targetAmount: 180000, savedAmount: 112000, targetDate: addMonthsClamped(todayStr, 8) },
    { id: 4002, name: 'MacBook / Work Setup', targetAmount: 120000, savedAmount: 54000, targetDate: addMonthsClamped(todayStr, 5) }
  ];

  const autoRules: AutoCategoryRule[] = [
    { id: 5001, keyword: 'swiggy', category: 'Food', accountId: 'acc-bank', tag: 'dining' },
    { id: 5002, keyword: 'metro', category: 'Transport', accountId: 'acc-cash', tag: 'commute' }
  ];

  return {
    transactions,
    recurringTransactions,
    budgets,
    categories: [...DEFAULT_CATEGORIES].sort(),
    accounts,
    goals,
    autoRules,
    settings: { ...DEFAULT_SETTINGS }
  };
}

export type TransactionType = 'income' | 'expense' | 'transfer';

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export type AccountType = 'bank' | 'cash' | 'card' | 'wallet';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type LanguageCode = 'en' | 'hi' | 'gu';

export type ThemeAccent = 'jade' | 'cobalt' | 'graphite' | 'amber' | 'crimson' | 'indigo';

export type ThemeSurface = 'paper' | 'mercury' | 'copilot' | 'cloud';

export type FilterPeriod = 'all' | 'today' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'custom';

export type SortOrder = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

export interface SplitAllocation {
  category: string;
  amount: number;
}

export interface IouInfo {
  counterparty: string;
  owedAmount: number;
  settled: boolean;
}

export interface AutoCategoryRule {
  id: number;
  keyword: string;
  category: string;
  accountId?: string;
  tag?: string;
  type?: TransactionType;
}

export interface Transaction {
  id: number;
  text: string;
  amount: number;
  type: TransactionType;
  date: string;
  category: string;
  accountId: string;
  toAccountId?: string;
  goalId?: number;
  goalName?: string;
  notes?: string;
  tags?: string[];
  splits?: SplitAllocation[];
  iou?: IouInfo;
  receiptId?: string;
  recurrentParentId?: number;
}

export interface RecurringRule {
  id: number;
  text: string;
  amount: number;
  type: TransactionType;
  date: string;
  category: string;
  accountId: string;
  notes?: string;
  tags?: string[];
  recurrence: Exclude<RecurrenceFrequency, 'none'>;
  recurrenceEndDate: string;
  lastGeneratedDate?: string;
  paused?: boolean;
  isSubscription?: boolean;
}

export interface Budget {
  id: number;
  category: string;
  limit: number;
  month: string;
  rollover?: boolean;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number;
  creditLimit?: number;
  statementDay?: number;
}

export interface SavingsGoal {
  id: number;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  themeAccent: ThemeAccent | string;
  themeSurface?: ThemeSurface;
  darkMode: boolean;
  privacyMode: boolean;
  lang: LanguageCode;
  pinHash?: string;
  payCycleStartDay?: number;
}

export interface FinanceStateSnapshot {
  transactions: Transaction[];
  recurringTransactions: RecurringRule[];
  budgets: Budget[];
  categories: string[];
  accounts: Account[];
  goals: SavingsGoal[];
  autoRules?: AutoCategoryRule[];
  settings: AppSettings;
}

export interface LedgerFilterOptions {
  period?: FilterPeriod;
  todayStr?: string;
  startDate?: string;
  endDate?: string;
  type?: TransactionType | 'all';
  category?: string;
  accountId?: string;
  tag?: string;
  search?: string;
  sortBy?: SortOrder;
}

export interface SmartInsight {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  detail: string;
}

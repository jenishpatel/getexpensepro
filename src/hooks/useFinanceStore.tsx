import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { toast } from 'sonner';
import type {
  Account,
  AppSettings,
  AutoCategoryRule,
  Budget,
  FinanceStateSnapshot,
  LanguageCode,
  RecurringRule,
  SavingsGoal,
  Transaction
} from '../types/finance.ts';
import {
  applyBulkTransactionUpdate,
  buildDuplicatedTransaction,
  buildGoalContribution,
  copyBudgetsFromMonth
} from '../core/finance.ts';
import { addMonthsClamped, getLocalDateString } from '../core/formatters.ts';
import { generatePendingInstances } from '../core/recurrence.ts';
import {
  createDemoDataset,
  DEFAULT_CATEGORIES,
  DEFAULT_SETTINGS,
  hashPinCode,
  migrateLegacyState,
  validateBackupPayload,
  verifyPinCode
} from '../core/storage.ts';
import { decryptBackupText, encryptBackupText } from '../core/crypto.ts';
import { importCsvText, importMappedCsvRows, serializeCsv, type BankCsvMapping } from '../core/csv.ts';
import { deleteReceiptDataUrl, getAllReceiptEntries, pruneOrphanedReceipts, restoreReceiptEntries } from '../services/receiptsDb.ts';
import { LANG_ORDER, translate } from '../hooks/useI18n.tsx';
import { applyThemeState, downloadTextFile, generateID, normalizeAccentTheme } from '../utils/themes.ts';

function safeParseStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadInitialState(): FinanceStateSnapshot {
  const legacyDark = localStorage.getItem('theme') === 'dark-mode';
  const legacyAccent = localStorage.getItem('selectedTheme') || 'jade';
  const storedSettings = safeParseStorage<Partial<AppSettings> | null>('expensepro_settings', null);

  const raw = {
    transactions: safeParseStorage('transactions', []),
    recurringTransactions: safeParseStorage('recurringTransactions', []),
    budgets: safeParseStorage('budgets', []),
    categories: safeParseStorage('categories', null),
    accounts: safeParseStorage('expensepro_accounts', null),
    goals: safeParseStorage('expensepro_goals', []),
    autoRules: safeParseStorage('expensepro_auto_rules', []),
    settings: storedSettings || {
      ...DEFAULT_SETTINGS,
      themeAccent: normalizeAccentTheme(legacyAccent),
      darkMode: legacyDark || legacyAccent === 'dark',
      lang: (localStorage.getItem('lang') as LanguageCode) || 'en'
    }
  };

  const migrated = migrateLegacyState(raw);
  const { generated, updatedTemplates } = generatePendingInstances(
    migrated.recurringTransactions,
    migrated.transactions,
    getLocalDateString(),
    generateID
  );

  return {
    ...migrated,
    transactions: [...migrated.transactions, ...generated],
    recurringTransactions: updatedTemplates
  };
}

function persistState(state: FinanceStateSnapshot): void {
  try {
    localStorage.setItem('transactions', JSON.stringify(state.transactions));
    localStorage.setItem('recurringTransactions', JSON.stringify(state.recurringTransactions));
    localStorage.setItem('categories', JSON.stringify(state.categories));
    localStorage.setItem('budgets', JSON.stringify(state.budgets));
    localStorage.setItem('expensepro_accounts', JSON.stringify(state.accounts));
    localStorage.setItem('expensepro_goals', JSON.stringify(state.goals));
    localStorage.setItem('expensepro_auto_rules', JSON.stringify(state.autoRules || []));
    localStorage.setItem('expensepro_settings', JSON.stringify(state.settings));
    localStorage.setItem('lang', state.settings.lang);
  } catch (err) {
    console.error('Failed to persist state:', err);
    toast.error('Storage quota exceeded. Please download a JSON backup.');
  }
}

interface FinanceStoreContextValue {
  state: FinanceStateSnapshot;
  isLocked: boolean;
  isDemoMode: boolean;
  needsBackupNudge: boolean;
  snoozeBackupNudge: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  lockNow: () => void;
  enablePinLock: (pin: string) => Promise<void>;
  disablePinLock: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  cycleLanguage: () => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: number, patch: Partial<Transaction>) => void;
  deleteTransactionWithUndo: (id: number) => void;
  duplicateTransaction: (id: number) => void;
  bulkUpdateTransactions: (ids: number[], patch: { category?: string; accountId?: string }) => void;
  bulkDeleteTransactions: (ids: number[]) => void;
  addRecurringRule: (rule: Omit<RecurringRule, 'id'>) => void;
  updateRecurringRule: (id: number, patch: Partial<RecurringRule>) => void;
  toggleRecurringPause: (id: number) => boolean;
  recordRecurringNow: (id: number, dateStr?: string) => 'recorded' | 'already-recorded' | 'missing';
  deleteRecurringRule: (id: number) => void;
  addBudget: (b: Omit<Budget, 'id'>) => void;
  updateBudget: (b: Budget) => void;
  deleteBudget: (id: number) => void;
  copyPreviousMonthBudgets: (targetMonth: string) => { status: 'no-source' | 'all-exist' | 'copied'; count: number };
  addAccount: (acc: Omit<Account, 'id'>) => void;
  updateAccount: (acc: Account) => void;
  deleteAccount: (id: string) => boolean;
  addGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  updateGoal: (goal: SavingsGoal) => void;
  contributeGoal: (goalId: number, accountId: string, amount: number) => void;
  deleteGoal: (id: number) => void;
  addCategory: (name: string) => boolean;
  deleteCategory: (name: string) => boolean;
  loadDemoData: () => void;
  exitDemoAndStartFresh: () => void;
  resetAllData: () => void;
  exportAllCsv: () => void;
  exportFilteredCsv: (slice: Transaction[]) => void;
  importCsvFile: (file: File) => Promise<void>;
  importMappedBankCsv: (rows: string[][], mapping: BankCsvMapping, skipDuplicates: boolean) => number;
  addAutoRule: (rule: Omit<AutoCategoryRule, 'id'>) => void;
  deleteAutoRule: (id: number) => void;
  markIouSettled: (id: number) => void;
  exportJsonBackup: () => Promise<void>;
  importJsonFile: (file: File) => Promise<void>;
  exportEncryptedBackup: (passphrase: string) => Promise<boolean>;
  importEncryptedBackupFile: (file: File, passphrase: string) => Promise<boolean>;
}

const FinanceStoreContext = createContext<FinanceStoreContextValue | null>(null);

export const FinanceStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<FinanceStateSnapshot>(loadInitialState);
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(state.settings.pinHash));
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('expensepro_demo_mode') === '1';
    } catch {
      return false;
    }
  });
  const [lastBackupAt, setLastBackupAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('expensepro_last_backup_at') || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [nudgeDismissedAt, setNudgeDismissedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('expensepro_backup_nudge_dismiss') || '0') || 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
  }, []);

  useEffect(() => {
    persistState(state);
  }, [state]);

  useEffect(() => {
    try {
      if (isDemoMode) {
        localStorage.setItem('expensepro_demo_mode', '1');
      } else {
        localStorage.removeItem('expensepro_demo_mode');
      }
    } catch {
      // Ignore storage restriction
    }
  }, [isDemoMode]);

  useEffect(() => {
    applyThemeState(state.settings.themeAccent, state.settings.darkMode, state.settings.themeSurface);
    document.documentElement.lang = state.settings.lang;
  }, [state.settings.themeAccent, state.settings.darkMode, state.settings.themeSurface, state.settings.lang]);

  const tr = useCallback(
    (key: string, fallback: string) => translate(state.settings.lang, key, fallback),
    [state.settings.lang]
  );

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial }
    }));
  }, []);

  const cycleLanguage = useCallback(() => {
    setState((prev) => {
      const idx = LANG_ORDER.indexOf(prev.settings.lang);
      const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
      return { ...prev, settings: { ...prev.settings, lang: next } };
    });
  }, []);

  const unlockWithPin = useCallback(async (pin: string) => {
    const hash = state.settings.pinHash || '';
    const ok = await verifyPinCode(pin, hash);
    if (ok) setIsLocked(false);
    return ok;
  }, [state.settings.pinHash]);

  const lockNow = useCallback(() => {
    if (state.settings.pinHash) setIsLocked(true);
  }, [state.settings.pinHash]);

  const enablePinLock = useCallback(async (pin: string) => {
    const pinHash = await hashPinCode(pin);
    setState((prev) => ({ ...prev, settings: { ...prev.settings, pinHash } }));
  }, []);

  const disablePinLock = useCallback(() => {
    setState((prev) => {
      const { pinHash: _ignored, ...rest } = prev.settings;
      return { ...prev, settings: rest };
    });
    setIsLocked(false);
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, 'id'>) => {
    setState((prev) => ({
      ...prev,
      transactions: [{ ...tx, id: generateID() }, ...prev.transactions]
    }));
  }, []);

  const updateTransaction = useCallback((id: number, patch: Partial<Transaction>) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t))
    }));
  }, []);

  const deleteTransactionWithUndo = useCallback((id: number) => {
    const snapshot = state.transactions.find((t) => t.id === id);
    if (!snapshot) return;
    let restored = false;
    const cleanupReceipt = () => {
      if (!restored && snapshot.receiptId) {
        void deleteReceiptDataUrl(snapshot.receiptId);
      }
    };
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id)
    }));
    toast(`Deleted "${snapshot.text}"`, {
      duration: 5200,
      onAutoClose: cleanupReceipt,
      onDismiss: cleanupReceipt,
      action: {
        label: tr('undo', 'Undo'),
        onClick: () => {
          restored = true;
          setState((prev) => {
            if (prev.transactions.some((t) => t.id === snapshot.id)) return prev;
            return { ...prev, transactions: [snapshot, ...prev.transactions] };
          });
          toast.success(tr('recordedNow', 'Transaction restored.'));
        }
      }
    });
  }, [state.transactions, tr]);

  const duplicateTransaction = useCallback((id: number) => {
    setState((prev) => {
      const existing = prev.transactions.find((t) => t.id === id);
      const copy = buildDuplicatedTransaction(existing, generateID(), getLocalDateString());
      if (!copy) return prev;
      return { ...prev, transactions: [copy, ...prev.transactions] };
    });
    toast.success(tr('txDuplicated', 'Transaction duplicated!'));
  }, [tr]);

  const bulkUpdateTransactions = useCallback((ids: number[], patch: { category?: string; accountId?: string }) => {
    if (ids.length === 0) return;
    setState((prev) => ({
      ...prev,
      transactions: applyBulkTransactionUpdate(prev.transactions, ids, patch)
    }));
  }, []);

  const bulkDeleteTransactions = useCallback((ids: number[]) => {
    const idSet = new Set(ids);
    const toRemove = state.transactions.filter((t) => idSet.has(t.id));
    toRemove.forEach((tx) => {
      if (tx.receiptId) void deleteReceiptDataUrl(tx.receiptId);
    });
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => !idSet.has(t.id))
    }));
    toast.success(`Deleted ${toRemove.length} transaction${toRemove.length === 1 ? '' : 's'}.`);
  }, [state.transactions]);

  const addRecurringRule = useCallback((rule: Omit<RecurringRule, 'id'>) => {
    setState((prev) => {
      const nextRules = [...prev.recurringTransactions, { ...rule, id: generateID(), paused: Boolean(rule.paused) }];
      const { generated, updatedTemplates } = generatePendingInstances(nextRules, prev.transactions, getLocalDateString(), generateID);
      return {
        ...prev,
        recurringTransactions: updatedTemplates,
        transactions: [...prev.transactions, ...generated]
      };
    });
  }, []);

  const updateRecurringRule = useCallback((id: number, patch: Partial<RecurringRule>) => {
    setState((prev) => {
      const nextRules = prev.recurringTransactions.map((r) => (r.id === id ? { ...r, ...patch } : r));
      const { generated, updatedTemplates } = generatePendingInstances(nextRules, prev.transactions, getLocalDateString(), generateID);
      return {
        ...prev,
        recurringTransactions: updatedTemplates,
        transactions: [...prev.transactions, ...generated]
      };
    });
  }, []);

  const toggleRecurringPause = useCallback((id: number) => {
    let nextPausedState = false;
    setState((prev) => {
      const nextRules = prev.recurringTransactions.map((r) => {
        if (r.id !== id) return r;
        nextPausedState = !Boolean(r.paused);
        return { ...r, paused: nextPausedState };
      });
      if (!nextPausedState) {
        const { generated, updatedTemplates } = generatePendingInstances(nextRules, prev.transactions, getLocalDateString(), generateID);
        return {
          ...prev,
          recurringTransactions: updatedTemplates,
          transactions: [...prev.transactions, ...generated]
        };
      }
      return { ...prev, recurringTransactions: nextRules };
    });
    return nextPausedState;
  }, []);

  const recordRecurringNow = useCallback((id: number, dateStr = getLocalDateString()): 'recorded' | 'already-recorded' | 'missing' => {
    const tpl = state.recurringTransactions.find((r) => r.id === id);
    if (!tpl) return 'missing';
    if (state.transactions.some((t) => t.recurrentParentId === tpl.id && t.date === dateStr)) {
      return 'already-recorded';
    }
    const entry: Transaction = {
      id: generateID(),
      text: tpl.text,
      amount: tpl.amount,
      type: tpl.type || (tpl.amount < 0 ? 'expense' : 'income'),
      date: dateStr,
      category: tpl.category,
      accountId: tpl.accountId || state.accounts[0]?.id || 'acc-bank',
      notes: tpl.notes || '',
      tags: tpl.tags,
      recurrentParentId: tpl.id
    };
    setState((prev) => ({
      ...prev,
      transactions: [entry, ...prev.transactions]
    }));
    return 'recorded';
  }, [state.recurringTransactions, state.transactions, state.accounts]);

  const deleteRecurringRule = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      recurringTransactions: prev.recurringTransactions.filter((r) => r.id !== id),
      transactions: prev.transactions.filter((t) => t.recurrentParentId !== id)
    }));
    toast.success('Recurring rule and its generated entries deleted.');
  }, []);

  const addBudget = useCallback((b: Omit<Budget, 'id'>) => {
    setState((prev) => ({ ...prev, budgets: [...prev.budgets, { ...b, id: generateID() }] }));
  }, []);

  const updateBudget = useCallback((updated: Budget) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.map((b) => (b.id === updated.id ? updated : b))
    }));
  }, []);

  const deleteBudget = useCallback((id: number) => {
    setState((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }));
  }, []);

  const copyPreviousMonthBudgets = useCallback((targetMonth: string) => {
    const sourceMonth = addMonthsClamped(`${targetMonth}-01`, -1).slice(0, 7);
    const hasSource = state.budgets.some((b) => b.month === sourceMonth);
    if (!hasSource) return { status: 'no-source' as const, count: 0 };
    const created = copyBudgetsFromMonth(state.budgets, sourceMonth, targetMonth, generateID);
    if (created.length === 0) return { status: 'all-exist' as const, count: 0 };
    setState((prev) => ({ ...prev, budgets: [...prev.budgets, ...created] }));
    return { status: 'copied' as const, count: created.length };
  }, [state.budgets]);

  const addAccount = useCallback((acc: Omit<Account, 'id'>) => {
    const id = `acc-${generateID()}`;
    setState((prev) => ({ ...prev, accounts: [...prev.accounts, { ...acc, id }] }));
  }, []);

  const updateAccount = useCallback((updated: Account) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === updated.id ? updated : a))
    }));
  }, []);

  const deleteAccount = useCallback((id: string) => {
    if (state.accounts.length <= 1) {
      toast.error('At least one account is required.');
      return false;
    }
    const fallback = state.accounts.find((a) => a.id !== id)!;
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
      transactions: prev.transactions.map((t) => ({
        ...t,
        accountId: t.accountId === id ? fallback.id : t.accountId,
        toAccountId: t.toAccountId === id ? fallback.id : t.toAccountId
      }))
    }));
    return true;
  }, [state.accounts]);

  const addGoal = useCallback((goal: Omit<SavingsGoal, 'id'>) => {
    setState((prev) => ({ ...prev, goals: [...prev.goals, { ...goal, id: generateID() }] }));
  }, []);

  const updateGoal = useCallback((updated: SavingsGoal) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === updated.id ? updated : g))
    }));
  }, []);

  const contributeGoal = useCallback((goalId: number, accountId: string, amount: number) => {
    setState((prev) => {
      const target = prev.goals.find((g) => g.id === goalId);
      if (!target) return prev;
      const res = buildGoalContribution({
        goal: target,
        accountId,
        amount,
        dateStr: getLocalDateString(),
        txId: generateID()
      });
      if (!res) return prev;
      return {
        ...prev,
        goals: prev.goals.map((g) => (g.id === goalId ? res.updatedGoal : g)),
        transactions: res.transaction ? [res.transaction, ...prev.transactions] : prev.transactions
      };
    });
  }, []);

  const deleteGoal = useCallback((id: number) => {
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
  }, []);

  const addCategory = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed || state.categories.includes(trimmed)) return false;
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, trimmed].sort()
    }));
    return true;
  }, [state.categories]);

  const deleteCategory = useCallback((name: string) => {
    if (DEFAULT_CATEGORIES.includes(name)) return false;
    setState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name)
    }));
    return true;
  }, []);

  const loadDemoData = useCallback(() => {
    const demo = createDemoDataset(getLocalDateString());
    setState((prev) => ({
      ...demo,
      settings: { ...prev.settings }
    }));
    setIsDemoMode(true);
    toast.success('Sample data loaded! Explore your dashboard, budgets, and goals.');
  }, []);

  const exitDemoAndStartFresh = useCallback(() => {
    state.transactions.forEach((tx) => {
      if (tx.receiptId) void deleteReceiptDataUrl(tx.receiptId);
    });
    const fresh = migrateLegacyState({});
    setState((prev) => ({
      ...fresh,
      settings: { ...prev.settings, pinHash: undefined }
    }));
    setIsLocked(false);
    setIsDemoMode(false);
    toast.success('Demo cleared — your personal ledger is ready!');
  }, [state.transactions]);

  const resetAllData = useCallback(() => {
    state.transactions.forEach((tx) => {
      if (tx.receiptId) void deleteReceiptDataUrl(tx.receiptId);
    });
    const fresh = migrateLegacyState({});
    setState((prev) => ({
      ...fresh,
      settings: { ...prev.settings, pinHash: undefined }
    }));
    setIsLocked(false);
    setIsDemoMode(false);
    toast.success('All data has been reset. Welcome to a fresh start!');
  }, [state.transactions]);

  const markBackupCompleted = useCallback(() => {
    const now = Date.now();
    setLastBackupAt(now);
    try {
      localStorage.setItem('expensepro_last_backup_at', String(now));
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const snoozeBackupNudge = useCallback(() => {
    const now = Date.now();
    setNudgeDismissedAt(now);
    try {
      localStorage.setItem('expensepro_backup_nudge_dismiss', String(now));
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const needsBackupNudge = React.useMemo(() => {
    if (isDemoMode || state.transactions.length < 15) return false;
    const now = Date.now();
    const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;
    const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
    if (lastBackupAt && now - lastBackupAt < FOURTEEN_DAYS) return false;
    if (nudgeDismissedAt && now - nudgeDismissedAt < SEVEN_DAYS) return false;
    return true;
  }, [isDemoMode, state.transactions.length, lastBackupAt, nudgeDismissedAt]);

  const exportAllCsv = useCallback(() => {
    if (state.transactions.length === 0 && state.recurringTransactions.length === 0) {
      toast.error('No data to export.');
      return;
    }
    const csv = serializeCsv(state.transactions, state.recurringTransactions, state.accounts);
    downloadTextFile(csv, `expensepro_transactions_${getLocalDateString()}.csv`, 'text/csv;charset=utf-8');
    markBackupCompleted();
    toast.success('Transactions exported to CSV!');
  }, [state.transactions, state.recurringTransactions, state.accounts, markBackupCompleted]);

  const exportFilteredCsv = useCallback((slice: Transaction[]) => {
    if (slice.length === 0) {
      toast.error('No filtered transactions to export.');
      return;
    }
    const csv = serializeCsv(slice, [], state.accounts);
    downloadTextFile(csv, `expensepro_filtered_${getLocalDateString()}.csv`, 'text/csv;charset=utf-8');
    toast.success(`Exported ${slice.length} filtered transaction${slice.length === 1 ? '' : 's'}!`);
  }, [state.accounts]);

  const importCsvFile = useCallback(async (file: File) => {
    const text = await file.text();
    const res = importCsvText(text, state.categories, state.accounts, generateID);
    if (res.transactions.length === 0 && res.templates.length === 0) {
      toast.error('No valid rows found in CSV.');
      return;
    }
    setState((prev) => ({
      ...prev,
      categories: [...new Set([...prev.categories, ...res.newCategories])].sort(),
      transactions: [...res.transactions, ...prev.transactions],
      recurringTransactions: [...prev.recurringTransactions, ...res.templates]
    }));
    const total = res.transactions.length + res.templates.length;
    const suffix = res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : '';
    toast.success(`Imported ${total} record${total === 1 ? '' : 's'}${suffix}.`);
  }, [state.categories, state.accounts]);

  const importMappedBankCsv = useCallback(
    (rows: string[][], mapping: BankCsvMapping, skipDuplicates: boolean): number => {
      const res = importMappedCsvRows({
        rows,
        mapping,
        existingCategories: state.categories,
        existingAccounts: state.accounts,
        existingTransactions: state.transactions,
        autoRules: state.autoRules || [],
        skipDuplicates,
        idGen: generateID
      });
      if (res.transactions.length === 0) {
        toast.info(
          res.duplicateSkippedCount > 0
            ? `All ${res.duplicateSkippedCount} rows already exist in your ledger.`
            : 'No valid rows matched the selected columns.'
        );
        return 0;
      }
      setState((prev) => ({
        ...prev,
        categories: [...new Set([...prev.categories, ...res.newCategories])].sort(),
        transactions: [...res.transactions, ...prev.transactions]
      }));
      toast.success(
        `Imported ${res.transactions.length} transactions` +
          (res.duplicateSkippedCount > 0 ? ` (${res.duplicateSkippedCount} duplicates skipped)` : '')
      );
      return res.transactions.length;
    },
    [state.categories, state.accounts, state.transactions, state.autoRules]
  );

  const addAutoRule = useCallback((rule: Omit<AutoCategoryRule, 'id'>) => {
    setState((prev) => ({
      ...prev,
      autoRules: [...(prev.autoRules || []), { ...rule, id: generateID() }]
    }));
  }, []);

  const deleteAutoRule = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      autoRules: (prev.autoRules || []).filter((r) => r.id !== id)
    }));
  }, []);

  const markIouSettled = useCallback((id: number) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === id && t.iou ? { ...t, iou: { ...t.iou, settled: true } } : t
      )
    }));
    toast.success('IOU marked as settled.');
  }, []);

  const buildFullBackupPayload = useCallback(async () => {
    const activeIds = new Set(state.transactions.map((t) => t.receiptId).filter((id): id is string => Boolean(id)));
    await pruneOrphanedReceipts(activeIds);
    const receipts = await getAllReceiptEntries();
    const payload: Record<string, unknown> = {
      version: 3,
      exportedAt: new Date().toISOString(),
      ...state
    };
    if (Object.keys(receipts).length > 0) {
      payload.receipts = receipts;
    }
    return JSON.stringify(payload, null, 2);
  }, [state]);

  const applyBackupJsonText = useCallback(async (jsonText: string, successMessage: string): Promise<boolean> => {
    const parsed = JSON.parse(jsonText) as unknown;
    const validation = validateBackupPayload(parsed);
    if (!validation.valid) {
      toast.error(validation.error || 'Invalid backup payload.');
      return false;
    }
    const rawObj = parsed as Record<string, unknown>;
    if (rawObj.receipts && typeof rawObj.receipts === 'object' && !Array.isArray(rawObj.receipts)) {
      await restoreReceiptEntries(rawObj.receipts as Record<string, string>);
    }
    const migrated = migrateLegacyState(rawObj);
    const { generated, updatedTemplates } = generatePendingInstances(
      migrated.recurringTransactions,
      migrated.transactions,
      getLocalDateString(),
      generateID
    );
    const nextState: FinanceStateSnapshot = {
      ...migrated,
      transactions: [...migrated.transactions, ...generated],
      recurringTransactions: updatedTemplates
    };
    setState(nextState);
    setIsLocked(Boolean(nextState.settings.pinHash));
    setIsDemoMode(false);
    toast.success(successMessage);
    return true;
  }, []);

  const exportJsonBackup = useCallback(async () => {
    const serialized = await buildFullBackupPayload();
    downloadTextFile(
      serialized,
      `expensepro_backup_${getLocalDateString()}.json`,
      'application/json;charset=utf-8'
    );
    markBackupCompleted();
    toast.success('Full JSON backup downloaded!');
  }, [buildFullBackupPayload, markBackupCompleted]);

  const importJsonFile = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      await applyBackupJsonText(text, 'Full backup restored successfully!');
    } catch {
      toast.error('Invalid JSON backup file.');
    }
  }, [applyBackupJsonText]);

  const exportEncryptedBackup = useCallback(async (passphrase: string): Promise<boolean> => {
    try {
      const serialized = await buildFullBackupPayload();
      const encrypted = await encryptBackupText(serialized, passphrase);
      downloadTextFile(
        encrypted,
        `expensepro_backup_${getLocalDateString()}.epbackup`,
        'application/json;charset=utf-8'
      );
      markBackupCompleted();
      toast.success('Password-encrypted backup downloaded!');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to encrypt backup.');
      return false;
    }
  }, [buildFullBackupPayload, markBackupCompleted]);

  const importEncryptedBackupFile = useCallback(
    async (file: File, passphrase: string): Promise<boolean> => {
      try {
        const plainJson = await decryptBackupText(await file.text(), passphrase);
        return await applyBackupJsonText(plainJson, 'Encrypted backup decrypted & restored!');
      } catch {
        toast.error('Wrong passphrase or invalid encrypted backup file.');
        return false;
      }
    },
    [applyBackupJsonText]
  );

  return (
    <FinanceStoreContext.Provider
      value={{
        state,
        isLocked,
        isDemoMode,
        needsBackupNudge,
        snoozeBackupNudge,
        unlockWithPin,
        lockNow,
        enablePinLock,
        disablePinLock,
        updateSettings,
        cycleLanguage,
        addTransaction,
        updateTransaction,
        deleteTransactionWithUndo,
        duplicateTransaction,
        bulkUpdateTransactions,
        bulkDeleteTransactions,
        addRecurringRule,
        updateRecurringRule,
        toggleRecurringPause,
        recordRecurringNow,
        deleteRecurringRule,
        addBudget,
        updateBudget,
        deleteBudget,
        copyPreviousMonthBudgets,
        addAccount,
        updateAccount,
        deleteAccount,
        addGoal,
        updateGoal,
        contributeGoal,
        deleteGoal,
        addCategory,
        deleteCategory,
        loadDemoData,
        exitDemoAndStartFresh,
        resetAllData,
        exportAllCsv,
        exportFilteredCsv,
        importCsvFile,
        importMappedBankCsv,
        addAutoRule,
        deleteAutoRule,
        markIouSettled,
        exportJsonBackup,
        importJsonFile,
        exportEncryptedBackup,
        importEncryptedBackupFile
      }}
    >
      <Tooltip.Provider delayDuration={350} skipDelayDuration={250}>
        {children}
      </Tooltip.Provider>
    </FinanceStoreContext.Provider>
  );
};

export function useFinanceStore(): FinanceStoreContextValue {
  const ctx = useContext(FinanceStoreContext);
  if (!ctx) throw new Error('useFinanceStore must be used inside FinanceStoreProvider');
  return ctx;
}

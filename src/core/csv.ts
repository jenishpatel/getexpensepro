import type {
  Account,
  AutoCategoryRule,
  RecurrenceFrequency,
  RecurringRule,
  SplitAllocation,
  Transaction,
  TransactionType
} from '../types/finance.ts';
import { matchAutoCategoryRule } from './finance.ts';
import { normalizeTags, parseLocalDate, sanitizeCsvCell } from './formatters.ts';

const EXPORT_HEADERS = [
  'Date',
  'Description',
  'Amount',
  'Category',
  'Type',
  'Account',
  'ToAccount',
  'RecurrenceType',
  'RecurrenceEndDate',
  'TemplateRef',
  'IsRecurringInstance',
  'Tags',
  'Splits'
];

function formatCsvField(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsv(text: string): string[][] {
  const clean = String(text ?? '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell !== '' || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
  }

  return rows;
}

export function serializeCsv(
  transactions: Transaction[],
  recurringTemplates: RecurringRule[],
  accounts: Account[] = []
): string {
  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));
  const lines = [EXPORT_HEADERS.join(',')];

  transactions.forEach((t) => {
    const type: TransactionType = t.type || (t.amount < 0 ? 'expense' : 'income');
    const tagsStr = Array.isArray(t.tags) && t.tags.length > 0 ? t.tags.join('|') : '';
    const splitsStr = Array.isArray(t.splits) && t.splits.length > 0
      ? t.splits.map((s) => `${s.category}:${s.amount}`).join('|')
      : '';
    const row = [
      t.date,
      sanitizeCsvCell(t.text),
      Number(t.amount).toFixed(2),
      sanitizeCsvCell(t.category || 'Other'),
      type,
      sanitizeCsvCell(accountNameById.get(t.accountId) || ''),
      sanitizeCsvCell(t.toAccountId ? accountNameById.get(t.toAccountId) || '' : ''),
      '',
      '',
      t.recurrentParentId ? String(t.recurrentParentId) : '',
      t.recurrentParentId ? 'Yes' : 'No',
      sanitizeCsvCell(tagsStr),
      sanitizeCsvCell(splitsStr)
    ].map(formatCsvField);
    lines.push(row.join(','));
  });

  recurringTemplates.forEach((tpl) => {
    const type: TransactionType = tpl.type || (tpl.amount < 0 ? 'expense' : 'income');
    const tagsStr = Array.isArray(tpl.tags) && tpl.tags.length > 0 ? tpl.tags.join('|') : '';
    const row = [
      tpl.date,
      sanitizeCsvCell(tpl.text),
      Number(tpl.amount).toFixed(2),
      sanitizeCsvCell(tpl.category || 'Other'),
      type,
      sanitizeCsvCell(accountNameById.get(tpl.accountId) || ''),
      '',
      tpl.recurrence,
      tpl.recurrenceEndDate,
      String(tpl.id),
      'Template',
      sanitizeCsvCell(tagsStr),
      ''
    ].map(formatCsvField);
    lines.push(row.join(','));
  });

  return lines.join('\n');
}

function parseSerializedSplits(raw: string | undefined): SplitAllocation[] | undefined {
  if (!raw) return undefined;
  const parts = raw
    .split('|')
    .map((entry) => {
      const sep = entry.lastIndexOf(':');
      if (sep === -1) return null;
      const category = entry.slice(0, sep).trim();
      const amount = Number(entry.slice(sep + 1));
      if (!category || !Number.isFinite(amount) || amount <= 0) return null;
      return { category, amount };
    })
    .filter((item): item is SplitAllocation => item !== null);
  return parts.length >= 2 ? parts : undefined;
}

export function importCsvText(
  text: string,
  existingCategories: string[] = [],
  existingAccounts: Account[] = [],
  idGen: () => number
): { transactions: Transaction[]; templates: RecurringRule[]; newCategories: string[]; skippedCount: number } {
  const rows = parseCsv(text);
  if (rows.length <= 1) {
    return { transactions: [], templates: [], newCategories: [], skippedCount: 0 };
  }

  const headers = rows[0];
  const defaultAccountId = existingAccounts[0]?.id || 'acc-bank';
  const accountIdByName = new Map(existingAccounts.map((a) => [a.name.toLowerCase(), a.id]));
  const templateIdMap = new Map<string, number>();
  const newCategories = new Set<string>();
  const pendingTransactions: Array<Transaction & { oldTemplateRef?: string }> = [];
  const templates: RecurringRule[] = [];
  let skippedCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const values = rows[i];
    if (values.length !== headers.length) {
      skippedCount++;
      continue;
    }

    const rowData: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rowData[h] = values[idx];
    });

    const date = rowData.Date;
    const description = rowData.Description;
    const rawAmount = parseFloat(rowData.Amount);
    const category = rowData.Category || 'Other';

    if (!date || !parseLocalDate(date) || !description || Number.isNaN(rawAmount)) {
      skippedCount++;
      continue;
    }

    const explicitType = (rowData.Type || '').toLowerCase();
    const type: TransactionType = (explicitType === 'income' || explicitType === 'expense' || explicitType === 'transfer')
      ? explicitType
      : rawAmount < 0
        ? 'expense'
        : 'income';

    const signedAmount = type === 'expense' ? -Math.abs(rawAmount) : Math.abs(rawAmount);
    const accountId = rowData.Account
      ? accountIdByName.get(rowData.Account.toLowerCase()) || defaultAccountId
      : defaultAccountId;
    const toAccountId = type === 'transfer' && rowData.ToAccount
      ? accountIdByName.get(rowData.ToAccount.toLowerCase())
      : undefined;

    if (category && !existingCategories.includes(category)) {
      newCategories.add(category);
    }

    const parsedTags = rowData.Tags ? normalizeTags(rowData.Tags.split('|')) : undefined;
    const splits = parseSerializedSplits(rowData.Splits);
    splits?.forEach((s) => {
      if (!existingCategories.includes(s.category)) newCategories.add(s.category);
    });

    if (rowData.IsRecurringInstance === 'Template') {
      const newTplId = idGen();
      if (rowData.TemplateRef) {
        templateIdMap.set(rowData.TemplateRef, newTplId);
      }
      const rec = (rowData.RecurrenceType || 'monthly') as Exclude<RecurrenceFrequency, 'none'>;
      templates.push({
        id: newTplId,
        text: description,
        amount: signedAmount,
        type,
        date,
        category,
        accountId,
        tags: parsedTags,
        recurrence: ['daily', 'weekly', 'monthly', 'yearly'].includes(rec) ? rec : 'monthly',
        recurrenceEndDate: rowData.RecurrenceEndDate || date,
        lastGeneratedDate: date
      });
    } else {
      pendingTransactions.push({
        id: idGen(),
        text: description,
        amount: signedAmount,
        type,
        date,
        category,
        accountId,
        toAccountId,
        tags: parsedTags,
        splits,
        oldTemplateRef: rowData.IsRecurringInstance === 'Yes'
          ? rowData.TemplateRef || rowData.RecurrentParentId || ''
          : ''
      });
    }
  }

  const transactions: Transaction[] = pendingTransactions.map(({ oldTemplateRef, ...tx }) => {
    if (oldTemplateRef && templateIdMap.has(oldTemplateRef)) {
      return { ...tx, recurrentParentId: templateIdMap.get(oldTemplateRef) };
    }
    return tx;
  });

  return {
    transactions,
    templates,
    newCategories: [...newCategories].sort(),
    skippedCount
  };
}

export type BankCsvDateFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';

export interface BankCsvMapping {
  dateCol: number;
  descriptionCol: number;
  amountCol?: number;
  debitCol?: number;
  creditCol?: number;
  categoryCol?: number;
  accountCol?: number;
  dateFormat: BankCsvDateFormat;
}

export function parseCsvDateFlexible(raw: string, format: BankCsvDateFormat = 'YYYY-MM-DD'): string | null {
  const clean = String(raw ?? '').trim().replace(/\//g, '-');
  if (!clean) return null;
  if (format === 'YYYY-MM-DD') {
    return parseLocalDate(clean) ? clean : null;
  }
  const parts = clean.split('-');
  if (parts.length !== 3) return null;
  const [a, b, year] = parts.map((p) => p.padStart(2, '0'));
  const normalized = format === 'DD/MM/YYYY' ? `${year}-${b}-${a}` : `${year}-${a}-${b}`;
  return parseLocalDate(normalized) ? normalized : null;
}

export function buildTxFingerprint(date: string, signedAmount: number, description: string): string {
  return `${date}|${signedAmount.toFixed(2)}|${String(description ?? '').trim().toLowerCase()}`;
}

export function importMappedCsvRows({
  rows,
  mapping,
  existingCategories = [],
  existingAccounts = [],
  existingTransactions = [],
  autoRules = [],
  skipDuplicates = true,
  idGen
}: {
  rows: string[][];
  mapping: BankCsvMapping;
  existingCategories?: string[];
  existingAccounts?: Account[];
  existingTransactions?: Transaction[];
  autoRules?: AutoCategoryRule[];
  skipDuplicates?: boolean;
  idGen: () => number;
}): { transactions: Transaction[]; newCategories: string[]; skippedCount: number; duplicateSkippedCount: number } {
  if (rows.length <= 1) {
    return { transactions: [], newCategories: [], skippedCount: 0, duplicateSkippedCount: 0 };
  }

  const defaultAccountId = existingAccounts[0]?.id || 'acc-bank';
  const accountByName = new Map(existingAccounts.map((a) => [a.name.toLowerCase(), a.id]));
  const existingFingerprints = new Set(
    existingTransactions.map((t) => buildTxFingerprint(t.date, Number(t.amount) || 0, t.text))
  );
  const newCategories = new Set<string>();
  const transactions: Transaction[] = [];
  let skippedCount = 0;
  let duplicateSkippedCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const date = parseCsvDateFlexible(r[mapping.dateCol] || '', mapping.dateFormat);
    const desc = String(r[mapping.descriptionCol] || '').trim();
    if (!date || !desc) {
      skippedCount++;
      continue;
    }

    let signedAmount = Number.NaN;
    if (mapping.debitCol !== undefined || mapping.creditCol !== undefined) {
      const debitVal = mapping.debitCol !== undefined ? parseFloat(String(r[mapping.debitCol] || '').replace(/,/g, '')) : Number.NaN;
      const creditVal = mapping.creditCol !== undefined ? parseFloat(String(r[mapping.creditCol] || '').replace(/,/g, '')) : Number.NaN;
      if (Number.isFinite(creditVal) && creditVal > 0) signedAmount = Math.abs(creditVal);
      else if (Number.isFinite(debitVal) && debitVal > 0) signedAmount = -Math.abs(debitVal);
    } else if (mapping.amountCol !== undefined) {
      const val = parseFloat(String(r[mapping.amountCol] || '').replace(/,/g, ''));
      if (Number.isFinite(val) && val !== 0) signedAmount = val;
    }

    if (!Number.isFinite(signedAmount) || signedAmount === 0) {
      skippedCount++;
      continue;
    }

    const type: TransactionType = signedAmount < 0 ? 'expense' : 'income';
    const fp = buildTxFingerprint(date, signedAmount, desc);
    if (skipDuplicates && existingFingerprints.has(fp)) {
      duplicateSkippedCount++;
      continue;
    }

    const matchedRule = matchAutoCategoryRule(desc, autoRules);
    const rawCat = mapping.categoryCol !== undefined ? String(r[mapping.categoryCol] || '').trim() : '';
    const category = rawCat || matchedRule?.category || (type === 'income' ? 'Salary' : 'Other');
    if (category && !existingCategories.includes(category)) {
      newCategories.add(category);
    }

    const rawAcc = mapping.accountCol !== undefined ? String(r[mapping.accountCol] || '').trim() : '';
    const accountId =
      (rawAcc ? accountByName.get(rawAcc.toLowerCase()) : undefined) || matchedRule?.accountId || defaultAccountId;

    transactions.push({
      id: idGen(),
      text: desc,
      amount: signedAmount,
      type,
      date,
      category,
      accountId,
      tags: matchedRule?.tag ? [matchedRule.tag] : undefined
    });
  }

  return {
    transactions,
    newCategories: [...newCategories].sort(),
    skippedCount,
    duplicateSkippedCount
  };
}

import type { CurrencyCode } from '../types/finance.ts';

const CURRENCY_CONFIG: Record<CurrencyCode, { locale: string; symbol: string }> = {
  INR: { locale: 'en-IN', symbol: '₹' },
  USD: { locale: 'en-US', symbol: '$' },
  EUR: { locale: 'en-IE', symbol: '€' },
  GBP: { locale: 'en-GB', symbol: '£' }
};

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalMonthString(date: Date = new Date()): string {
  return getLocalDateString(date).slice(0, 7);
}

export function parseLocalDate(dateStr: unknown): Date | null {
  if (typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month || parsed.getDate() !== day) {
    return null;
  }
  return parsed;
}

export function addDaysLocal(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  if (!d) return dateStr;
  d.setDate(d.getDate() + days);
  return getLocalDateString(d);
}

export function addMonthsClamped(anchorDateStr: string, monthsToAdd: number): string {
  const anchor = parseLocalDate(anchorDateStr);
  if (!anchor) return anchorDateStr;
  const targetMonthStart = new Date(anchor.getFullYear(), anchor.getMonth() + monthsToAdd, 1);
  const daysInTargetMonth = new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(anchor.getDate(), daysInTargetMonth);
  return getLocalDateString(new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth(), clampedDay));
}

export function getCurrencyMeta(currencyCode: string = 'INR'): { locale: string; symbol: string; code: CurrencyCode } {
  const code = (currencyCode in CURRENCY_CONFIG ? currencyCode : 'INR') as CurrencyCode;
  return { ...CURRENCY_CONFIG[code], code };
}

export function formatCurrency(amount: number, currencyCode: string = 'INR', hidden: boolean = false): string {
  const { locale, symbol } = getCurrencyMeta(currencyCode);
  if (hidden) {
    return `${symbol}••••••`;
  }
  const num = Number(amount) || 0;
  const absFormatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Math.abs(num));
  return num < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

/**
 * Safely parses numeric values and basic arithmetic expressions (+, -, *, /, parentheses)
 * without eval/Function. Returns NaN on empty, invalid, or zero-division inputs.
 */
export function evaluateAmountExpression(raw: string | number | null | undefined): number {
  const cleaned = String(raw ?? '').replace(/[,\s]+/g, '');
  if (!cleaned || !/^[\d.+\-*/()]+$/.test(cleaned)) return Number.NaN;

  let idx = 0;
  const peek = (): string | undefined => cleaned[idx];

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = cleaned[idx++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = cleaned[idx++];
      const rhs = parseFactor();
      if (op === '/') {
        if (rhs === 0) return Number.NaN;
        val /= rhs;
      } else {
        val *= rhs;
      }
    }
    return val;
  };

  const parseFactor = (): number => {
    if (peek() === '+' || peek() === '-') {
      const sign = cleaned[idx++] === '-' ? -1 : 1;
      return sign * parseFactor();
    }
    if (peek() === '(') {
      idx++;
      const val = parseExpr();
      if (cleaned[idx++] !== ')') return Number.NaN;
      return val;
    }
    const match = /^(?:\d+\.?\d*|\.\d+)/.exec(cleaned.slice(idx));
    if (!match) return Number.NaN;
    idx += match[0].length;
    return Number(match[0]);
  };

  const result = parseExpr();
  if (idx !== cleaned.length || !Number.isFinite(result)) return Number.NaN;
  return Math.round(result * 100) / 100;
}

/**
 * Parses comma/space/hash-delimited tag text or array into unique normalized lowercase tag names.
 */
export function normalizeTags(input: string | string[] | null | undefined): string[] {
  const rawTokens = Array.isArray(input)
    ? input
    : String(input ?? '').split(/[\s,]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of rawTokens) {
    const cleaned = String(token).trim().replace(/^#+/, '').toLowerCase();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }
  return result;
}

/**
 * Computes inclusive YYYY-MM-DD start and end dates for a month given a custom pay-cycle start day (1-28/31).
 */
export function getPayCycleBounds(anchorMonthStr: string, startDay = 1): { startDate: string; endDate: string } {
  const [y, m] = anchorMonthStr.split('-').map(Number);
  if (!y || !m) {
    return { startDate: `${anchorMonthStr}-01`, endDate: `${anchorMonthStr}-28` };
  }
  const clampedStart = Math.max(1, Math.min(31, Math.round(Number(startDay) || 1)));
  const daysInAnchor = new Date(y, m, 0).getDate();
  if (clampedStart === 1) {
    return {
      startDate: `${anchorMonthStr}-01`,
      endDate: `${anchorMonthStr}-${String(daysInAnchor).padStart(2, '0')}`
    };
  }
  const prevMonthStr = addMonthsClamped(`${anchorMonthStr}-01`, -1).slice(0, 7);
  const [py, pm] = prevMonthStr.split('-').map(Number);
  const daysInPrev = new Date(py, pm, 0).getDate();
  const sDay = Math.min(clampedStart, daysInPrev);
  const eDay = Math.min(clampedStart - 1, daysInAnchor);
  return {
    startDate: `${prevMonthStr}-${String(sDay).padStart(2, '0')}`,
    endDate: `${anchorMonthStr}-${String(eDay).padStart(2, '0')}`
  };
}

export interface ParsedQuickEntry {
  text: string;
  amount: number;
  type: 'expense' | 'income';
  tags: string[];
  category: string;
  accountId: string;
}

/**
 * Parses natural-language ledger shortcuts like "Coffee 180+20 #dining Food via Cash".
 */
export function parseQuickEntryText(
  raw: string,
  categories: string[],
  accounts: Array<{ id: string; name: string }>
): ParsedQuickEntry | null {
  const input = String(raw ?? '').trim();
  if (!input) return null;

  const tokens = input.split(/\s+/);
  const rawTags: string[] = [];
  let amountTokenIdx = -1;
  let amount = Number.NaN;
  let type: 'expense' | 'income' = 'expense';

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.startsWith('#') && tok.length > 1) {
      rawTags.push(tok);
      continue;
    }
    if (/^[+\-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[+\-*/](?:\d+(?:\.\d+)?|\.\d+))*$/.test(tok)) {
      const val = evaluateAmountExpression(tok);
      if (Number.isFinite(val) && val > 0) {
        amountTokenIdx = i;
        amount = val;
        type = tok.startsWith('+') ? 'income' : 'expense';
      }
    }
  }

  if (amountTokenIdx === -1 || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  let accountId = accounts[0]?.id || 'acc-bank';
  const viaIdx = tokens.findIndex((t) => t.toLowerCase() === 'via');
  const skipIndices = new Set<number>([amountTokenIdx]);

  if (viaIdx !== -1 && viaIdx + 1 < tokens.length) {
    const accQuery = tokens[viaIdx + 1].toLowerCase();
    const matchedAcc = accounts.find((a) => a.name.toLowerCase().includes(accQuery));
    if (matchedAcc) {
      accountId = matchedAcc.id;
      skipIndices.add(viaIdx);
      skipIndices.add(viaIdx + 1);
    }
  }

  let category = type === 'income' ? 'Salary' : categories.includes('Other') ? 'Other' : categories[0] || 'Other';
  for (let i = 0; i < tokens.length; i++) {
    if (skipIndices.has(i) || tokens[i].startsWith('#')) continue;
    const lower = tokens[i].toLowerCase();
    const matchedCat = categories.find((c) => c.toLowerCase() === lower);
    if (matchedCat) {
      category = matchedCat;
      skipIndices.add(i);
      break;
    }
  }

  const descParts = tokens.filter((t, i) => !skipIndices.has(i) && !t.startsWith('#'));
  const text = descParts.join(' ').trim() || category;

  return {
    text,
    amount,
    type,
    tags: normalizeTags(rawTags),
    category,
    accountId
  };
}

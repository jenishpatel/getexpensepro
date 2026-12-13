import type { RecurrenceFrequency, RecurringRule, Transaction } from '../types/finance.ts';
import { addDaysLocal, addMonthsClamped, parseLocalDate } from './formatters.ts';

export function getOccurrenceDate(
  anchorDateStr: string,
  recurrence: RecurrenceFrequency | string,
  step: number
): string | null {
  if (recurrence === 'daily') return addDaysLocal(anchorDateStr, step);
  if (recurrence === 'weekly') return addDaysLocal(anchorDateStr, step * 7);
  if (recurrence === 'monthly') return addMonthsClamped(anchorDateStr, step);
  if (recurrence === 'yearly') return addMonthsClamped(anchorDateStr, step * 12);
  return null;
}

export function generatePendingInstances(
  templates: RecurringRule[],
  existingTransactions: Transaction[],
  todayStr: string,
  idGen: () => number
): { generated: Transaction[]; updatedTemplates: RecurringRule[] } {
  if (!parseLocalDate(todayStr)) {
    return { generated: [], updatedTemplates: templates };
  }

  const existingKeys = new Set(
    existingTransactions
      .filter((t) => t.recurrentParentId != null)
      .map((t) => `${t.recurrentParentId}::${t.date}`)
  );

  const generated: Transaction[] = [];
  const updatedTemplates = templates.map((tpl) => {
    if (tpl.paused) {
      return tpl;
    }
    const anchorDate = tpl.date;
    const endDate = tpl.recurrenceEndDate || todayStr;
    const limitDate = endDate < todayStr ? endDate : todayStr;
    if (!parseLocalDate(anchorDate) || !parseLocalDate(limitDate) || anchorDate > limitDate) {
      return tpl;
    }

    let step = 0;
    let lastCreated = tpl.lastGeneratedDate || '';
    const MAX_STEPS = 1000;

    while (step < MAX_STEPS) {
      const occurrenceDate = getOccurrenceDate(anchorDate, tpl.recurrence, step);
      if (!occurrenceDate || occurrenceDate > limitDate) {
        break;
      }

      const key = `${tpl.id}::${occurrenceDate}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        generated.push({
          id: idGen(),
          text: tpl.text,
          amount: tpl.amount,
          type: tpl.type || (tpl.amount < 0 ? 'expense' : 'income'),
          date: occurrenceDate,
          category: tpl.category,
          accountId: tpl.accountId || 'acc-bank',
          notes: tpl.notes,
          tags: tpl.tags,
          recurrentParentId: tpl.id
        });
      }
      if (occurrenceDate > lastCreated) {
        lastCreated = occurrenceDate;
      }
      step++;
    }

    return {
      ...tpl,
      lastGeneratedDate: lastCreated || tpl.lastGeneratedDate
    };
  });

  return { generated, updatedTemplates };
}

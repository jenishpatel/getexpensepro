import React, { useMemo, useState } from 'react';
import { AppDialog } from '../../components/ui/AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import type { BankCsvDateFormat, BankCsvMapping } from '../../core/csv.ts';

interface CsvMapperModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: string[][];
}

export const CsvMapperModal: React.FC<CsvMapperModalProps> = ({ open, onOpenChange, rows }) => {
  const { state, importMappedBankCsv } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const headers = rows[0] || [];
  const findCol = (keywords: string[], fallback = -1) =>
    headers.findIndex((h) => keywords.some((kw) => h.toLowerCase().includes(kw))) !== -1
      ? headers.findIndex((h) => keywords.some((kw) => h.toLowerCase().includes(kw)))
      : fallback;

  const [dateCol, setDateCol] = useState<number>(() => Math.max(0, findCol(['date'], 0)));
  const [descCol, setDescCol] = useState<number>(() => Math.max(0, findCol(['desc', 'narration', 'merchant', 'particular'], 1)));
  const [splitDebitCredit, setSplitDebitCredit] = useState<boolean>(
    () => findCol(['debit', 'withdraw']) !== -1 && findCol(['credit', 'deposit']) !== -1
  );
  const [amountCol, setAmountCol] = useState<number>(() => Math.max(0, findCol(['amount', 'amt'], 2)));
  const [debitCol, setDebitCol] = useState<number>(() => Math.max(0, findCol(['debit', 'withdraw'], 2)));
  const [creditCol, setCreditCol] = useState<number>(() => Math.max(0, findCol(['credit', 'deposit'], 3)));
  const [categoryCol, setCategoryCol] = useState<number>(() => findCol(['cat'], -1));
  const [accountCol, setAccountCol] = useState<number>(() => findCol(['acc'], -1));
  const [dateFormat, setDateFormat] = useState<BankCsvDateFormat>(() => {
    const sampleDate = (rows[1]?.[Math.max(0, findCol(['date'], 0))] || '').trim();
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(sampleDate)) return 'YYYY-MM-DD';
    const slashMatch = sampleDate.match(/^(\d{1,2})[/-](\d{1,2})[/-]\d{2,4}/);
    if (slashMatch && Number(slashMatch[2]) > 12) return 'MM/DD/YYYY';
    return 'DD/MM/YYYY';
  });
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const previewRows = useMemo(() => rows.slice(1, 4), [rows]);

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    const mapping: BankCsvMapping = {
      dateCol,
      descriptionCol: descCol,
      dateFormat,
      categoryCol: categoryCol >= 0 ? categoryCol : undefined,
      accountCol: accountCol >= 0 ? accountCol : undefined,
      ...(splitDebitCredit ? { debitCol, creditCol } : { amountCol })
    };
    const count = importMappedBankCsv(rows, mapping, skipDuplicates);
    if (count >= 0) onOpenChange(false);
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('bankCsvMapperTitle', 'Map Bank CSV Columns')}
      maxWidth={560}
    >
      <form onSubmit={handleImport} className="form-group" style={{ gap: 12 }}>
        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="csv-date-col" className="form-label">Date Column</label>
            <select id="csv-date-col" className="input" value={dateCol} onChange={(e) => setDateCol(Number(e.target.value))}>
              {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="csv-date-fmt" className="form-label">Date Format</label>
            <select id="csv-date-fmt" className="input" value={dateFormat} onChange={(e) => setDateFormat(e.target.value as BankCsvDateFormat)}>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="csv-desc-col" className="form-label">Description Column</label>
            <select id="csv-desc-col" className="input" value={descCol} onChange={(e) => setDescCol(Number(e.target.value))}>
              {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
          <div className="form-group">
            <span className="form-label">Amount Columns</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, fontSize: '0.86rem' }}>
              <input type="checkbox" checked={splitDebitCredit} onChange={(e) => setSplitDebitCredit(e.target.checked)} />
              <span>Separate Debit &amp; Credit</span>
            </label>
          </div>
        </div>

        {splitDebitCredit ? (
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="csv-debit-col" className="form-label">Debit / Withdrawal</label>
              <select id="csv-debit-col" className="input" value={debitCol} onChange={(e) => setDebitCol(Number(e.target.value))}>
                {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="csv-credit-col" className="form-label">Credit / Deposit</label>
              <select id="csv-credit-col" className="input" value={creditCol} onChange={(e) => setCreditCol(Number(e.target.value))}>
                {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <div className="form-group">
            <label htmlFor="csv-amt-col" className="form-label">Signed Amount Column</label>
            <select id="csv-amt-col" className="input" value={amountCol} onChange={(e) => setAmountCol(Number(e.target.value))}>
              {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
        )}

        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="csv-cat-col" className="form-label">Category (or Auto-Rule)</label>
            <select id="csv-cat-col" className="input" value={categoryCol} onChange={(e) => setCategoryCol(Number(e.target.value))}>
              <option value={-1}>Use Merchant Auto-Rules</option>
              {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="csv-acc-col" className="form-label">Account (Optional)</label>
            <select id="csv-acc-col" className="input" value={accountCol} onChange={(e) => setAccountCol(Number(e.target.value))}>
              <option value={-1}>Use Default / Rule Account</option>
              {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
          <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
          <span>{t('skipDuplicatesLabel', 'Skip duplicate transactions already in ledger')}</span>
        </label>

        {previewRows.length > 0 && (
          <div className="calc-result-box">
            <span className="form-label">Sample Preview ({rows.length - 1} data rows)</span>
            {previewRows.map((row, idx) => (
              <div key={idx} className="info-text tabular-nums" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {row[dateCol]} · {row[descCol]} ·{' '}
                {splitDebitCredit ? `Dr:${row[debitCol] || 0} / Cr:${row[creditCol] || 0}` : row[amountCol]}
              </div>
            ))}
          </div>
        )}

        <div className="btn-modal-group">
          <button type="button" className="btn" onClick={() => onOpenChange(false)}>
            {t('cancelBtn', 'Cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            Import {Math.max(0, rows.length - 1)} Rows
          </button>
        </div>
      </form>
    </AppDialog>
  );
};

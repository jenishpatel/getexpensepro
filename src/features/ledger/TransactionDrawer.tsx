import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Drawer } from 'vaul';
import { Paperclip, Plus, SplitSquareVertical, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import { evaluateAmountExpression, getLocalDateString, normalizeTags } from '../../core/formatters.ts';
import { matchAutoCategoryRule } from '../../core/finance.ts';
import {
  compressReceiptImage,
  deleteReceiptDataUrl,
  getReceiptDataUrl,
  saveReceiptDataUrl
} from '../../services/receiptsDb.ts';
import { generateID } from '../../utils/themes.ts';
import type {
  RecurrenceFrequency,
  RecurringRule,
  SplitAllocation,
  Transaction,
  TransactionType
} from '../../types/finance.ts';

export interface DrawerDraftPreset {
  text: string;
  category: string;
  type: TransactionType;
  amount: number;
  accountId: string;
}

interface TransactionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTx: Transaction | null;
  editingRule: RecurringRule | null;
  draftPreset: DrawerDraftPreset | null;
}

export const TransactionDrawer: React.FC<TransactionDrawerProps> = ({
  open,
  onOpenChange,
  editingTx,
  editingRule,
  draftPreset
}) => {
  const { state, addTransaction, updateTransaction, addRecurringRule, updateRecurringRule } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 768px)');
    const handler = () => setIsMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const [type, setType] = useState<TransactionType>('expense');
  const [text, setText] = useState('');
  const [amountExpr, setAmountExpr] = useState('');
  const [date, setDate] = useState(() => getLocalDateString());
  const [category, setCategory] = useState(state.categories[0] || 'Food');
  const [accountId, setAccountId] = useState(state.accounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(state.accounts[1]?.id || state.accounts[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splits, setSplits] = useState<Array<{ category: string; amount: string }>>([]);
  const [receiptId, setReceiptId] = useState<string | undefined>(undefined);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [pendingReceiptDataUrl, setPendingReceiptDataUrl] = useState<string | null>(null);
  const [iouEnabled, setIouEnabled] = useState(false);
  const [iouCounterparty, setIouCounterparty] = useState('');
  const [iouOwedAmount, setIouOwedAmount] = useState('');
  const [iouSettled, setIouSettled] = useState(false);
  const [isSubscription, setIsSubscription] = useState(false);
  const [recurrence, setRecurrence] = useState<RecurrenceFrequency>('none');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setReceiptPreview(null);
    setPendingReceiptDataUrl(null);

    if (editingRule) {
      setType(editingRule.type);
      setText(editingRule.text);
      setAmountExpr(String(Math.abs(editingRule.amount)));
      setDate(editingRule.date);
      setCategory(editingRule.category);
      setAccountId(editingRule.accountId || state.accounts[0]?.id || '');
      setToAccountId(state.accounts[1]?.id || state.accounts[0]?.id || '');
      setNotes(editingRule.notes || '');
      setTagsRaw((editingRule.tags || []).map((tg) => `#${tg}`).join(' '));
      setSplitEnabled(false);
      setSplits([]);
      setReceiptId(undefined);
      setIouEnabled(false);
      setIouCounterparty('');
      setIouOwedAmount('');
      setIouSettled(false);
      setIsSubscription(Boolean(editingRule.isSubscription));
      setRecurrence(editingRule.recurrence);
      setRecurrenceEndDate(editingRule.recurrenceEndDate || '');
      return;
    }

    if (editingTx) {
      setType(editingTx.type);
      setText(editingTx.text);
      setAmountExpr(String(Math.abs(editingTx.amount)));
      setDate(editingTx.date);
      setCategory(editingTx.category);
      setAccountId(editingTx.accountId || state.accounts[0]?.id || '');
      setToAccountId(editingTx.toAccountId || state.accounts[1]?.id || state.accounts[0]?.id || '');
      setNotes(editingTx.notes || '');
      setTagsRaw((editingTx.tags || []).map((tg) => `#${tg}`).join(' '));
      if (Array.isArray(editingTx.splits) && editingTx.splits.length > 0) {
        setSplitEnabled(true);
        setSplits(editingTx.splits.map((s) => ({ category: s.category, amount: String(s.amount) })));
      } else {
        setSplitEnabled(false);
        setSplits([]);
      }
      setReceiptId(editingTx.receiptId);
      if (editingTx.receiptId) {
        void getReceiptDataUrl(editingTx.receiptId).then((url) => setReceiptPreview(url));
      }
      if (editingTx.iou) {
        setIouEnabled(true);
        setIouCounterparty(editingTx.iou.counterparty);
        setIouOwedAmount(String(editingTx.iou.owedAmount));
        setIouSettled(Boolean(editingTx.iou.settled));
      } else {
        setIouEnabled(false);
        setIouCounterparty('');
        setIouOwedAmount('');
        setIouSettled(false);
      }
      setIsSubscription(false);
      setRecurrence('none');
      setRecurrenceEndDate('');
      return;
    }

    if (draftPreset) {
      setType(draftPreset.type);
      setText(draftPreset.text);
      setAmountExpr(String(draftPreset.amount));
      setDate(getLocalDateString());
      setCategory(draftPreset.category);
      setAccountId(draftPreset.accountId || state.accounts[0]?.id || '');
      setToAccountId(state.accounts[1]?.id || state.accounts[0]?.id || '');
      setNotes('');
      setTagsRaw('');
      setSplitEnabled(false);
      setSplits([]);
      setReceiptId(undefined);
      setIouEnabled(false);
      setIouCounterparty('');
      setIouOwedAmount('');
      setIouSettled(false);
      setIsSubscription(false);
      setRecurrence('none');
      setRecurrenceEndDate('');
      return;
    }

    setType('expense');
    setText('');
    setAmountExpr('');
    setDate(getLocalDateString());
    setCategory(state.categories[0] || 'Food');
    setAccountId(state.accounts[0]?.id || '');
    setToAccountId(state.accounts[1]?.id || state.accounts[0]?.id || '');
    setNotes('');
    setTagsRaw('');
    setSplitEnabled(false);
    setSplits([]);
    setReceiptId(undefined);
    setIouEnabled(false);
    setIouCounterparty('');
    setIouOwedAmount('');
    setIouSettled(false);
    setIsSubscription(false);
    setRecurrence('none');
    setRecurrenceEndDate('');
  }, [open, editingTx, editingRule, draftPreset, state.categories, state.accounts]);

  const evaluatedAmount = evaluateAmountExpression(amountExpr);

  const applyQuickAmount = (delta: number, isTax = false) => {
    const current = Number.isFinite(evaluatedAmount) && evaluatedAmount > 0 ? evaluatedAmount : 0;
    const next = isTax ? Math.round(current * 1.18 * 100) / 100 : Math.round((current + delta) * 100) / 100;
    setAmountExpr(String(next));
  };

  const applyEqualSplit = () => {
    const total = Number.isFinite(evaluatedAmount) && evaluatedAmount > 0 ? evaluatedAmount : 0;
    if (total <= 0 || splits.length === 0) return;
    const base = Math.floor((total / splits.length) * 100) / 100;
    const remainder = Math.round((total - base * splits.length) * 100) / 100;
    setSplits((prev) =>
      prev.map((row, idx) => ({
        ...row,
        amount: String(idx === prev.length - 1 ? Math.round((base + remainder) * 100) / 100 : base)
      }))
    );
  };

  const handleToggleSplits = () => {
    if (!splitEnabled) {
      const total = Number.isFinite(evaluatedAmount) && evaluatedAmount > 0 ? evaluatedAmount : 0;
      const firstHalf = total > 0 ? Math.round((total / 2) * 100) / 100 : 0;
      const secondHalf = total > 0 ? Math.round((total - firstHalf) * 100) / 100 : 0;
      const altCategory = state.categories.find((c) => c !== category) || category;
      setSplits([
        { category, amount: firstHalf > 0 ? String(firstHalf) : '' },
        { category: altCategory, amount: secondHalf > 0 ? String(secondHalf) : '' }
      ]);
      setSplitEnabled(true);
    } else {
      setSplitEnabled(false);
      setSplits([]);
    }
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressReceiptImage(file);
      const newId = receiptId || `rcpt-${generateID()}`;
      setReceiptId(newId);
      setReceiptPreview(dataUrl);
      setPendingReceiptDataUrl(dataUrl);
      toast.success(t('receiptAttachedMsg', 'Receipt image compressed and ready to save.'));
    } catch {
      toast.error(t('receiptErrorMsg', 'Could not process image file.'));
    }
    e.target.value = '';
  };

  const handleRemoveReceipt = () => {
    setReceiptId(undefined);
    setReceiptPreview(null);
    setPendingReceiptDataUrl(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = text.trim();
    const absAmount = evaluateAmountExpression(amountExpr);

    if (!cleanText || !Number.isFinite(absAmount) || absAmount <= 0 || !date) {
      setError(t('invalidTxErr', 'Enter a description, valid date, and positive amount.'));
      return;
    }

    if (type === 'transfer' && (!accountId || !toAccountId || accountId === toAccountId)) {
      setError(t('invalidTransferErr', 'Select two different accounts for a transfer.'));
      return;
    }

    let validSplits: SplitAllocation[] | undefined;
    if (type === 'expense' && splitEnabled) {
      validSplits = splits
        .map((s) => ({ category: s.category, amount: Math.round((Number(s.amount) || 0) * 100) / 100 }))
        .filter((s) => s.amount > 0);
      const splitTotal = validSplits.reduce((acc, s) => acc + s.amount, 0);
      if (validSplits.length < 2 || Math.abs(splitTotal - absAmount) > 0.05) {
        setError(
          t(
            'splitMismatchErr',
            'Split allocations need at least 2 rows whose amounts sum exactly to the total expense.'
          )
        );
        return;
      }
    }

    const signedAmount = type === 'expense' ? -absAmount : absAmount;
    const tags = normalizeTags(tagsRaw);

    if (editingRule) {
      if (recurrence === 'none') {
        setError(t('ruleNeedsRecurrenceErr', 'Recurring rule must keep a frequency.'));
        return;
      }
      updateRecurringRule(editingRule.id, {
        text: cleanText,
        amount: signedAmount,
        type,
        date,
        category: type === 'transfer' ? 'Transfer' : category,
        accountId,
        notes: notes.trim() || undefined,
        tags: tags.length > 0 ? tags : undefined,
        recurrence,
        recurrenceEndDate,
        isSubscription
      });
      toast.success(t('ruleUpdatedMsg', 'Recurring rule updated.'));
      onOpenChange(false);
      return;
    }

    const iouData =
      type === 'expense' && iouEnabled && iouCounterparty.trim() && Number(iouOwedAmount) > 0
        ? {
            counterparty: iouCounterparty.trim(),
            owedAmount: Math.min(absAmount, Math.round(Number(iouOwedAmount) * 100) / 100),
            settled: iouSettled
          }
        : undefined;

    const txPayload: Omit<Transaction, 'id'> = {
      text: cleanText,
      amount: signedAmount,
      type,
      date,
      category: type === 'transfer' ? 'Transfer' : validSplits ? validSplits[0].category : category,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      notes: notes.trim() || undefined,
      tags: tags.length > 0 ? tags : undefined,
      splits: validSplits,
      iou: iouData,
      receiptId
    };

    if (editingTx) {
      if (editingTx.receiptId && receiptId !== editingTx.receiptId) {
        void deleteReceiptDataUrl(editingTx.receiptId);
      }
      if (pendingReceiptDataUrl && receiptId) {
        void saveReceiptDataUrl(receiptId, pendingReceiptDataUrl);
      }
      updateTransaction(editingTx.id, txPayload);
      toast.success(t('txUpdatedMsg', 'Transaction updated.'));
    } else if (recurrence !== 'none' && type !== 'transfer') {
      addRecurringRule({
        text: cleanText,
        amount: signedAmount,
        type,
        date,
        category,
        accountId,
        notes: notes.trim() || undefined,
        tags: tags.length > 0 ? tags : undefined,
        recurrence,
        recurrenceEndDate,
        isSubscription
      });
      toast.success(t('ruleCreatedMsg', 'Recurring rule created and synced.'));
    } else {
      if (pendingReceiptDataUrl && receiptId) {
        void saveReceiptDataUrl(receiptId, pendingReceiptDataUrl);
      }
      addTransaction(txPayload);
      toast.success(t('txAddedMsg', 'Transaction recorded.'));
    }

    onOpenChange(false);
  };

  const title = editingRule
    ? t('editRuleTitle', 'Edit Recurring Rule')
    : editingTx
      ? t('editTxTitle', 'Edit Transaction')
      : t('newTxBtn', 'New Entry');

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} direction={isMobile ? 'bottom' : 'right'}>
      <Drawer.Portal>
        <Drawer.Overlay className="vaul-overlay" />
        <Drawer.Content className="vaul-drawer-content" aria-describedby={undefined}>
          <div className="vaul-header-wrap">
            <div className="vaul-handle" aria-hidden="true" />
            <div className="vaul-header">
              <Drawer.Title style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>{title}</Drawer.Title>
              <button
                type="button"
                className="modal-close-btn static-close"
                aria-label="Close drawer"
                onClick={() => onOpenChange(false)}
              >
                <X size={16} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="vaul-form-shell">
            <div className="vaul-scroll-body" data-vaul-no-drag="">
              {error && <div className="error-message show">{error}</div>}

            <div className="analytics-subtabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {(['expense', 'income', 'transfer'] as TransactionType[])
                .filter((kind) => !(editingRule && kind === 'transfer'))
                .map((kind) => {
                  const active = type === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      className={`subtab-btn ${active ? 'active' : ''}`}
                      onClick={() => setType(kind)}
                    >
                      {active && (
                        <motion.span
                          layoutId="drawer-type-pill"
                          className="segmented-pill-active"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        />
                      )}
                      {t(`${kind}Label`, kind.charAt(0).toUpperCase() + kind.slice(1))}
                    </button>
                  );
                })}
            </div>

            <div className="form-group">
              <label htmlFor="tx-desc-input" className="form-label">
                {t('descriptionLabel', 'Description')}
              </label>
              <input
                id="tx-desc-input"
                className="input"
                value={text}
                onChange={(e) => {
                  const val = e.target.value;
                  setText(val);
                  if (!editingTx && !editingRule && (state.autoRules?.length ?? 0) > 0) {
                    const rule = matchAutoCategoryRule(val, state.autoRules);
                    if (rule) {
                      setCategory(rule.category);
                      if (rule.accountId) setAccountId(rule.accountId);
                      if (rule.tag && !tagsRaw.trim()) setTagsRaw(`#${rule.tag}`);
                    }
                  }
                }}
                placeholder="Groceries, Salary, Rent..."
                required
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="tx-amount-input" className="form-label">
                  {t('amountMathLabel', 'Amount (supports + - * /)')}
                </label>
                <input
                  id="tx-amount-input"
                  className="input tabular-nums"
                  value={amountExpr}
                  onChange={(e) => setAmountExpr(e.target.value)}
                  onBlur={() => {
                    const val = evaluateAmountExpression(amountExpr);
                    if (Number.isFinite(val) && val > 0) setAmountExpr(String(val));
                  }}
                  placeholder="450+120"
                  required
                />
                {amountExpr.trim() && Number.isFinite(evaluatedAmount) && /[+\-*/()]/.test(amountExpr) && (
                  <span className="form-hint tabular-nums">= {evaluatedAmount}</span>
                )}
                <div className="quick-amount-strip">
                  {[100, 500, 1000].map((amt) => (
                    <button key={amt} type="button" className="quick-amount-chip tabular-nums" onClick={() => applyQuickAmount(amt)}>
                      +{amt}
                    </button>
                  ))}
                  <button type="button" className="quick-amount-chip tabular-nums" onClick={() => applyQuickAmount(0, true)}>
                    +18%
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="tx-date-input" className="form-label">
                  {t('dateLabel', 'Date')}
                </label>
                <input
                  id="tx-date-input"
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="tx-account-select" className="form-label">
                  {type === 'transfer' ? t('fromAccountLabel', 'From Account') : t('accountLabel', 'Account')}
                </label>
                <select
                  id="tx-account-select"
                  className="input"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  {state.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>

              {type === 'transfer' ? (
                <div className="form-group">
                  <label htmlFor="tx-to-account-select" className="form-label">
                    {t('toAccountLabel', 'To Account')}
                  </label>
                  <select
                    id="tx-to-account-select"
                    className="input"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                  >
                    {state.accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="form-group">
                  <label htmlFor="tx-category-select" className="form-label">
                    {t('categoryLabel', 'Category')}
                  </label>
                  <select
                    id="tx-category-select"
                    className="input"
                    value={category}
                    disabled={type === 'expense' && splitEnabled}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {state.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {type === 'expense' && !editingRule && (
              <div className="split-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <SplitSquareVertical size={15} strokeWidth={1.9} />
                    <span>{t('splitCategoriesLabel', 'Split across categories')}</span>
                  </span>
                  <button type="button" className="btn btn-sm" onClick={handleToggleSplits}>
                    {splitEnabled ? t('disableSplitBtn', 'Single Category') : t('enableSplitBtn', 'Enable Split')}
                  </button>
                </div>

                {splitEnabled && (
                  <>
                    {splits.map((sp, idx) => (
                      <div key={idx} className="split-row">
                        <select
                          className="input"
                          value={sp.category}
                          onChange={(e) =>
                            setSplits((prev) => prev.map((row, i) => (i === idx ? { ...row, category: e.target.value } : row)))
                          }
                        >
                          {state.categories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="input tabular-nums"
                          value={sp.amount}
                          onChange={(e) =>
                            setSplits((prev) => prev.map((row, i) => (i === idx ? { ...row, amount: e.target.value } : row)))
                          }
                          placeholder="0.00"
                        />
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Remove split row"
                          disabled={splits.length <= 2}
                          onClick={() => setSplits((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 size={14} strokeWidth={1.8} />
                        </button>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setSplits((prev) => [...prev, { category: state.categories[0] || 'Other', amount: '' }])}
                        >
                          <Plus size={14} />
                          <span>{t('addSplitRowBtn', 'Add Split')}</span>
                        </button>
                        <button type="button" className="btn btn-sm" onClick={applyEqualSplit}>
                          <span>{t('equalSplitBtn', 'Equal Split')}</span>
                        </button>
                      </div>
                      <span className="form-hint tabular-nums">
                        {t('splitSumLabel', 'Allocated')}:{' '}
                        {Math.round(splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0) * 100) / 100} /{' '}
                        {Number.isFinite(evaluatedAmount) ? evaluatedAmount : 0}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            {type === 'expense' && !editingRule && (
              <div className="split-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="form-label">{t('iouLabel', 'Shared IOU / Reimbursable')}</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const next = !iouEnabled;
                      setIouEnabled(next);
                      if (next && !iouOwedAmount && Number.isFinite(evaluatedAmount) && evaluatedAmount > 0) {
                        setIouOwedAmount(String(Math.round((evaluatedAmount / 2) * 100) / 100));
                      }
                    }}
                  >
                    {iouEnabled ? t('disableSplitBtn', 'Off') : t('enableSplitBtn', 'Split with Friend')}
                  </button>
                </div>
                {iouEnabled && (
                  <div className="form-row-2">
                    <input
                      className="input"
                      placeholder="Friend name (e.g. Alex)"
                      value={iouCounterparty}
                      onChange={(e) => setIouCounterparty(e.target.value)}
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input tabular-nums"
                      placeholder="Owed to you"
                      value={iouOwedAmount}
                      onChange={(e) => setIouOwedAmount(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="tx-tags-input" className="form-label">
                {t('tagsLabel', 'Tags (space or comma separated)')}
              </label>
              <input
                id="tx-tags-input"
                className="input"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="#weekly #reimbursable"
              />
            </div>

            {!editingRule && (
              <div className="receipt-dropzone">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <Paperclip size={16} strokeWidth={1.8} />
                  <span className="form-label" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {receiptId ? t('receiptReadyLabel', 'Receipt attached (IndexedDB)') : t('receiptLabel', 'Attach Receipt Photo')}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {receiptPreview && (
                    <img
                      src={receiptPreview}
                      alt="Receipt thumbnail"
                      style={{ width: 32, height: 32, objectFit: 'cover', borderRadius: 6 }}
                    />
                  )}
                  <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                    <span>{receiptId ? t('replaceBtn', 'Replace') : t('uploadBtn', 'Upload')}</span>
                    <input type="file" accept="image/*" hidden onChange={handleReceiptChange} />
                  </label>
                  {receiptId && (
                    <button type="button" className="icon-btn" aria-label="Remove receipt" onClick={handleRemoveReceipt}>
                      <Trash2 size={14} strokeWidth={1.8} />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="tx-notes-input" className="form-label">
                {t('notesLabel', 'Notes (Optional)')}
              </label>
              <textarea
                id="tx-notes-input"
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Invoice ref, details..."
              />
            </div>

            {(!editingTx || editingRule) && type !== 'transfer' && (
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="tx-recurrence-select" className="form-label">
                    {t('recurrenceLabel', 'Repeat Schedule')}
                  </label>
                  <select
                    id="tx-recurrence-select"
                    className="input"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as RecurrenceFrequency)}
                  >
                    {!editingRule && <option value="none">{t('freqNone', 'One-time')}</option>}
                    <option value="daily">{t('freqDaily', 'Daily')}</option>
                    <option value="weekly">{t('freqWeekly', 'Weekly')}</option>
                    <option value="monthly">{t('freqMonthly', 'Monthly')}</option>
                    <option value="yearly">{t('freqYearly', 'Yearly')}</option>
                  </select>
                </div>

                {recurrence !== 'none' && (
                  <>
                    <div className="form-group">
                      <label htmlFor="tx-rec-end" className="form-label">
                        {t('recurrenceEndLabel', 'End Date (Optional)')}
                      </label>
                      <input
                        id="tx-rec-end"
                        type="date"
                        className="input"
                        value={recurrenceEndDate}
                        onChange={(e) => setRecurrenceEndDate(e.target.value)}
                      />
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', gridColumn: '1 / -1' }}>
                      <input type="checkbox" checked={isSubscription} onChange={(e) => setIsSubscription(e.target.checked)} />
                      <span>Mark as Subscription / Fixed Bill</span>
                    </label>
                  </>
                )}
              </div>
            )}
            </div>

            <div className="vaul-footer-bar">
              <button type="button" className="btn" onClick={() => onOpenChange(false)}>
                {t('cancelBtn', 'Cancel')}
              </button>
              <button type="submit" className="btn btn-primary">
                {editingTx || editingRule ? t('saveChangesBtn', 'Save Changes') : t('saveBtn', 'Save Entry')}
              </button>
            </div>
          </form>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
};

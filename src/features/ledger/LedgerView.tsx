import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckSquare,
  Copy,
  Download,
  Edit2,
  Paperclip,
  SplitSquareVertical,
  Square,
  Tag,
  Trash2,
  Zap
} from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import {
  filterAndSortTransactions,
  getQuickEntryPresets,
  groupTransactionsByDate,
  resolveTransactionType
} from '../../core/finance.ts';
import { formatCurrency, getLocalDateString, parseQuickEntryText } from '../../core/formatters.ts';
import { toast } from 'sonner';
import { getCategoryVisual } from '../../utils/categoryVisuals.tsx';
import { ReceiptModal } from '../../components/ui/ReceiptModal.tsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import type { DrawerDraftPreset } from './TransactionDrawer.tsx';
import type { FilterPeriod, SortOrder, Transaction, TransactionType } from '../../types/finance.ts';

interface LedgerViewProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  initialCategoryFilter: string;
  initialTagFilter: string;
  initialDateFilter: string;
  initialSearchSeed: string;
  onClearExternalFilters: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onNewWithPreset: (preset: DrawerDraftPreset) => void;
  onOpenNew: () => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  searchInputRef,
  initialCategoryFilter,
  initialTagFilter,
  initialDateFilter,
  initialSearchSeed,
  onClearExternalFilters,
  onEditTransaction,
  onNewWithPreset,
  onOpenNew
}) => {
  const {
    state,
    addTransaction,
    markIouSettled,
    deleteTransactionWithUndo,
    duplicateTransaction,
    bulkUpdateTransactions,
    bulkDeleteTransactions,
    exportFilteredCsv
  } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [quickInput, setQuickInput] = useState('');
  const [search, setSearch] = useState(initialSearchSeed || '');
  const [period, setPeriod] = useState<FilterPeriod>('all');
  const [selectedDate, setSelectedDate] = useState<string>(initialDateFilter || '');
  const [type, setType] = useState<TransactionType | 'all'>('all');
  const [category, setCategory] = useState<string>(initialCategoryFilter || 'all');
  const [accountId, setAccountId] = useState<string>('all');
  const [tag, setTag] = useState<string>(initialTagFilter || 'all');
  const [sortBy, setSortBy] = useState<SortOrder>('date-desc');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkAccountId, setBulkAccountId] = useState('');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [activeReceipt, setActiveReceipt] = useState<{ id: string; title: string } | null>(null);
  const [visibleCount, setVisibleCount] = useState(60);

  React.useEffect(() => {
    setVisibleCount(60);
  }, [period, selectedDate, type, category, accountId, tag, search, sortBy]);

  React.useEffect(() => {
    if (initialCategoryFilter) setCategory(initialCategoryFilter);
  }, [initialCategoryFilter]);

  React.useEffect(() => {
    if (initialTagFilter) setTag(initialTagFilter);
  }, [initialTagFilter]);

  React.useEffect(() => {
    if (initialDateFilter) setSelectedDate(initialDateFilter);
  }, [initialDateFilter]);

  React.useEffect(() => {
    if (initialSearchSeed) setSearch(initialSearchSeed);
  }, [initialSearchSeed]);

  const todayStr = getLocalDateString();
  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const accountNameMap = useMemo(() => {
    const map = new Map<string, string>();
    state.accounts.forEach((a) => map.set(a.id, a.name));
    return map;
  }, [state.accounts]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    state.transactions.forEach((tx) => {
      tx.tags?.forEach((tg) => set.add(tg));
    });
    return [...set].sort();
  }, [state.transactions]);

  const filteredTransactions = useMemo(
    () =>
      filterAndSortTransactions(state.transactions, {
        period: selectedDate ? 'custom' : period,
        startDate: selectedDate || undefined,
        endDate: selectedDate || undefined,
        todayStr,
        type,
        category,
        accountId,
        tag,
        search,
        sortBy
      }),
    [state.transactions, period, selectedDate, todayStr, type, category, accountId, tag, search, sortBy]
  );

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    filteredTransactions.forEach((tx) => {
      const kind = resolveTransactionType(tx);
      if (kind === 'income') income += Math.abs(tx.amount);
      else if (kind === 'expense') expense += Math.abs(tx.amount);
    });
    return { income, expense, net: income - expense };
  }, [filteredTransactions]);

  const visibleTransactions = useMemo(
    () => filteredTransactions.slice(0, visibleCount),
    [filteredTransactions, visibleCount]
  );

  const grouped = useMemo(
    () => groupTransactionsByDate(visibleTransactions, todayStr),
    [visibleTransactions, todayStr]
  );

  const quickPresets = useMemo(() => getQuickEntryPresets(state.transactions, 5), [state.transactions]);
  const parsedQuickEntry = useMemo(
    () => parseQuickEntryText(quickInput, state.categories, state.accounts),
    [quickInput, state.categories, state.accounts]
  );

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedQuickEntry) {
      toast.error(t('invalidTxErr', 'Enter description + amount, e.g. Coffee 180 #dining'));
      return;
    }
    const signed = parsedQuickEntry.type === 'expense' ? -parsedQuickEntry.amount : parsedQuickEntry.amount;
    addTransaction({
      text: parsedQuickEntry.text,
      amount: signed,
      type: parsedQuickEntry.type,
      date: todayStr,
      category: parsedQuickEntry.category,
      accountId: parsedQuickEntry.accountId,
      tags: parsedQuickEntry.tags.length > 0 ? parsedQuickEntry.tags : undefined
    });
    setQuickInput('');
    toast.success(`${parsedQuickEntry.text} (${fmt(parsedQuickEntry.amount)}) added.`);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredTransactions.length && filteredTransactions.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTransactions.map((tx) => tx.id));
    }
  };

  const handleBulkApply = () => {
    const patch: { category?: string; accountId?: string } = {};
    if (bulkCategory) patch.category = bulkCategory;
    if (bulkAccountId) patch.accountId = bulkAccountId;
    if (!patch.category && !patch.accountId) return;
    bulkUpdateTransactions(selectedIds, patch);
    setSelectedIds([]);
    setBulkCategory('');
    setBulkAccountId('');
  };

  const resetAllFilters = () => {
    setSearch('');
    setPeriod('all');
    setSelectedDate('');
    setType('all');
    setCategory('all');
    setAccountId('all');
    setTag('all');
    onClearExternalFilters();
  };

  return (
    <div className="view-container">
      <form onSubmit={handleQuickAddSubmit} className="card quick-entry-bar">
        <div className="quick-entry-input-row">
          <input
            className="input"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder={t('quickEntryPlaceholder', 'Quick add: e.g., Coffee 180 #dining Food via Cash (Enter to log)')}
            aria-label={t('quickEntryPlaceholder', 'Quick add natural language entry')}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={!parsedQuickEntry}>
            {t('saveBtn', 'Add')}
          </button>
        </div>
        {parsedQuickEntry && (
          <div className="quick-entry-preview info-text tabular-nums">
            <span><strong>{parsedQuickEntry.text}</strong></span>
            <span>·</span>
            <span>{fmt(parsedQuickEntry.amount)}</span>
            <span>·</span>
            <span>{parsedQuickEntry.category}</span>
            {parsedQuickEntry.tags.map((tg) => (
              <span key={tg} className="tag-pill">#{tg}</span>
            ))}
          </div>
        )}
      </form>

      {quickPresets.length > 0 && (
        <div className="quick-presets">
          <span className="info-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Zap size={14} strokeWidth={1.9} />
            {t('quickPresetsLabel', 'Quick Fill')}:
          </span>
          {quickPresets.map((p, idx) => (
            <button
              key={`${p.text}-${idx}`}
              type="button"
              className="preset-chip"
              onClick={() => onNewWithPreset(p)}
            >
              <span>{p.text}</span>
              <span className="tabular-nums" style={{ color: 'var(--text-color-secondary)' }}>
                {fmt(p.amount)}
              </span>
            </button>
          ))}
        </div>
      )}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="toolbar-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={toggleSelectAll}>
              {selectedIds.length > 0 && selectedIds.length === filteredTransactions.length ? (
                <CheckSquare size={15} />
              ) : (
                <Square size={15} />
              )}
              <span>
                {filteredTransactions.length} {t('entriesCountLabel', 'entries')}
              </span>
            </button>
            {(search || selectedDate || period !== 'all' || type !== 'all' || category !== 'all' || accountId !== 'all' || tag !== 'all') && (
              <button type="button" className="btn btn-sm" onClick={resetAllFilters}>
                {t('clearFiltersBtn', 'Clear Filters')}
              </button>
            )}
            {selectedDate && (
              <span className="split-badge tabular-nums">
                {selectedDate}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {filteredTransactions.length > 0 && (
              <div className="ledger-summary-pills tabular-nums" aria-label={t('filteredSummary', 'Filtered summary')}>
                <span className="ledger-pill income">+{fmt(filteredTotals.income)}</span>
                <span className="ledger-pill expense">-{fmt(filteredTotals.expense)}</span>
                <span className={`ledger-pill net ${filteredTotals.net >= 0 ? 'income' : 'expense'}`}>
                  {t('netLabel', 'Net')} {fmt(filteredTotals.net)}
                </span>
              </div>
            )}
            <button
              type="button"
              className="btn btn-sm"
              disabled={filteredTransactions.length === 0}
              onClick={() => exportFilteredCsv(filteredTransactions)}
            >
              <Download size={14} strokeWidth={1.8} />
              <span>{t('exportFilteredCsv', 'Export CSV')}</span>
            </button>
          </div>
        </div>

        <div className="filter-row-primary">
          <input
            ref={searchInputRef}
            className="input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder', 'Search description, #tag, amount...')}
            aria-label={t('search', 'Search')}
          />

          <select
            className="input"
            aria-label={t('viewBy', 'Period')}
            value={period}
            onChange={(e) => setPeriod(e.target.value as FilterPeriod)}
          >
            <option value="all">{t('allTransactions', 'All Dates')}</option>
            <option value="today">{t('today', 'Today')}</option>
            <option value="thisMonth">{t('thisMonth', 'This Month')}</option>
            <option value="lastMonth">{t('lastMonth', 'Last Month')}</option>
            <option value="thisYear">{t('thisYear', 'This Year')}</option>
          </select>

          <select
            className="input"
            aria-label={t('type', 'Type')}
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType | 'all')}
          >
            <option value="all">{t('allTypes', 'All Types')}</option>
            <option value="expense">{t('expense', 'Expense')}</option>
            <option value="income">{t('income', 'Income')}</option>
            <option value="transfer">{t('transfer', 'Transfer')}</option>
          </select>

          <select
            className="input"
            aria-label={t('sortBy', 'Sort By')}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOrder)}
          >
            <option value="date-desc">{t('newestFirst', 'Newest First')}</option>
            <option value="date-asc">{t('oldestFirst', 'Oldest First')}</option>
            <option value="amount-desc">{t('highestAmount', 'Highest Amount')}</option>
            <option value="amount-asc">{t('lowestAmount', 'Lowest Amount')}</option>
          </select>
        </div>

        <div className="filter-row-secondary">
          <select
            className="input"
            aria-label={t('category', 'Category')}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">{t('allCategories', 'All Categories')}</option>
            {state.categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            className="input"
            aria-label={t('account', 'Account')}
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            <option value="all">{t('allAccounts', 'All Accounts')}</option>
            {state.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            className="input"
            aria-label={t('allTagsLabel', 'Tags')}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          >
            <option value="all">{t('allTagsLabel', 'All Tags')}</option>
            {allTags.map((tg) => (
              <option key={tg} value={tg}>
                #{tg}
              </option>
            ))}
          </select>
        </div>

        {(type !== 'all' || category !== 'all' || accountId !== 'all' || tag !== 'all' || selectedDate) && (
          <div className="active-filters-strip" aria-label="Active filters">
            {type !== 'all' && (
              <button type="button" className="tag-pill clickable" onClick={() => setType('all')}>
                {type} ×
              </button>
            )}
            {category !== 'all' && (
              <button type="button" className="tag-pill clickable" onClick={() => setCategory('all')}>
                {category} ×
              </button>
            )}
            {accountId !== 'all' && (
              <button type="button" className="tag-pill clickable" onClick={() => setAccountId('all')}>
                {accountNameMap.get(accountId) || accountId} ×
              </button>
            )}
            {tag !== 'all' && (
              <button type="button" className="tag-pill clickable" onClick={() => setTag('all')}>
                #{tag} ×
              </button>
            )}
            {selectedDate && (
              <button type="button" className="tag-pill clickable tabular-nums" onClick={() => setSelectedDate('')}>
                {selectedDate} ×
              </button>
            )}
          </div>
        )}
      </section>

      {selectedIds.length > 0 && (
        <div className="bulk-bar">
          <strong>
            {selectedIds.length} {t('selectedLabel', 'selected')}
          </strong>
          <div className="bulk-actions">
            <select
              className="input"
              style={{ width: 150 }}
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
            >
              <option value="">{t('setCategoryLabel', 'Set Category...')}</option>
              {state.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              className="input"
              style={{ width: 150 }}
              value={bulkAccountId}
              onChange={(e) => setBulkAccountId(e.target.value)}
            >
              <option value="">{t('setAccountLabel', 'Set Account...')}</option>
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleBulkApply}>
              {t('applyBulkBtn', 'Apply')}
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmBulkDelete(true)}>
              {t('deleteSelectedBtn', 'Delete Selected')}
            </button>
          </div>
        </div>
      )}

      {grouped.length === 0 ? (
        <div className="card">
          <EmptyState
            variant="ledger"
            title={t('transactions', 'Transactions')}
            description={t('noMatchingTx', 'No transactions match the active filters.')}
            actionLabel={t('addTransaction', 'Add Transaction')}
            onAction={onOpenNew}
          />
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.date} className="tx-group">
            <div className="tx-group-header">
              <span>{group.label}</span>
              <span className="tabular-nums">{fmt(group.netAmount)}</span>
            </div>

            <div className="tx-group-list">
            <AnimatePresence mode="popLayout" initial={false}>
            {group.items.map((tx) => {
              const resolvedType = resolveTransactionType(tx);
              const { Icon, color, bg } = getCategoryVisual(tx.category, resolvedType);
              const isSelected = selectedIds.includes(tx.id);
              const accLabel = accountNameMap.get(tx.accountId) || t('accPrimary', 'Account');
              const toLabel = tx.toAccountId ? accountNameMap.get(tx.toAccountId) || '' : '';

              return (
                <motion.article
                  key={tx.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  className="tx-item"
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(tx.id)}
                    aria-label={`Select ${tx.text}`}
                    style={{ width: 16, height: 16 }}
                  />

                  <span className="tx-icon" style={{ backgroundColor: bg, color }}>
                    <Icon size={17} strokeWidth={1.8} />
                  </span>

                  <div className="tx-main">
                    <div className="tx-title-row">
                      <span className="tx-title">{tx.text}</span>
                      {tx.splits && tx.splits.length > 0 && (
                        <span className="split-badge" title={tx.splits.map((s) => `${s.category}: ${s.amount}`).join(', ')}>
                          <SplitSquareVertical size={12} strokeWidth={2} />
                          {t('splitLabel', 'Split')} ({tx.splits.length})
                        </span>
                      )}
                      {tx.iou && tx.iou.owedAmount > 0 && (
                        <span className={`iou-badge ${tx.iou.settled ? 'settled' : ''}`}>
                          {tx.iou.settled
                            ? `Settled (${tx.iou.counterparty})`
                            : `${tx.iou.counterparty} owes ${fmt(tx.iou.owedAmount)}`}
                        </span>
                      )}
                      {tx.iou && !tx.iou.settled && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ height: 22, padding: '0 8px', fontSize: '0.72rem' }}
                          onClick={() => markIouSettled(tx.id)}
                        >
                          {t('markSettledBtn', 'Mark Settled')}
                        </button>
                      )}
                      {tx.receiptId && (
                        <button
                          type="button"
                          className="receipt-chip"
                          onClick={() => setActiveReceipt({ id: tx.receiptId!, title: tx.text })}
                        >
                          <Paperclip size={12} strokeWidth={2} />
                          <span>{t('receiptBtn', 'Receipt')}</span>
                        </button>
                      )}
                    </div>

                    <div className="tx-meta-row">
                      <span>{tx.splits && tx.splits.length > 0 ? tx.splits.map((s) => s.category).join(' · ') : tx.category}</span>
                      <span>·</span>
                      <span>{resolvedType === 'transfer' && toLabel ? `${accLabel} -> ${toLabel}` : accLabel}</span>
                      {tx.notes && (
                        <>
                          <span>·</span>
                          <span>{tx.notes}</span>
                        </>
                      )}
                    </div>

                    {tx.splits && tx.splits.length > 0 && (
                      <div className="split-detail-row">
                        {tx.splits.map((sp, i) => (
                          <span key={`${sp.category}-${i}`} className="split-detail-chip tabular-nums">
                            {sp.category}: {fmt(sp.amount)}
                          </span>
                        ))}
                      </div>
                    )}

                    {tx.tags && tx.tags.length > 0 && (
                      <div className="tx-tags-row">
                        {tx.tags.map((tg) => (
                          <button
                            key={tg}
                            type="button"
                            className="tag-pill clickable"
                            onClick={() => setTag(tg)}
                          >
                            <Tag size={11} strokeWidth={2} />
                            <span>#{tg}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="tx-amount-col">
                    <span className={`tx-amount tabular-nums ${resolvedType}`}>
                      {resolvedType === 'income' ? '+' : resolvedType === 'expense' ? '-' : ''}
                      {fmt(Math.abs(tx.amount))}
                    </span>

                    <div className="tx-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Duplicate ${tx.text}`}
                        title={t('duplicateBtn', 'Duplicate')}
                        onClick={() => duplicateTransaction(tx.id)}
                      >
                        <Copy size={13} strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Edit ${tx.text}`}
                        title={t('editBtn', 'Edit')}
                        onClick={() => onEditTransaction(tx)}
                      >
                        <Edit2 size={13} strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Delete ${tx.text}`}
                        title={t('deleteBtn', 'Delete')}
                        onClick={() => deleteTransactionWithUndo(tx.id)}
                      >
                        <Trash2 size={13} strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
            </AnimatePresence>
            </div>
          </section>
        ))
      )}

      {filteredTransactions.length > visibleCount && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn"
            onClick={() => setVisibleCount((prev) => prev + 60)}
          >
            {t('loadMoreTxBtn', 'Show more')} ({filteredTransactions.length - visibleCount} {t('remainingWord', 'remaining')})
          </button>
        </div>
      )}

      <ReceiptModal
        receiptId={activeReceipt?.id ?? null}
        title={activeReceipt ? `${t('receiptBtn', 'Receipt')}: ${activeReceipt.title}` : ''}
        onClose={() => setActiveReceipt(null)}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title={t('bulkDeleteTitle', 'Delete Selected Entries?')}
        message={`${selectedIds.length} ${t('bulkDeleteMsg', 'transactions will be removed permanently.')}`}
        confirmLabel={t('deleteBtn', 'Delete')}
        cancelLabel={t('cancelBtn', 'Cancel')}
        onConfirm={() => {
          bulkDeleteTransactions(selectedIds);
          setSelectedIds([]);
          setConfirmBulkDelete(false);
        }}
      />
    </div>
  );
};

import React, { useState } from 'react';
import { Calculator, Database, Edit2, HardDrive, Lock, Pause, Play, Plus, RotateCcw, ShieldCheck, Sparkles, Trash2, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { LANG_LABELS, useI18n } from '../../hooks/useI18n.tsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import { DEFAULT_CATEGORIES } from '../../core/storage.ts';
import { formatCurrency } from '../../core/formatters.ts';
import type {
  CurrencyCode,
  LanguageCode,
  RecurringRule,
  ThemeAccent,
  ThemeSurface
} from '../../types/finance.ts';

interface SettingsViewProps {
  onEditRule: (rule: RecurringRule) => void;
  onOpenBackup?: () => void;
  onOpenCalculators?: () => void;
  onOpenLegal?: () => void;
}

const SURFACE_THEMES: Array<{
  id: ThemeSurface;
  name: string;
  subtitle: string;
  defaultAccent: ThemeAccent;
  previewBg: string;
  previewSidebar: string;
  previewCard: string;
  previewAccent: string;
}> = [
  {
    id: 'paper',
    name: 'Warm Paper',
    subtitle: 'Calm Editorial',
    defaultAccent: 'jade',
    previewBg: '#faf8f5',
    previewSidebar: '#f2efe9',
    previewCard: '#ffffff',
    previewAccent: '#0f766e'
  },
  {
    id: 'mercury',
    name: 'Mercury Slate',
    subtitle: 'Ink Fintech',
    defaultAccent: 'indigo',
    previewBg: '#11121a',
    previewSidebar: '#0e1017',
    previewCard: '#181a24',
    previewAccent: '#4338ca'
  },
  {
    id: 'copilot',
    name: 'Copilot Carbon',
    subtitle: 'High Contrast',
    defaultAccent: 'jade',
    previewBg: '#09090b',
    previewSidebar: '#0c0c0f',
    previewCard: '#141418',
    previewAccent: '#0f766e'
  },
  {
    id: 'cloud',
    name: 'Cloud Trust',
    subtitle: 'Banking Bright',
    defaultAccent: 'cobalt',
    previewBg: '#f8fafc',
    previewSidebar: '#f1f5f9',
    previewCard: '#ffffff',
    previewAccent: '#1d4ed8'
  }
];

const ACCENT_OPTIONS: Array<{ id: ThemeAccent; label: string; color: string }> = [
  { id: 'jade', label: 'Jade', color: '#0f766e' },
  { id: 'cobalt', label: 'Cobalt', color: '#1d4ed8' },
  { id: 'indigo', label: 'Indigo', color: '#4338ca' },
  { id: 'amber', label: 'Amber', color: '#b45309' },
  { id: 'crimson', label: 'Crimson', color: '#be123c' },
  { id: 'graphite', label: 'Graphite', color: '#18181b' }
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  onEditRule,
  onOpenBackup,
  onOpenCalculators,
  onOpenLegal
}) => {
  const {
    state,
    updateSettings,
    addCategory,
    deleteCategory,
    addAutoRule,
    deleteAutoRule,
    toggleRecurringPause,
    recordRecurringNow,
    deleteRecurringRule,
    enablePinLock,
    disablePinLock,
    lockNow,
    loadDemoData,
    resetAllData
  } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [newCategory, setNewCategory] = useState('');
  const [ruleKeyword, setRuleKeyword] = useState('');
  const [ruleCategory, setRuleCategory] = useState(state.categories[0] || 'Food');
  const [ruleTag, setRuleTag] = useState('');
  const [pinDraft, setPinDraft] = useState('');
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const fmt = (val: number) =>
    formatCurrency(val, state.settings.currency, state.settings.privacyMode);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = addCategory(newCategory);
    if (ok) {
      setNewCategory('');
      toast.success(t('catAddedMsg', 'Category added.'));
    } else {
      toast.info(t('catExistsMsg', 'Category already exists or is empty.'));
    }
  };

  const handlePinSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) {
      toast.error(t('invalidPinErr', 'Please enter a 4-digit numeric PIN.'));
      return;
    }
    await enablePinLock(pinDraft);
    setPinDraft('');
    toast.success(t('pinEnabledMsg', '4-digit App Lock PIN enabled locally.'));
  };

  return (
    <div className="view-container">
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 className="card-title">{t('appearanceTitle', 'Preferences & Theme')}</h2>

        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="settings-currency" className="form-label">
              {t('currencyLabel', 'Currency')}
            </label>
            <select
              id="settings-currency"
              className="input"
              value={state.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value as CurrencyCode })}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="settings-lang" className="form-label">
              {t('languageLabel', 'Language')}
            </label>
            <select
              id="settings-lang"
              className="input"
              value={state.settings.lang}
              onChange={(e) => updateSettings({ lang: e.target.value as LanguageCode })}
            >
              {(['en', 'hi', 'gu'] as LanguageCode[]).map((code) => (
                <option key={code} value={code}>
                  {LANG_LABELS[code]} ({code.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="settings-paycycle" className="form-label">
            {t('payCycleStartLabel', 'Pay-Cycle Start Day')}
          </label>
          <select
            id="settings-paycycle"
            className="input"
            style={{ maxWidth: 220 }}
            value={state.settings.payCycleStartDay || 1}
            onChange={(e) => updateSettings({ payCycleStartDay: Number(e.target.value) })}
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <span className="form-label">{t('surfaceThemeLabel', 'Fintech UI Theme')}</span>
          <div className="surface-theme-grid">
            {SURFACE_THEMES.map((theme) => {
              const isActive = (state.settings.themeSurface || 'paper') === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  className={`surface-theme-card ${isActive ? 'active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() =>
                    updateSettings({
                      themeSurface: theme.id,
                      themeAccent: theme.defaultAccent,
                      darkMode: theme.id === 'mercury' || theme.id === 'copilot'
                    })
                  }
                >
                  <div className="surface-preview" style={{ backgroundColor: theme.previewBg }}>
                    <span className="surface-preview-sidebar" style={{ backgroundColor: theme.previewSidebar }} />
                    <span className="surface-preview-card" style={{ backgroundColor: theme.previewCard }}>
                      <span className="surface-preview-bar" style={{ backgroundColor: theme.previewAccent }} />
                      <span className="surface-preview-dot" style={{ backgroundColor: theme.previewAccent }} />
                    </span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{theme.name}</div>
                    <div className="info-text" style={{ fontSize: '0.75rem' }}>{theme.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-group">
          <span className="form-label">{t('accentThemeLabel', 'Accent Color')}</span>
          <div className="theme-swatch-grid">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`theme-swatch ${state.settings.themeAccent === opt.id ? 'active' : ''}`}
                onClick={() => updateSettings({ themeAccent: opt.id })}
              >
                <span className="swatch-dot" style={{ backgroundColor: opt.color }} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={17} strokeWidth={1.9} />
            <span>{t('pinLockTitle', 'Local 4-Digit App PIN Lock')}</span>
          </h2>
          {state.settings.pinHash && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={lockNow}>
                <Lock size={14} />
                <span>{t('lockNowBtn', 'Lock Now')}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  disablePinLock();
                  toast.info(t('pinDisabledMsg', 'App PIN Lock disabled.'));
                }}
              >
                <Unlock size={14} />
                <span>{t('disablePinBtn', 'Remove PIN')}</span>
              </button>
            </div>
          )}
        </div>

        <p className="info-text">
          {state.settings.pinHash
            ? t('pinActiveDesc', 'PIN lock is active. Set a new 4-digit code below to update it.')
            : t('pinInactiveDesc', 'Protect balances on shared devices using a SHA-256 hashed 4-digit local PIN.')}
        </p>

        <form onSubmit={handlePinSave} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={4}
            className="input tabular-nums"
            style={{ width: 140 }}
            value={pinDraft}
            onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="4 digits"
            aria-label={t('newPinLabel', 'New 4-digit PIN')}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            {state.settings.pinHash ? t('updatePinBtn', 'Update PIN') : t('enablePinBtn', 'Enable PIN Lock')}
          </button>
        </form>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">{t('categoriesTitle', 'Categories')}</h2>
        <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ maxWidth: 260 }}
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder={t('newCategoryPlaceholder', 'New category name...')}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={14} />
            <span>{t('addCategoryBtn', 'Add Category')}</span>
          </button>
        </form>
        <div className="category-chip-grid">
          {state.categories.map((cat) => {
            const isDefault = DEFAULT_CATEGORIES.includes(cat);
            return (
              <span key={cat} className="category-chip">
                <span>{cat}</span>
                {!isDefault && (
                  <button
                    type="button"
                    aria-label={`Remove ${cat}`}
                    style={{ border: 0, background: 'transparent', padding: 0, display: 'inline-flex' }}
                    onClick={() => deleteCategory(cat)}
                  >
                    <Trash2 size={13} strokeWidth={1.8} />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">{t('autoRulesTitle', 'Merchant Auto-Rules')}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ruleKeyword.trim()) return;
            addAutoRule({
              keyword: ruleKeyword.trim(),
              category: ruleCategory,
              tag: ruleTag.trim().replace(/^#+/, '').toLowerCase() || undefined
            });
            setRuleKeyword('');
            setRuleTag('');
            toast.success('Auto-categorization rule saved.');
          }}
          className="filter-row-secondary"
        >
          <input
            className="input"
            value={ruleKeyword}
            onChange={(e) => setRuleKeyword(e.target.value)}
            placeholder="Keyword (e.g., Swiggy)"
            aria-label="Rule keyword"
          />
          <select className="input" aria-label="Rule category" value={ruleCategory} onChange={(e) => setRuleCategory(e.target.value)}>
            {state.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={ruleTag}
              onChange={(e) => setRuleTag(e.target.value)}
              placeholder="#tag"
              aria-label="Rule tag"
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ height: 36 }}>
              Add
            </button>
          </div>
        </form>
        {(state.autoRules || []).length > 0 && (
          <div className="category-chip-grid">
            {(state.autoRules || []).map((rule) => (
              <span key={rule.id} className="category-chip">
                <span>&quot;{rule.keyword}&quot; -&gt; {rule.category}{rule.tag ? ` #${rule.tag}` : ''}</span>
                <button
                  type="button"
                  aria-label={`Remove rule ${rule.keyword}`}
                  style={{ border: 0, background: 'transparent', padding: 0, display: 'inline-flex' }}
                  onClick={() => deleteAutoRule(rule.id)}
                >
                  <Trash2 size={13} strokeWidth={1.8} />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">{t('recurringRulesTitle', 'Recurring Schedules')}</h2>
        {state.recurringTransactions.length === 0 ? (
          <p className="empty-state-inline">{t('noRulesText', 'No recurring rules created yet.')}</p>
        ) : (
          <div className="upcoming-list">
            {state.recurringTransactions.map((rule) => (
              <div key={rule.id} className="upcoming-row">
                <div>
                  <strong>
                    {rule.text} {rule.paused ? `(${t('pausedLabel', 'Paused')})` : ''}
                  </strong>
                  <div className="info-text">
                    {rule.recurrence} · {rule.category} · {rule.date}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="tabular-nums" style={{ fontWeight: 700, marginRight: 4 }}>
                    {fmt(Math.abs(rule.amount))}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    title={rule.paused ? t('resumeBtn', 'Resume') : t('pauseBtn', 'Pause')}
                    aria-label={rule.paused ? `Resume ${rule.text}` : `Pause ${rule.text}`}
                    onClick={() => toggleRecurringPause(rule.id)}
                  >
                    {rule.paused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const status = recordRecurringNow(rule.id);
                      if (status === 'recorded') toast.success(t('recordedNow', 'Recorded transaction.'));
                      else if (status === 'already-recorded') toast.info(t('alreadyRecordedMsg', 'Already recorded for today.'));
                    }}
                  >
                    {t('payNowBtn', 'Record Now')}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit rule ${rule.text}`}
                    onClick={() => onEditRule(rule)}
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Delete rule ${rule.text}`}
                    onClick={() => deleteRecurringRule(rule.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Database size={18} strokeWidth={1.8} />
          <h2 className="card-title">{t('dataActionsTitle', 'Demo & Reset')}</h2>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => setConfirmDemo(true)}>
            <Sparkles size={15} strokeWidth={1.8} />
            <span>{t('loadDemoData', 'Load Sample Demo Data')}</span>
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={15} strokeWidth={1.8} />
            <span>{t('resetDataBtn', 'Reset All Data')}</span>
          </button>
        </div>
      </section>

      {(onOpenBackup || onOpenCalculators || onOpenLegal) && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="card-title">{t('toolsShortcutsTitle', 'Backups, Planners & Privacy')}</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onOpenBackup && (
              <button type="button" className="btn btn-sm" onClick={onOpenBackup}>
                <HardDrive size={14} />
                <span>{t('exportImport', 'Backup & Reports')}</span>
              </button>
            )}
            {onOpenCalculators && (
              <button type="button" className="btn btn-sm" onClick={onOpenCalculators}>
                <Calculator size={14} />
                <span>{t('calculatorsTitle', 'Calculators & Planners')}</span>
              </button>
            )}
            {onOpenLegal && (
              <button type="button" className="btn btn-sm" onClick={onOpenLegal}>
                <ShieldCheck size={14} />
                <span>{t('privacyTermsBtn', 'Privacy & Terms')}</span>
              </button>
            )}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmDemo}
        onOpenChange={setConfirmDemo}
        title={t('loadDemoTitle', 'Load Sample Finance Dataset?')}
        message={t('loadDemoMsg', 'This replaces current local data with realistic sample accounts, budgets, split transactions, tags, and goals.')}
        confirmLabel={t('loadDemoBtn', 'Load Demo Data')}
        cancelLabel={t('cancelBtn', 'Cancel')}
        onConfirm={() => {
          loadDemoData();
          setConfirmDemo(false);
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t('resetTitle', 'Reset All Local Data?')}
        message={t('resetMsg', 'All transactions, budgets, accounts, and goals in this browser will be erased.')}
        confirmLabel={t('resetDataBtn', 'Reset All Data')}
        cancelLabel={t('cancelBtn', 'Cancel')}
        onConfirm={() => {
          resetAllData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};

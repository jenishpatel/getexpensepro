import React, { useMemo, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, HardDrive, Lock, Printer, ShieldCheck, Table2, Upload } from 'lucide-react';
import { AppDialog } from '../../components/ui/AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import { parseCsv } from '../../core/csv.ts';
import { CsvMapperModal } from './CsvMapperModal.tsx';

export const BackupView: React.FC = () => {
  const {
    state,
    exportAllCsv,
    importCsvFile,
    exportJsonBackup,
    importJsonFile,
    exportEncryptedBackup,
    importEncryptedBackupFile
  } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);
  const [mappedRows, setMappedRows] = useState<string[][] | null>(null);
  const [cryptoMode, setCryptoMode] = useState<'export' | 'import' | null>(null);
  const [pendingEncryptedFile, setPendingEncryptedFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [cryptoError, setCryptoError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleCsvInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importCsvFile(file);
    e.target.value = '';
  };

  const handleBankCsvInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const rows = parseCsv(await file.text());
    if (rows.length > 1) {
      setMappedRows(rows);
    }
    e.target.value = '';
  };

  const handleJsonInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importJsonFile(file);
    e.target.value = '';
  };

  const handleEncryptedInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingEncryptedFile(file);
    setPassphrase('');
    setCryptoError('');
    setCryptoMode('import');
    e.target.value = '';
  };

  const closeCryptoModal = () => {
    setCryptoMode(null);
    setPendingEncryptedFile(null);
    setPassphrase('');
    setCryptoError('');
    setBusy(false);
  };

  const handleCryptoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.trim().length < 4) {
      setCryptoError(t('passphraseMinErr', 'Passphrase must be at least 4 characters.'));
      return;
    }
    setBusy(true);
    setCryptoError('');
    const ok =
      cryptoMode === 'export'
        ? await exportEncryptedBackup(passphrase)
        : pendingEncryptedFile
          ? await importEncryptedBackupFile(pendingEncryptedFile, passphrase)
          : false;
    setBusy(false);
    if (ok) {
      closeCryptoModal();
    } else if (cryptoMode === 'import') {
      setCryptoError(t('decryptFailedErr', 'Incorrect passphrase or corrupted backup file.'));
    }
  };

  const storageKb = useMemo(() => {
    try {
      const approxBytes = JSON.stringify({
        transactions: state.transactions,
        recurringTransactions: state.recurringTransactions,
        budgets: state.budgets,
        accounts: state.accounts,
        goals: state.goals
      }).length;
      return Math.max(1, Math.round(approxBytes / 1024));
    } catch {
      return 1;
    }
  }, [state]);

  return (
    <div className="view-container">
      <section className="card storage-health-bar" aria-label={t('storageHealthTitle', 'Local storage health')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <HardDrive size={18} strokeWidth={1.8} />
          <div>
            <strong>{t('storageHealthTitle', 'Local Vault Storage Health')}</strong>
            <div className="info-text tabular-nums">
              {storageKb} KB {t('usedOfLocal', 'used in local browser storage')} · {state.transactions.length}{' '}
              {t('entriesCountLabel', 'entries')}
            </div>
          </div>
        </div>
        <span className="delta-badge positive tabular-nums">
          {Math.min(99, Math.max(1, Math.round((storageKb / 5120) * 100)))}% {t('quotaUsedLabel', 'of 5 MB ledger quota')}
        </span>
      </section>

      <section className="cards-grid-2">
        <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileSpreadsheet size={20} strokeWidth={1.8} />
            <h2 className="card-title">{t('csvSectionTitle', 'CSV Ledger Exchange')}</h2>
          </div>
          <p className="info-text">
            {t(
              'csvSectionDesc',
              'Export all transactions for Excel / Google Sheets, or import records using ExpensePro CSV columns.'
            )}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={exportAllCsv}>
              <Download size={15} strokeWidth={1.9} />
              <span>{t('exportCsvBtn', 'Export All CSV')}</span>
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Upload size={15} strokeWidth={1.9} />
              <span>{t('importCsvBtn', 'Import CSV')}</span>
              <input type="file" accept=".csv,text/csv" hidden onChange={handleCsvInput} />
            </label>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Table2 size={15} strokeWidth={1.9} />
              <span>{t('bankCsvMapperTitle', 'Map Bank CSV Columns')}</span>
              <input type="file" accept=".csv,text/csv" hidden onChange={handleBankCsvInput} />
            </label>
          </div>
        </article>

        <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileJson size={20} strokeWidth={1.8} />
            <h2 className="card-title">{t('jsonSectionTitle', 'Full JSON Snapshot Backup')}</h2>
          </div>
          <p className="info-text">
            {t(
              'jsonSectionDesc',
              'Includes transactions, splits, tags, recurring rules, accounts, budgets, savings goals, categories, and settings.'
            )}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={exportJsonBackup}>
              <Download size={15} strokeWidth={1.9} />
              <span>{t('exportJsonBtn', 'Download JSON Backup')}</span>
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Upload size={15} strokeWidth={1.9} />
              <span>{t('importJsonBtn', 'Restore JSON')}</span>
              <input type="file" accept=".json,application/json" hidden onChange={handleJsonInput} />
            </label>
          </div>
        </article>
      </section>

      <section className="cards-grid-2">
        <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={20} strokeWidth={1.8} />
            <h2 className="card-title">{t('encryptedBackupTitle', 'AES-GCM Encrypted Vault (.epbackup)')}</h2>
          </div>
          <p className="info-text">
            {t(
              'encryptedBackupDesc',
              'Password-encrypt your full backup using PBKDF2 + AES-256-GCM before sharing via email or cloud storage.'
            )}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPassphrase('');
                setCryptoError('');
                setCryptoMode('export');
              }}
            >
              <Lock size={15} strokeWidth={1.9} />
              <span>{t('exportEncryptedBtn', 'Encrypt & Download')}</span>
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Upload size={15} strokeWidth={1.9} />
              <span>{t('importEncryptedBtn', 'Decrypt & Restore')}</span>
              <input type="file" accept=".epbackup,.json,application/json" hidden onChange={handleEncryptedInput} />
            </label>
          </div>
        </article>

        <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Printer size={19} strokeWidth={1.8} />
              <h2 className="card-title">{t('printSectionTitle', 'Printable Statement & PDF')}</h2>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={15} strokeWidth={1.9} />
              <span>{t('printReport', 'Print / Save PDF')}</span>
            </button>
          </div>
          <p className="info-text">
            {t(
              'printSectionDesc',
              'Navigation chrome and buttons are automatically hidden during printing, and dark-mode ink resets cleanly to crisp dark paper text.'
            )}
          </p>
        </article>
      </section>

      {mappedRows && (
        <CsvMapperModal
          open={Boolean(mappedRows)}
          onOpenChange={(v) => { if (!v) setMappedRows(null); }}
          rows={mappedRows}
        />
      )}

      <AppDialog
        open={cryptoMode !== null}
        onOpenChange={(v) => { if (!v) closeCryptoModal(); }}
        title={
          cryptoMode === 'export'
            ? t('encryptBackupModalTitle', 'Protect Backup with Passphrase')
            : t('decryptBackupModalTitle', 'Unlock Encrypted Backup')
        }
        maxWidth={420}
      >
        <form onSubmit={handleCryptoSubmit} className="form-group" style={{ gap: 12 }}>
          <p className="info-text">
            {cryptoMode === 'export'
              ? t('encryptBackupHint', 'Remember this passphrase — ExpensePro cannot recover encrypted files without it.')
              : `${t('decryptFileLabel', 'File')}: ${pendingEncryptedFile?.name || 'backup.epbackup'}`}
          </p>
          {cryptoError && <div className="error-message show">{cryptoError}</div>}
          <div className="form-group">
            <label htmlFor="backup-passphrase" className="form-label">
              {t('passphraseLabel', 'Passphrase (min 4 characters)')}
            </label>
            <input
              id="backup-passphrase"
              type="password"
              autoComplete={cryptoMode === 'export' ? 'new-password' : 'current-password'}
              className="input"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter passphrase..."
              required
            />
          </div>
          <div className="btn-modal-group">
            <button type="button" className="btn" onClick={closeCryptoModal}>
              {t('cancelBtn', 'Cancel')}
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy
                ? t('workingLabel', 'Working...')
                : cryptoMode === 'export'
                  ? t('downloadVaultBtn', 'Download .epbackup')
                  : t('restoreVaultBtn', 'Decrypt & Restore')}
            </button>
          </div>
        </form>
      </AppDialog>
    </div>
  );
};

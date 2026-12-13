import React, { useEffect, useState } from 'react';
import { AppDialog } from '../../components/ui/AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';
import type { Account, AccountType } from '../../types/finance.ts';

interface AccountModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAccount: Account | null;
}

export const AccountModal: React.FC<AccountModalProps> = ({ open, onOpenChange, editingAccount }) => {
  const { state, addAccount, updateAccount } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [creditLimit, setCreditLimit] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingAccount) {
      setName(editingAccount.name);
      setType(editingAccount.type);
      setOpeningBalance(String(editingAccount.openingBalance));
      setCreditLimit(editingAccount.creditLimit ? String(editingAccount.creditLimit) : '');
    } else {
      setName('');
      setType('bank');
      setOpeningBalance('0');
      setCreditLimit('');
    }
  }, [open, editingAccount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const bal = Number(openingBalance);
    const limitNum = type === 'card' && creditLimit.trim() ? Number(creditLimit) : undefined;
    if (!cleanName || !Number.isFinite(bal) || (limitNum !== undefined && (!Number.isFinite(limitNum) || limitNum <= 0))) {
      setError(t('invalidAccountErr', 'Enter an account name and valid opening balance.'));
      return;
    }
    if (editingAccount) {
      updateAccount({ id: editingAccount.id, name: cleanName, type, openingBalance: bal, creditLimit: limitNum });
    } else {
      addAccount({ name: cleanName, type, openingBalance: bal, creditLimit: limitNum });
    }
    onOpenChange(false);
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingAccount ? t('editAccountTitle', 'Edit Account') : t('addAccountTitle', 'New Account')}
    >
      <form onSubmit={handleSubmit} className="form-group" style={{ gap: 12 }}>
        {error && <div className="error-message show">{error}</div>}
        <div className="form-group">
          <label htmlFor="acc-name-input" className="form-label">
            {t('accountNameLabel', 'Account Name')}
          </label>
          <input
            id="acc-name-input"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Savings Bank"
            required
          />
        </div>
        <div className="form-row-2">
          <div className="form-group">
            <label htmlFor="acc-type-select" className="form-label">
              {t('accountTypeLabel', 'Type')}
            </label>
            <select
              id="acc-type-select"
              className="input"
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
            >
              <option value="bank">{t('accBank', 'Bank / UPI')}</option>
              <option value="cash">{t('accCash', 'Cash')}</option>
              <option value="card">{t('accCard', 'Credit Card')}</option>
              <option value="wallet">{t('accWallet', 'Digital Wallet')}</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="acc-balance-input" className="form-label">
              {t('openingBalanceLabel', 'Opening Balance')}
            </label>
            <input
              id="acc-balance-input"
              type="number"
              step="0.01"
              className="input tabular-nums"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              required
            />
          </div>
        </div>
        {type === 'card' && (
          <div className="form-group">
            <label htmlFor="acc-credit-limit" className="form-label">
              {t('creditLimitLabel', 'Credit Limit')}
            </label>
            <input
              id="acc-credit-limit"
              type="number"
              step="100"
              min="1"
              className="input tabular-nums"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              placeholder="50000"
            />
          </div>
        )}
        <div className="btn-modal-group">
          <button type="button" className="btn" onClick={() => onOpenChange(false)}>
            {t('cancelBtn', 'Cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            {editingAccount ? t('saveChangesBtn', 'Save Changes') : t('saveAccountBtn', 'Save Account')}
          </button>
        </div>
      </form>
    </AppDialog>
  );
};

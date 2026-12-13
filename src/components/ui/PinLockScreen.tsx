import React, { useState } from 'react';
import { BrandLogo } from './BrandLogo.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';

export const PinLockScreen: React.FC = () => {
  const { state, unlockWithPin } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError(t('invalidPinErr', 'Please enter a 4-digit numeric PIN.'));
      return;
    }
    const ok = await unlockWithPin(pin);
    if (!ok) {
      setError(t('wrongPinErr', 'Incorrect PIN. Try again.'));
      setPin('');
    }
  };

  return (
    <div className="pin-lock-backdrop" role="dialog" aria-modal="true" aria-label={t('pinLockTitle', 'App PIN Lock')}>
      <form className="pin-lock-card" onSubmit={handleSubmit}>
        <span className="brand-mark pin-lock-badge">
          <BrandLogo size={24} />
        </span>
        <h1>{t('appTitle', 'ExpensePro')}</h1>
        <p className="info-text">{t('enterPinUnlock', 'Enter 4-digit PIN to unlock')}</p>
        {error && <div className="error-message show">{error}</div>}
        <input
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          autoFocus
          value={pin}
          onChange={(e) => {
            setError('');
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
          }}
          placeholder="••••"
          className="pin-input-field tabular-nums"
          aria-label={t('pinInputLabel', '4-Digit PIN')}
        />
        <button type="submit" className="btn btn-primary">
          {t('unlockBtn', 'Unlock')}
        </button>
      </form>
    </div>
  );
};

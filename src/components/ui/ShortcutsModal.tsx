import React from 'react';
import { AppDialog } from './AppDialog.tsx';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';

interface ShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onOpenChange }) => {
  const { state } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  const rows = [
    { label: t('shortcutCmdPalette', 'Open Command Palette'), keys: ['Ctrl', 'K'] },
    { label: t('shortcutNewTx', 'New Transaction'), keys: ['N'] },
    { label: t('shortcutSearch', 'Search Ledger'), keys: ['/'] },
    { label: t('shortcutHelp', 'Show This Help'), keys: ['?'] },
    { label: t('shortcutClose', 'Close Open Dialog'), keys: ['Esc'] }
  ];

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('shortcutsTitle', 'Keyboard Shortcuts')}
      instant
      maxWidth={440}
    >
      <div className="shortcuts-grid">
        {rows.map((r) => (
          <div key={r.label} className="shortcut-row">
            <span>{r.label}</span>
            <span className="shortcut-keys">
              {r.keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </span>
          </div>
        ))}
      </div>
    </AppDialog>
  );
};

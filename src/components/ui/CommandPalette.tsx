import React from 'react';
import { Command } from 'cmdk';
import { Search, X } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore.tsx';
import { useI18n } from '../../hooks/useI18n.tsx';

export interface PaletteCommand {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: PaletteCommand[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onOpenChange, commands }) => {
  const { state } = useFinanceStore();
  const { t } = useI18n(state.settings.lang);

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label={t('commandPlaceholder', 'Command palette')}
      className="cmdk-dialog-wrapper"
    >
      <div className="cmdk-card">
        <div className="command-search-row">
          <span className="command-search-icon" aria-hidden="true">
            <Search size={16} strokeWidth={1.8} />
          </span>
          <Command.Input
            placeholder={t('commandPlaceholder', 'Type a command or jump to a section...')}
            enterKeyHint="search"
            autoFocus
          />
          <button
            type="button"
            className="modal-close-btn static-close"
            aria-label="Close command palette"
            onClick={() => onOpenChange(false)}
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
        <Command.List className="command-palette-list">
          <Command.Empty className="empty-state-inline">No matching commands.</Command.Empty>
          {commands.map((cmd) => (
            <Command.Item
              key={cmd.id}
              value={`${cmd.label} ${cmd.hint}`}
              onSelect={() => {
                onOpenChange(false);
                cmd.run();
              }}
              className="command-item-btn"
            >
              <span>{cmd.label}</span>
              <span className="command-hint">{cmd.hint}</span>
            </Command.Item>
          ))}
        </Command.List>
      </div>
    </Command.Dialog>
  );
};

import React from 'react';
import { AppDialog } from './AppDialog.tsx';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onOpenChange,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm
}) => {
  return (
    <AppDialog open={open} onOpenChange={onOpenChange} title={title} maxWidth={430}>
      <p className="info-text">{message}</p>
      <div className="btn-modal-group">
        <button type="button" className="btn" onClick={() => onOpenChange(false)}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            onConfirm();
            onOpenChange(false);
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </AppDialog>
  );
};

import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

interface AppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  instant?: boolean;
  maxWidth?: number;
}

export const AppDialog: React.FC<AppDialogProps> = ({
  open,
  onOpenChange,
  title,
  children,
  instant = false,
  maxWidth = 470
}) => {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={`radix-overlay ${instant ? 'no-motion' : ''}`} />
        <Dialog.Content
          className={`radix-dialog-content ${instant ? 'no-motion' : ''}`}
          style={{ maxWidth }}
          aria-describedby={undefined}
        >
          <Dialog.Close className="modal-close-btn" aria-label="Close dialog">
            <X size={18} strokeWidth={1.8} />
          </Dialog.Close>
          <Dialog.Title className="radix-dialog-title">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

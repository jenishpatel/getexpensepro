import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { AppDialog } from './AppDialog.tsx';
import { getReceiptDataUrl } from '../../services/receiptsDb.ts';

interface ReceiptModalProps {
  receiptId: string | null;
  title: string;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receiptId, title, onClose }) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!receiptId) {
      setSrc(null);
      return;
    }
    void getReceiptDataUrl(receiptId).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [receiptId]);

  return (
    <AppDialog open={Boolean(receiptId)} onOpenChange={(v) => { if (!v) onClose(); }} title={title} maxWidth={560}>
      {src ? (
        <div className="receipt-preview-box">
          <img src={src} alt={title} className="receipt-full-image" />
          <div className="btn-modal-group">
            <a href={src} download={`${receiptId || 'receipt'}.jpg`} className="btn btn-primary">
              <Download size={16} strokeWidth={1.8} />
              <span>Download</span>
            </a>
          </div>
        </div>
      ) : (
        <p className="empty-state-inline">Loading receipt image...</p>
      )}
    </AppDialog>
  );
};

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const APP_STORAGE_KEYS = [
  'transactions',
  'recurringTransactions',
  'categories',
  'budgets',
  'expensepro_accounts',
  'expensepro_goals',
  'expensepro_auto_rules',
  'expensepro_settings',
  'expensepro_demo_mode',
  'expensepro_last_backup_at',
  'expensepro_backup_nudge_dismiss',
  'lang'
];

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  private handleEmergencyBackup = () => {
    try {
      const dump: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const raw = localStorage.getItem(key);
        try {
          dump[key] = raw ? JSON.parse(raw) : raw;
        } catch {
          dump[key] = raw;
        }
      }
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expensepro_emergency_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Best-effort emergency export
    }
  };

  private handleBackupAndReset = () => {
    this.handleEmergencyBackup();
    try {
      APP_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
      sessionStorage.removeItem('expensepro_entered_app');
    } catch {
      // Ignore storage restriction
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="view-container" style={{ maxWidth: 520, paddingTop: 64 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h1 className="card-title" style={{ fontSize: '1.15rem' }}>
            Something went wrong
          </h1>
          <p className="info-text">
            {this.state.message || 'ExpensePro ran into an unexpected error. Your data remains stored locally.'}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload App
            </button>
            <button type="button" className="btn" onClick={this.handleEmergencyBackup}>
              Download Emergency Backup
            </button>
            <button type="button" className="btn btn-danger" onClick={this.handleBackupAndReset}>
              Backup &amp; Reset App
            </button>
          </div>
        </div>
      </div>
    );
  }
}

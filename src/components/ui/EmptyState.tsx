import React from 'react';

type IllustrationVariant = 'ledger' | 'budget' | 'goal' | 'chart';

interface EmptyStateProps {
  variant: IllustrationVariant;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

const ILLUSTRATIONS: Record<IllustrationVariant, React.ReactNode> = {
  ledger: (
    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
      <rect x="14" y="10" width="44" height="52" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <path d="M24 26H48M24 36H42M24 46H36" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
  budget: (
    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
      <circle cx="36" cy="36" r="24" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <path d="M36 12V36L54 46" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  goal: (
    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
      <circle cx="36" cy="36" r="24" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <circle cx="36" cy="36" r="14" stroke="var(--accent)" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="36" cy="36" r="5" fill="var(--accent)" />
    </svg>
  ),
  chart: (
    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
      <rect x="10" y="14" width="52" height="44" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <path d="M20 44L30 33L40 39L52 24" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  variant,
  title,
  description,
  actionLabel,
  onAction
}) => (
  <div className="empty-state-card">
    {ILLUSTRATIONS[variant]}
    <strong className="empty-state-title">{title}</strong>
    <p className="info-text" style={{ maxWidth: 380 }}>
      {description}
    </p>
    {actionLabel && onAction && (
      <button type="button" className="btn btn-primary btn-sm" onClick={onAction}>
        {actionLabel}
      </button>
    )}
  </div>
);

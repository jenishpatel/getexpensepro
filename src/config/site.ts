export const PUBLIC_SITE_CONFIG = {
  siteName: 'GetExpensePro',
  siteUrl: (import.meta.env?.VITE_SITE_URL as string | undefined)?.trim() || 'https://getexpensepro.jenishdobariya108.workers.dev',
  contactEmail: (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined)?.trim() || '',
  issuesUrl: 'https://github.com/jenishpatel/getexpensepro/issues',
  effectiveDate: '2026-12-14'
};

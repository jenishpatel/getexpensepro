import { useCallback } from 'react';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import gu from '../locales/gu.json';
import type { LanguageCode } from '../types/finance.ts';

const enMap = en as Record<string, string>;
const BUNDLES: Record<LanguageCode, Record<string, string>> = {
  en: enMap,
  hi: hi as Record<string, string>,
  gu: gu as Record<string, string>
};
export const LANG_LABELS: Record<LanguageCode, string> = { en: 'EN', hi: 'हिं', gu: 'ગુ' };
export const LANG_ORDER: LanguageCode[] = ['en', 'hi', 'gu'];

export function translate(lang: LanguageCode, key: string, fallback = ''): string {
  const bundle = BUNDLES[lang] || enMap;
  return bundle[key] || enMap[key] || fallback || key;
}

export function getIntlLocale(lang: LanguageCode): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'gu') return 'gu-IN';
  return 'en-IN';
}

export function useI18n(lang: LanguageCode) {
  const t = useCallback(
    (key: string, fallback = '') => translate(lang, key, fallback),
    [lang]
  );
  return { t, lang, intlLocale: getIntlLocale(lang) };
}

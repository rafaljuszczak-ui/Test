import { getLocales } from 'expo-localization';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { brand } from '@/brand';
import { en, type Dictionary } from '@/i18n/en';
import { pl } from '@/i18n/pl';

export type Locale = 'pl' | 'en';
const dictionaries: Record<Locale, Dictionary> = { pl, en };

// Dotted keys like "feed.watching", derived from the English dictionary.
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type TKey = Leaves<Dictionary>;

function lookup(dict: Dictionary, key: string): string {
  const value = key.split('.').reduce<unknown>((node, part) => {
    if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
    return undefined;
  }, dict);
  return typeof value === 'string' ? value : key;
}

export function translate(locale: Locale, key: TKey, params?: Record<string, string | number>) {
  let text = lookup(dictionaries[locale], key);
  // {app} is the app's name from brand.json, available in every string
  for (const [name, value] of Object.entries({ app: brand.name, ...params })) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

function deviceLocale(): Locale {
  const code = getLocales()[0]?.languageCode;
  // Polish phones get Polish; everyone else (Zurich's German, French and Italian phones included) gets English
  return code === 'pl' ? 'pl' : 'en';
}

type I18n = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: TKey, params?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(deviceLocale);
  const value = useMemo<I18n>(
    () => ({ locale, setLocale, t: (key, params) => translate(locale, key, params) }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

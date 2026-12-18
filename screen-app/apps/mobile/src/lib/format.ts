import type { Locale } from './i18n';

export function money(minor: number, currency: string, locale: Locale) {
  return new Intl.NumberFormat(locale === 'pl' ? 'pl-PL' : 'en-CH', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(minor / 100);
}

export function clock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Streamer rate in minor units per viewer-minute; keep in sync with app_config.streamer_rate_minor. */
export const STREAMER_RATE_MINOR = 4;
export const PAYOUT_CURRENCY = 'CHF';
export const MIN_PAYOUT_MINOR = 2000;

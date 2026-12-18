// Sample data for the browser preview (APP_PREVIEW=1). Not used in real builds.
import type { Balances, CityProgress, FeedItem, Profile, StreamStats } from '@/lib/api';

export type ScreenKind = 'shopping' | 'chess' | 'news' | 'maps' | 'reading' | 'sudoku' | 'recipe';

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

export const feed: (FeedItem & { screen: ScreenKind })[] = [
  { stream_id: 's1', handle: 'anon-4f2a1c', title: 'Szukam butów na zimę, pomóżcie wybrać 👟', place: 'Warszawa', city_id: 'warszawa', viewers: 214, hearts: 1280, started_at: minutesAgo(12), country_code: 'PL', screen: 'shopping' },
  { stream_id: 's2', handle: 'anon-9be310', title: 'Szachy w tramwaju 14, ruch białych', place: 'Warszawa', city_id: 'warszawa', viewers: 88, hearts: 402, started_at: minutesAgo(25), country_code: 'PL', screen: 'chess' },
  { stream_id: 's3', handle: 'anon-c07d55', title: 'Poranne wiadomości przy kawie ☕', place: 'Polska', city_id: null, viewers: 131, hearts: 655, started_at: minutesAgo(7), country_code: 'PL', screen: 'news' },
  { stream_id: 's4', handle: 'anon-71e0aa', title: 'Planuję trasę w Tatry na weekend', place: 'Warszawa', city_id: 'warszawa', viewers: 57, hearts: 219, started_at: minutesAgo(41), country_code: 'PL', screen: 'maps' },
  { stream_id: 's5', handle: 'anon-2d94f8', title: 'Pierogi babci, ale czy dam radę?', place: 'Polska', city_id: null, viewers: 163, hearts: 990, started_at: minutesAgo(18), country_code: 'PL', screen: 'recipe' },
  { stream_id: 's6', handle: 'anon-e5a6b2', title: 'Sudoku do Krakowa, poziom ekspert', place: 'Warszawa', city_id: 'warszawa', viewers: 42, hearts: 133, started_at: minutesAgo(33), country_code: 'PL', screen: 'sudoku' },
  { stream_id: 's7', handle: 'anon-5c13de', title: 'Czytam kryminał w metrze 📖', place: 'Warszawa', city_id: 'warszawa', viewers: 36, hearts: 97, started_at: minutesAgo(9), country_code: 'PL', screen: 'reading' },
];

export const screenFor = (streamId: string): ScreenKind =>
  feed.find((f) => f.stream_id === streamId)?.screen ?? (streamId === 'my-stream' ? 'shopping' : 'news');

export const cities: CityProgress[] = [
  { id: 'warszawa', name: 'Warszawa', country_code: 'PL', streamer_target: 300, verified_streamers: 312, is_unlocked: true, live_now: 47 },
  { id: 'poznan', name: 'Poznań', country_code: 'PL', streamer_target: 300, verified_streamers: 241, is_unlocked: false, live_now: 0 },
  { id: 'krakow', name: 'Kraków', country_code: 'PL', streamer_target: 300, verified_streamers: 198, is_unlocked: false, live_now: 0 },
  { id: 'wroclaw', name: 'Wrocław', country_code: 'PL', streamer_target: 300, verified_streamers: 156, is_unlocked: false, live_now: 0 },
  { id: 'gdansk', name: 'Gdańsk', country_code: 'PL', streamer_target: 300, verified_streamers: 121, is_unlocked: false, live_now: 0 },
  { id: 'zurich', name: 'Zürich', country_code: 'CH', streamer_target: 300, verified_streamers: 38, is_unlocked: false, live_now: 0 },
];

export const user = { id: 'preview-user', email: 'rafal@example.com' };

export const profile: Profile = {
  id: user.id,
  handle: 'anon-rj2026',
  city_id: 'poznan',
  locale: 'pl',
  is_adult_confirmed: true,
  identity_status: 'verified',
  rules_accepted_at: minutesAgo(60 * 24),
  wants_to_stream: true,
  payouts_enabled: true,
  referral_code: 'rafal7',
  referred_by: null,
  double_rate_until: null,
};

export const wallet: Balances = { credits: 42, earnings_minor: 1836, currency: 'CHF' };

let liveSince = Date.now();
export function resetLive() {
  liveSince = Date.now();
}
export function liveStats(): StreamStats {
  const s = Math.max(1, (Date.now() - liveSince) / 1000);
  const viewers = Math.min(140, 6 + Math.round(s * 1.4));
  return {
    viewers,
    hearts: Math.round(s * 2.2),
    reactions: Math.round(s * 2.9),
    earned_minor: Math.round((s / 60) * viewers * 4) + 12,
    currency: 'CHF',
    top_places: [
      { place: 'Warszawa', n: Math.ceil(viewers * 0.46) },
      { place: 'Poznań', n: Math.ceil(viewers * 0.21) },
      { place: 'Kraków', n: Math.ceil(viewers * 0.12) },
    ],
  };
}

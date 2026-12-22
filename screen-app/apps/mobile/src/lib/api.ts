import { supabase } from './supabase';

// ---------------------------------------------------------------------------
// Types mirroring supabase/migrations (keep in sync, or generate with
// `supabase gen types typescript` once the project exists).
// ---------------------------------------------------------------------------
export type AppId = 'browser' | 'games' | 'shopping' | 'social' | 'maps' | 'reading' | 'messages';
export const ALL_APPS: AppId[] = ['browser', 'games', 'shopping', 'social', 'maps', 'reading', 'messages'];
/** Messages are never on by default: the streamer has to choose them. */
export const DEFAULT_APPS: AppId[] = ['browser', 'games', 'shopping', 'reading'];

export type Profile = {
  id: string;
  handle: string;
  city_id: string | null;
  locale: 'pl' | 'en';
  is_adult_confirmed: boolean;
  identity_status: 'none' | 'pending' | 'verified' | 'failed';
  rules_accepted_at: string | null;
  wants_to_stream: boolean;
  payouts_enabled: boolean;
  referral_code: string;
  referred_by: string | null;
  double_rate_until: string | null;
};

/** Countries the app runs in: Poland and Switzerland (Zurich). */
export type CountryCode = 'PL' | 'CH';

export type FeedItem = {
  stream_id: string;
  handle: string;
  title: string;
  place: string;
  city_id: string | null;
  viewers: number;
  hearts: number;
  started_at: string;
  country_code: CountryCode;
};

export type CityProgress = {
  id: string;
  name: string;
  country_code: string;
  streamer_target: number;
  verified_streamers: number;
  is_unlocked: boolean;
  live_now: number;
};

export type Balances = { credits: number; earnings_minor: number; currency: string };
export type StreamStats = {
  viewers: number;
  hearts: number;
  reactions: number;
  earned_minor: number;
  currency: string;
  top_places: { place: string; n: number }[];
};
export type ReactionKind = 'heart' | 'laugh' | 'wow';
export type ReportReason = 'private_info' | 'nudity' | 'violence' | 'minor' | 'illegal' | 'other';
export type LocationMode = 'city' | 'country';

/** Error codes raised by the database functions, used to pick a translated message. */
export const KNOWN_ERRORS = [
  'insufficient_credits',
  'identity_not_verified',
  'rules_not_accepted',
  'stream_not_live',
  'not_adult_confirmed',
  'banned',
  'blocked',
] as const;
export type KnownError = (typeof KNOWN_ERRORS)[number];

export function errorCode(err: unknown): KnownError | null {
  const message = err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : String(err);
  return KNOWN_ERRORS.find((code) => message.includes(code)) ?? null;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

async function invoke<T>(fn: string, body?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body: body ?? {} });
  if (error) {
    // surface the function's own error text when it sent one
    const context = (error as { context?: Response }).context;
    if (context && typeof context.text === 'function') {
      const text = await context.text().catch(() => '');
      throw new Error(text || error.message);
    }
    throw new Error(error.message);
  }
  return data as T;
}

// --- profile ---------------------------------------------------------------
export async function getProfile(): Promise<Profile | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase.from('profiles').select('*').eq('id', auth.user.id).single();
  if (error) throw new Error(error.message);
  return data as Profile;
}

export async function updateProfile(
  patch: Partial<Pick<Profile, 'city_id' | 'locale' | 'is_adult_confirmed' | 'wants_to_stream'>>,
) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('not_signed_in');
  const { error } = await supabase.from('profiles').update(patch).eq('id', auth.user.id);
  if (error) throw new Error(error.message);
}

export const balances = async () => (await rpc<Balances[]>('my_balances'))[0];
export const cityProgress = () => rpc<CityProgress[]>('city_progress');
export const liveFeed = (city: string | null = null, limit = 20) =>
  rpc<FeedItem[]>('live_feed', { p_city: city, p_limit: limit });
export const redeemReferral = (code: string) => rpc<'double_rate' | 'credits' | 'invalid_code' | 'already_redeemed'>('redeem_referral', { p_code: code });

// --- watching --------------------------------------------------------------
export type WatchStart = { sessionId: string; token: string; room: string; delaySeconds: number };
export const startWatching = (streamId: string) => invoke<WatchStart>('watch-start', { streamId });
/** `next_charge_in` is when to call again, in seconds; 0 means the viewer is out of credits. */
export type WatchTick = { balance: number; minutes_billed: number; next_charge_in: number; is_preview: boolean };
export const watchTick = async (sessionId: string) => (await rpc<WatchTick[]>('watch_tick', { p_session: sessionId }))[0];
export const endWatching = (sessionId: string) => rpc<void>('end_view', { p_session: sessionId });
export const react = (streamId: string, kind: ReactionKind) => rpc<void>('react', { p_stream: streamId, p_kind: kind });
export const reportStream = (streamId: string, reason: ReportReason) =>
  rpc<void>('report_stream', { p_stream: streamId, p_reason: reason });
export const blockStreamerOf = (streamId: string) => rpc<void>('block_streamer_of', { p_stream: streamId });

// --- streaming -------------------------------------------------------------
export const acceptRules = () => rpc<void>('accept_rules');
export type StreamStart = { streamId: string; token: string; room: string };
export const startStream = (params: {
  title: string;
  cityId: string;
  locationMode: LocationMode;
  delaySeconds: 15 | 30 | 60;
  allowedApps: AppId[];
}) => invoke<StreamStart>('stream-start', params);
export const setStreamStatus = (streamId: string, status: 'live' | 'paused' | 'ended') =>
  rpc<void>('set_stream_status', { p_stream: streamId, p_status: status });
export const streamStats = async (streamId: string) =>
  (await rpc<StreamStats[]>('stream_stats', { p_stream: streamId }))[0];

// --- money and identity ----------------------------------------------------
export const startIdentityCheck = () => invoke<{ url: string }>('identity-start');
export const startPayoutOnboarding = () => invoke<{ url: string }>('payout-onboarding');
export const requestPayout = () => invoke<{ status: string; amount_minor?: number }>('payout-request');
export const deleteAccount = () => invoke<{ deleted: true }>('delete-account');

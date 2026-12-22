// Stand-in for src/lib/supabase.ts in the browser preview. Answers every call
// the app makes with sample data, so the real screens run without a backend.
// Any e-mail and any 6-digit code sign you in.
import * as data from './data';

type Session = { access_token: string; user: typeof data.user };
type Listener = (event: string, session: Session | null) => void;

const startSignedIn = typeof location !== 'undefined' && /[?&]as=user/.test(location.search);
let session: Session | null = startSignedIn ? { access_token: 'preview', user: data.user } : null;
const listeners = new Set<Listener>();
const profile = { ...data.profile };
let credits = data.wallet.credits;
let earnings = data.wallet.earnings_minor;
/** Streams already opened, so the free first seconds are given once per stream, as on the server. */
const opened = new Map<string, { at: number; paidAt?: number }>();
const PREVIEW_S = 10;

const ok = <T>(value: T) => Promise.resolve({ data: value, error: null });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function setSession(next: Session | null, event: string) {
  session = next;
  listeners.forEach((l) => l(event, next));
}

async function rpc(fn: string, args: Record<string, unknown> = {}) {
  await wait(120);
  switch (fn) {
    case 'my_balances':
      return ok([{ credits, earnings_minor: earnings, currency: data.wallet.currency }]);
    case 'city_progress':
      return ok(data.cities);
    case 'live_feed': {
      const city = args.p_city as string | null;
      return ok(data.feed.filter((f) => !city || f.city_id === city));
    }
    case 'watch_tick': {
      const view = opened.get(String(args.p_session)) ?? { at: Date.now() };
      opened.set(String(args.p_session), view);
      const answer = (next_charge_in: number, is_preview = false) =>
        ok([{ balance: credits, minutes_billed: view.paidAt ? 1 : 0, next_charge_in, is_preview }]);
      const sincePaid = view.paidAt ? (Date.now() - view.paidAt) / 1000 : Infinity;
      if (sincePaid < 55) return answer(Math.ceil(60 - sincePaid));
      const watched = (Date.now() - view.at) / 1000;
      if (!view.paidAt && watched < PREVIEW_S) return answer(Math.ceil(PREVIEW_S - watched), true);
      if (credits < 1) return answer(0);
      credits -= 1;
      view.paidAt = Date.now();
      return answer(60);
    }
    case 'stream_stats':
      return ok([data.liveStats()]);
    case 'redeem_referral':
      credits += 30;
      return ok('credits');
    case 'set_stream_status':
      if (args.p_status === 'ended') earnings += data.liveStats().earned_minor;
      return ok(null);
    case 'accept_rules':
      profile.rules_accepted_at = new Date().toISOString();
      return ok(null);
    default:
      return ok(null); // react, report_stream, block_streamer_of, end_view …
  }
}

async function invoke(fn: string, opts: { body?: Record<string, unknown> } = {}) {
  await wait(250);
  const body = opts.body ?? {};
  switch (fn) {
    case 'watch-start':
      return ok({ sessionId: `view-${body.streamId}`, token: String(body.streamId), room: `relay-${body.streamId}`, delaySeconds: 30 });
    case 'stream-start':
      data.resetLive();
      return ok({ streamId: 'my-stream', token: 'my-stream', room: 'raw-my-stream' });
    case 'identity-start':
    case 'payout-onboarding':
      return ok({ url: 'https://example.com' });
    case 'payout-request':
      earnings = 0;
      return ok({ status: 'sent', amount_minor: 1836 });
    case 'delete-account':
      setSession(null, 'SIGNED_OUT');
      return ok({ deleted: true });
    default:
      return ok(null);
  }
}

function from(table: string) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    single: () => (table === 'profiles' ? ok({ ...profile }) : ok(null)),
    update: (patch: Record<string, unknown>) => {
      if (table === 'profiles') Object.assign(profile, patch);
      return { eq: () => ok(null) };
    },
  };
  return builder;
}

type Channel = { on: (...args: unknown[]) => Channel; subscribe: () => Channel; timer?: ReturnType<typeof setInterval> };

export const supabase = {
  auth: {
    getSession: () => ok({ session }),
    getUser: () => ok({ user: session?.user ?? null }),
    onAuthStateChange: (listener: Listener) => {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    },
    signInWithOtp: async () => {
      await wait(400);
      return { data: {}, error: null };
    },
    verifyOtp: async () => {
      await wait(400);
      setSession({ access_token: 'preview', user: data.user }, 'SIGNED_IN');
      return { data: { session }, error: null };
    },
    signOut: async () => {
      setSession(null, 'SIGNED_OUT');
      return { error: null };
    },
    startAutoRefresh: () => undefined,
    stopAutoRefresh: () => undefined,
  },
  from,
  rpc,
  functions: { invoke },
  // live reactions on the broadcast screen: a few per second
  channel: () => {
    const ch: Channel = {
      on: (...args: unknown[]) => {
        const cb = args[args.length - 1] as () => void;
        ch.timer = setInterval(() => Math.random() < 0.7 && cb(), 450);
        return ch;
      },
      subscribe: () => ch,
    };
    return ch;
  },
  removeChannel: (ch: Channel) => {
    if (ch.timer) clearInterval(ch.timer);
  },
};

import { useEffect, useState } from 'react';

import { endWatching, errorCode, startWatching, watchTick } from '@/lib/api';

export type WatchStatus = 'idle' | 'connecting' | 'watching' | 'no_credits' | 'ended' | 'error';

export type WatchState = {
  status: WatchStatus;
  token?: string;
  sessionId?: string;
  delaySeconds: number;
  balance?: number;
  nextChargeIn: number;
};

const INITIAL: WatchState = { status: 'idle', delaySeconds: 30, nextChargeIn: 60 };

function statusFor(err: unknown): WatchStatus {
  const message = err instanceof Error ? err.message : String(err);
  const code = errorCode(err);
  if (code === 'insufficient_credits') return 'no_credits';
  if (code === 'stream_not_live' || message.includes('session_not_active')) return 'ended';
  return 'error';
}

/**
 * Opens a paid viewing session while `active` is true:
 * start → charge the first minute → charge again every 60 s → end on blur.
 * The server enforces at most one charge per minute, so a fast client can't overcharge.
 */
export function useWatchSession(streamId: string, active: boolean): WatchState {
  const [state, setState] = useState<WatchState>(INITIAL);

  useEffect(() => {
    if (!active) {
      setState(INITIAL);
      return;
    }
    let cancelled = false;
    let sessionId: string | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let secondsLeft = 60;

    setState({ ...INITIAL, status: 'connecting' });

    (async () => {
      try {
        const start = await startWatching(streamId);
        sessionId = start.sessionId;
        if (cancelled) return;
        const first = await watchTick(start.sessionId);
        if (cancelled) return;
        setState({
          status: 'watching',
          token: start.token,
          sessionId: start.sessionId,
          delaySeconds: start.delaySeconds,
          balance: first.balance,
          nextChargeIn: 60,
        });

        timer = setInterval(async () => {
          secondsLeft -= 1;
          if (secondsLeft <= 0) {
            secondsLeft = 60;
            try {
              const tick = await watchTick(start.sessionId);
              if (!cancelled) setState((s) => ({ ...s, balance: tick.balance }));
            } catch (e) {
              if (!cancelled) setState((s) => ({ ...s, status: statusFor(e) }));
              if (timer) clearInterval(timer);
            }
          }
          if (!cancelled) setState((s) => ({ ...s, nextChargeIn: secondsLeft }));
        }, 1000);
      } catch (e) {
        if (!cancelled) setState({ ...INITIAL, status: statusFor(e) });
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (sessionId) endWatching(sessionId).catch(() => undefined);
    };
  }, [streamId, active]);

  return state;
}

import { useEffect, useState } from 'react';

import { endWatching, errorCode, startWatching, watchTick, type WatchTick } from '@/lib/api';

export type WatchStatus = 'idle' | 'connecting' | 'watching' | 'no_credits' | 'ended' | 'error';

export type WatchState = {
  status: WatchStatus;
  token?: string;
  sessionId?: string;
  delaySeconds: number;
  balance?: number;
  /** seconds until the next credit is charged, and how long that wait was in total */
  nextChargeIn: number;
  period: number;
  /** still inside the free first seconds of this stream */
  isPreview: boolean;
};

const INITIAL: WatchState = { status: 'idle', delaySeconds: 30, nextChargeIn: 60, period: 60, isPreview: false };

function statusFor(err: unknown): WatchStatus {
  const message = err instanceof Error ? err.message : String(err);
  const code = errorCode(err);
  if (code === 'insufficient_credits') return 'no_credits';
  if (code === 'stream_not_live' || message.includes('session_not_active')) return 'ended';
  return 'error';
}

/**
 * Opens a paid viewing session while `active` is true:
 * start → free first seconds → charge a minute → charge again every 60 s → end on blur.
 * The server decides what is free and when the next charge is due; this only waits and asks.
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

    /** Takes over the server's answer; false when the viewer has run out of credits. */
    function apply(tick: WatchTick): boolean {
      if (tick.next_charge_in <= 0) {
        setState((s) => ({ ...s, status: 'no_credits', balance: tick.balance }));
        return false;
      }
      secondsLeft = tick.next_charge_in;
      setState((s) => ({
        ...s,
        balance: tick.balance,
        nextChargeIn: tick.next_charge_in,
        period: tick.next_charge_in,
        isPreview: tick.is_preview,
      }));
      return true;
    }

    setState({ ...INITIAL, status: 'connecting' });

    (async () => {
      try {
        const start = await startWatching(streamId);
        sessionId = start.sessionId;
        if (cancelled) return;
        const first = await watchTick(start.sessionId);
        if (cancelled) return;
        if (!apply(first)) return;
        setState((s) => ({
          ...s,
          status: 'watching',
          token: start.token,
          sessionId: start.sessionId,
          delaySeconds: start.delaySeconds,
        }));

        timer = setInterval(async () => {
          secondsLeft -= 1;
          if (secondsLeft <= 0) {
            secondsLeft = 60;
            try {
              const tick = await watchTick(start.sessionId);
              if (!cancelled && !apply(tick) && timer) clearInterval(timer);
              return;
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

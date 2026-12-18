// The privacy decision for one frame. Pure and unit-tested: change with care.
//
// Fail-closed: when a check is missing, late or unsure, the frame is NOT shown.
// Viewers then see the "back soon" card instead of something private.

export type LocalSignals = {
  /** heuristic: an on-screen keyboard is visible (someone is typing) */
  keyboardLikely: boolean;
  /** frame is (almost) entirely black, e.g. DRM-protected video */
  blank: boolean;
};

/** A rectangle to blur, in fractions of the frame (0..1). */
export type Box = { x: number; y: number; w: number; h: number };

/** What the vision service reports for a sampled frame (see vision.ts for the contract). */
export type RemoteSignals = {
  /** best guess of the app on screen, using the same ids as the app's allowlist ('chat' for messaging apps) */
  app: string;
  /** emails, phone numbers, addresses, passwords, one-time codes, card or bank numbers */
  privateText: boolean;
  nudity: boolean;
  /** a person who may be under 18 is visible */
  minor: boolean;
  keyboard: boolean;
  /**
   * Other people in a chat: their names, profile photos, numbers, photos and the
   * messages they sent. Always blurred. Required for chat frames; a chat frame
   * without it is blocked.
   */
  redact?: Box[];
};

/** Vision app ids that map to a different allowlist id. */
const ALLOWLIST_ID: Record<string, string> = { chat: 'messages' };

export type TimedRemote = { ts: number; signals: RemoteSignals | null };

export type Decision = { allow: boolean; reason: string; severe: boolean; redact?: Box[] };

export function decide(input: {
  local: LocalSignals;
  remote: RemoteSignals | null;
  allowedApps: readonly string[];
  requireRemote: boolean;
}): Decision {
  const { local, remote, allowedApps, requireRemote } = input;

  if (!remote) {
    if (local.keyboardLikely) return { allow: false, reason: 'keyboard', severe: false };
    return requireRemote
      ? { allow: false, reason: 'unchecked', severe: false }
      : { allow: true, reason: 'local_only', severe: false };
  }
  if (remote.minor) return { allow: false, reason: 'minor', severe: true };
  if (remote.nudity) return { allow: false, reason: 'nudity', severe: true };
  if (remote.privateText) return { allow: false, reason: 'private_text', severe: false };

  const appId = ALLOWLIST_ID[remote.app] ?? remote.app;
  if (!allowedApps.includes(appId)) return { allow: false, reason: `app:${remote.app}`, severe: false };

  // Messages, opted in by the streamer: typing is the point, so the keyboard may
  // show; everyone else in the chat stays blurred, and without boxes nothing shows.
  if (appId === 'messages') {
    if (!Array.isArray(remote.redact)) return { allow: false, reason: 'chat_unredacted', severe: false };
    return { allow: true, reason: 'messages', severe: false, redact: remote.redact };
  }

  if (local.keyboardLikely || remote.keyboard) return { allow: false, reason: 'keyboard', severe: false };
  if (local.blank) return { allow: true, reason: 'blank', severe: false };
  return { allow: true, reason: 'ok', severe: false };
}

/**
 * The vision verdict that covers a frame: the closest sample within `windowMs`.
 * A failed check (signals === null) covers its window too, and blocks it.
 */
export function coveringRemote(list: readonly TimedRemote[], ts: number, windowMs: number): RemoteSignals | null {
  let best: TimedRemote | undefined;
  for (const item of list) {
    const distance = Math.abs(item.ts - ts);
    if (distance <= windowMs && (!best || distance < Math.abs(best.ts - ts))) best = item;
  }
  return best?.signals ?? null;
}

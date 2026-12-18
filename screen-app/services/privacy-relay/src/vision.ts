// Client for the vision service that classifies sampled frames.
//
// Contract (implement it with any vision model you choose; keep it in the EU
// for GDPR): POST <VISION_API_URL> with a JPEG body (Content-Type image/jpeg)
// and answer within 4 s with JSON:
//   { "app": "browser|games|shopping|social|maps|reading|chat|email|banking|photos|camera|video|music|other",
//     "privateText": boolean, "nudity": boolean, "minor": boolean, "keyboard": boolean,
//     "redact": [{ "x": 0.1, "y": 0.2, "w": 0.5, "h": 0.06 }, …] }
// "redact" is required when app is "chat": boxes (fractions of the frame) over
// everything about other people: names, profile photos, phone numbers, photos
// and every message they sent. The streamer's own messages are not boxed.
// Frames must not be stored by the service.
import type { Box, RemoteSignals } from './policy.js';

export class VisionClient {
  constructor(
    private readonly url: string,
    private readonly apiKey?: string,
    private readonly timeoutMs = 4000,
  ) {}

  async classify(jpeg: Buffer): Promise<RemoteSignals> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/jpeg',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: new Uint8Array(jpeg),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) throw new Error(`vision ${res.status}`);
    return parseSignals(await res.json());
  }
}

export function parseSignals(value: unknown): RemoteSignals {
  if (!value || typeof value !== 'object') throw new Error('vision: bad response');
  const v = value as Record<string, unknown>;
  const flag = (k: string) => {
    if (typeof v[k] !== 'boolean') throw new Error(`vision: ${k} missing`);
    return v[k] as boolean;
  };
  if (typeof v.app !== 'string') throw new Error('vision: app missing');
  return {
    app: v.app,
    privateText: flag('privateText'),
    nudity: flag('nudity'),
    minor: flag('minor'),
    keyboard: flag('keyboard'),
    redact: parseBoxes(v.redact),
  };
}

const unit = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;

/** undefined when absent; throws on a malformed list so the frame is blocked rather than shown unblurred. */
function parseBoxes(value: unknown): Box[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new Error('vision: redact must be a list');
  return value.map((b) => {
    const o = b as Record<string, unknown>;
    if (!o || !unit(o.x) || !unit(o.y) || !unit(o.w) || !unit(o.h)) throw new Error('vision: bad redact box');
    return { x: o.x, y: o.y, w: o.w, h: o.h };
  });
}

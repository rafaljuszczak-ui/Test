// Privacy relay: a small HTTP service. Supabase's stream-start function
// POSTs each new stream here; the relay then sits between the streamer and the
// viewers for the whole stream. Run one instance per ~30 concurrent streams (A)
// and scale horizontally; see README for sizing.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

import { AccessToken, TrackSource } from 'livekit-server-sdk';

import { config } from './config.js';
import { StreamRelay } from './pipeline.js';
import { VisionClient } from './vision.js';

const relays = new Map<string, StreamRelay>();
const vision = config.visionUrl ? new VisionClient(config.visionUrl, config.visionKey) : undefined;

if (!vision && config.requireVision) {
  console.warn('No VISION_API_URL: every frame will be blocked (fail-closed). Set REQUIRE_VISION=false only for local testing.');
}

async function token(room: string, publish: boolean): Promise<string> {
  const at = new AccessToken(config.livekitApiKey, config.livekitApiSecret, {
    identity: publish ? 'relay-out' : 'relay-in',
    ttl: '8h',
  });
  at.addGrant({
    room,
    roomJoin: true,
    hidden: true,
    canSubscribe: !publish,
    canPublish: publish,
    canPublishData: false,
    ...(publish ? { canPublishSources: [TrackSource.SCREEN_SHARE] } : {}),
  });
  return at.toJwt();
}

/** Severe findings (nudity, a minor) end the stream at once. */
async function removeStream(streamId: string, reason: string) {
  console.warn(`[${streamId}] removing stream: ${reason}`);
  await relays.get(streamId)?.stop(`removed:${reason}`);
  if (!config.supabaseUrl || !config.supabaseServiceKey) return;
  await fetch(`${config.supabaseUrl}/rest/v1/streams?id=eq.${streamId}`, {
    method: 'PATCH',
    headers: {
      apikey: config.supabaseServiceKey,
      Authorization: `Bearer ${config.supabaseServiceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status: 'removed', ended_at: new Date().toISOString(), removed_reason: `relay:${reason}` }),
  }).catch((e) => console.error('could not mark stream removed', e));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, streams: relays.size });

    if (req.headers.authorization !== `Bearer ${config.relaySecret}`) return send(res, 401, { error: 'unauthorized' });

    if (req.method === 'POST' && req.url === '/streams') {
      const body = (await readJson(req)) as {
        streamId?: string;
        rawRoom?: string;
        relayRoom?: string;
        delaySeconds?: number;
        allowedApps?: string[];
      };
      if (!body.streamId || !body.rawRoom || !body.relayRoom) return send(res, 400, { error: 'missing fields' });
      if (relays.has(body.streamId)) return send(res, 200, { status: 'already_running' });

      const relay = new StreamRelay({
        streamId: body.streamId,
        rawRoom: body.rawRoom,
        relayRoom: body.relayRoom,
        delaySeconds: Math.min(60, Math.max(15, body.delaySeconds ?? 30)),
        allowedApps: body.allowedApps ?? [],
        livekitUrl: config.livekitUrl,
        subscriberToken: await token(body.rawRoom, false),
        publisherToken: await token(body.relayRoom, true),
        vision,
        requireVision: config.requireVision,
        fps: config.fps,
        visionIntervalMs: config.visionIntervalMs,
        width: config.width,
        height: config.height,
        onSevere: (id, reason) => void removeStream(id, reason),
        onStopped: (id, reason) => {
          relays.delete(id);
          console.log(`[${id}] relay stopped: ${reason}`);
        },
      });
      relays.set(body.streamId, relay);
      relay.start().catch((e) => {
        console.error(`[${body.streamId}] start failed`, e);
        relays.delete(body.streamId!);
      });
      return send(res, 202, { status: 'started' });
    }

    return send(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'internal' });
  }
});

server.listen(config.port, () => console.log(`privacy relay listening on :${config.port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await Promise.allSettled([...relays.values()].map((r) => r.stop('shutdown')));
    process.exit(0);
  });
}

// Opens a stream for a verified streamer and returns a publish-only token for the raw room.
// Then tells the privacy relay to start filtering it.
import { userClient } from '../_shared/clients.ts';
import { fail, handle, json } from '../_shared/http.ts';
import { rawRoom, relayRoom, streamerToken } from '../_shared/livekit.ts';

type Body = {
  title?: string;
  cityId?: string;
  locationMode?: 'city' | 'country';
  delaySeconds?: 15 | 30 | 60;
  allowedApps?: string[];
};

Deno.serve(
  handle(async (req) => {
    const body = (await req.json()) as Body;
    if (!body.title || !body.cityId) return fail('title and cityId required');

    const { client } = await userClient(req);
    const { data: streamId, error } = await client.rpc('start_stream', {
      p_title: body.title.slice(0, 80),
      p_city: body.cityId,
      p_location_mode: body.locationMode ?? 'city',
      p_delay: body.delaySeconds ?? 30,
      p_allowed_apps: body.allowedApps ?? ['browser'],
    });
    if (error) throw new Error(error.message);

    await notifyRelay(streamId as string, body.delaySeconds ?? 30, body.allowedApps ?? []);

    return json({ streamId, token: await streamerToken(streamId as string), room: rawRoom(streamId as string) });
  }),
);

async function notifyRelay(streamId: string, delaySeconds: number, allowedApps: string[]) {
  const url = Deno.env.get('RELAY_URL');
  const secret = Deno.env.get('RELAY_SECRET');
  if (!url || !secret) {
    console.warn('RELAY_URL not set: viewers will see nothing until the relay runs');
    return;
  }
  const res = await fetch(`${url}/streams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
    body: JSON.stringify({ streamId, rawRoom: rawRoom(streamId), relayRoom: relayRoom(streamId), delaySeconds, allowedApps }),
  });
  if (!res.ok) console.error('relay refused stream', res.status, await res.text());
}

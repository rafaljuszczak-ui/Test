// LiveKit → Supabase: if the streamer drops out of the raw room (app killed,
// phone offline), the stream ends and viewers stop paying.
import { WebhookReceiver } from 'npm:livekit-server-sdk@2';

import { adminClient } from '../_shared/clients.ts';
import { env, fail, json } from '../_shared/http.ts';

Deno.serve(async (req) => {
  const receiver = new WebhookReceiver(env('LIVEKIT_API_KEY'), env('LIVEKIT_API_SECRET'));
  const body = await req.text();
  let event;
  try {
    event = await receiver.receive(body, req.headers.get('Authorization') ?? undefined);
  } catch {
    return fail('bad signature', 401);
  }

  const room = event.room?.name ?? '';
  const isStreamerLeaving =
    (event.event === 'participant_left' && event.participant?.identity?.startsWith('s-')) || event.event === 'room_finished';

  if (room.startsWith('raw-') && isStreamerLeaving) {
    const streamId = room.slice('raw-'.length);
    const db = adminClient();
    await db
      .from('streams')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', streamId)
      .in('status', ['live', 'paused']);
    await db.from('view_sessions').update({ ended_at: new Date().toISOString() }).eq('stream_id', streamId).is('ended_at', null);
  }
  return json({ ok: true });
});

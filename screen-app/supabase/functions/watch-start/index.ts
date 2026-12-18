// Starts a paid viewing session and returns a subscribe-only token for the relay room.
import { adminClient, userClient } from '../_shared/clients.ts';
import { fail, handle, json } from '../_shared/http.ts';
import { relayRoom, viewerToken } from '../_shared/livekit.ts';

Deno.serve(
  handle(async (req) => {
    const { streamId } = (await req.json()) as { streamId?: string };
    if (!streamId) return fail('streamId required');

    const { client } = await userClient(req);
    // all eligibility checks (18+, credits, blocks, live) happen in SQL
    const { data: sessionId, error } = await client.rpc('start_view', { p_stream: streamId });
    if (error) throw new Error(error.message);

    const { data: stream, error: streamError } = await adminClient()
      .from('streams')
      .select('delay_seconds')
      .eq('id', streamId)
      .single();
    if (streamError) throw new Error(streamError.message);

    return json({
      sessionId,
      token: await viewerToken(streamId, sessionId as string),
      room: relayRoom(streamId),
      delaySeconds: stream.delay_seconds,
    });
  }),
);

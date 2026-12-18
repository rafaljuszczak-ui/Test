// In-app account deletion (required by the App Store). Ends open streams and
// sessions, then deletes the auth user; profile rows cascade.
// Before launch, check with your accountant which payout records must be
// kept, and export them before this runs.
import { adminClient, userClient } from '../_shared/clients.ts';
import { handle, json } from '../_shared/http.ts';

Deno.serve(
  handle(async (req) => {
    const { user } = await userClient(req);
    const db = adminClient();
    const now = new Date().toISOString();

    await db.from('streams').update({ status: 'ended', ended_at: now }).eq('streamer_id', user.id).in('status', ['live', 'paused']);
    await db.from('view_sessions').update({ ended_at: now }).eq('viewer_id', user.id).is('ended_at', null);

    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw new Error(error.message);
    return json({ deleted: true });
  }),
);

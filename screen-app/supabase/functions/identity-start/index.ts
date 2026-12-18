// Starts a Stripe Identity check (document + live selfie) for a would-be streamer.
// Only the 18+ result is kept; the ID itself stays with Stripe.
import { adminClient, userClient } from '../_shared/clients.ts';
import { env, handle, json } from '../_shared/http.ts';
import { stripeClient } from '../_shared/stripe.ts';

Deno.serve(
  handle(async (req) => {
    const { user } = await userClient(req);
    const stripe = stripeClient();

    const session = await stripe.identity.verificationSessions.create({
      type: 'document',
      options: { document: { require_matching_selfie: true, require_live_capture: true } },
      metadata: { user_id: user.id },
      return_url: env('IDENTITY_RETURN_URL'),
    });

    await adminClient().from('profiles').update({ identity_status: 'pending' }).eq('id', user.id);
    return json({ url: session.url });
  }),
);

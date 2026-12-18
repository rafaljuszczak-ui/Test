// Stripe events: identity results and Connect payout readiness.
import { adminClient } from '../_shared/clients.ts';
import { env, fail, json } from '../_shared/http.ts';
import { ageFromDob, cryptoProvider, stripeClient } from '../_shared/stripe.ts';

Deno.serve(async (req) => {
  const signature = req.headers.get('stripe-signature');
  if (!signature) return fail('missing signature', 401);

  const stripe = stripeClient();
  const body = await req.text();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, env('STRIPE_WEBHOOK_SECRET'), undefined, cryptoProvider);
  } catch (e) {
    return fail(`bad signature: ${e instanceof Error ? e.message : e}`, 401);
  }

  const db = adminClient();

  switch (event.type) {
    case 'identity.verification_session.verified': {
      const session = await stripe.identity.verificationSessions.retrieve(event.data.object.id, {
        expand: ['verified_outputs.dob'],
      });
      const userId = session.metadata?.user_id;
      if (!userId) break;
      const age = ageFromDob(session.verified_outputs?.dob ?? null);
      const status = age !== null && age >= 18 ? 'verified' : 'failed';
      await db.from('profiles').update({ identity_status: status }).eq('id', userId);
      if (status === 'verified') await db.rpc('unlock_ready_cities');
      // keep nothing but the result: redact the session's personal data at Stripe
      await stripe.identity.verificationSessions.redact(session.id).catch((e) => console.warn('redact failed', e));
      break;
    }
    case 'identity.verification_session.requires_input':
    case 'identity.verification_session.canceled': {
      const userId = event.data.object.metadata?.user_id;
      if (userId) await db.from('profiles').update({ identity_status: 'failed' }).eq('id', userId);
      break;
    }
    case 'account.updated': {
      const account = event.data.object;
      await db.from('profiles').update({ payouts_enabled: Boolean(account.payouts_enabled) }).eq('stripe_account_id', account.id);
      break;
    }
    default:
      break;
  }

  return json({ received: true });
});

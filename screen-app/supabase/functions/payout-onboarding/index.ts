// Creates (once) a Stripe Connect Express account for the streamer and returns the onboarding link.
import { adminClient, userClient } from '../_shared/clients.ts';
import { env, handle, json } from '../_shared/http.ts';
import { stripeClient } from '../_shared/stripe.ts';

Deno.serve(
  handle(async (req) => {
    const { user } = await userClient(req);
    const db = adminClient();
    const stripe = stripeClient();

    const { data: profile, error } = await db
      .from('profiles')
      .select('stripe_account_id, identity_status, cities(country_code)')
      .eq('id', user.id)
      .single();
    if (error) throw new Error(error.message);
    if (profile.identity_status !== 'verified') throw new Error('identity_not_verified');

    let accountId = profile.stripe_account_id as string | null;
    if (!accountId) {
      const city = profile.cities as unknown as { country_code: string } | null;
      const account = await stripe.accounts.create({
        type: 'express',
        country: city?.country_code ?? 'PL',
        email: user.email,
        capabilities: { transfers: { requested: true } },
        metadata: { user_id: user.id },
      });
      accountId = account.id;
      await db.from('profiles').update({ stripe_account_id: accountId }).eq('id', user.id);
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      type: 'account_onboarding',
      refresh_url: env('CONNECT_REFRESH_URL'),
      return_url: env('CONNECT_RETURN_URL'),
    });
    return json({ url: link.url });
  }),
);

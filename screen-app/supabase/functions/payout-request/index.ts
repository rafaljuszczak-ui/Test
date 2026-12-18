// Pays out a streamer's full earnings balance to their Stripe Connect account.
import { adminClient, userClient } from '../_shared/clients.ts';
import { handle, json } from '../_shared/http.ts';
import { stripeClient } from '../_shared/stripe.ts';

Deno.serve(
  handle(async (req) => {
    const { user } = await userClient(req);
    const db = adminClient();

    const [{ data: profile }, { data: config }, { data: rows }] = await Promise.all([
      db.from('profiles').select('stripe_account_id, payouts_enabled, is_banned').eq('id', user.id).single(),
      db.from('app_config').select('key, value').in('key', ['min_payout_minor', 'payout_currency']),
      db.from('earnings_ledger').select('amount_minor').eq('user_id', user.id),
    ]);
    if (!profile?.stripe_account_id || !profile.payouts_enabled) return json({ status: 'payouts_not_enabled' });
    if (profile.is_banned) return json({ status: 'banned' });

    const settings = Object.fromEntries((config ?? []).map((r) => [r.key, r.value]));
    const minimum = Number(settings.min_payout_minor ?? 2000);
    const currency = String(settings.payout_currency ?? 'CHF').toLowerCase();
    const balance = (rows ?? []).reduce((sum, r) => sum + Number(r.amount_minor), 0);
    if (balance < minimum) return json({ status: 'below_minimum', amount_minor: balance });

    // record first (idempotency key = ledger row), then transfer
    const ref = `payout:${user.id}:${Date.now()}`;
    const { error } = await db
      .from('earnings_ledger')
      .insert({ user_id: user.id, amount_minor: -balance, currency: currency.toUpperCase(), reason: 'payout', ref });
    if (error) throw new Error(error.message);

    try {
      const transfer = await stripeClient().transfers.create(
        { amount: balance, currency, destination: profile.stripe_account_id, metadata: { user_id: user.id, ref } },
        { idempotencyKey: ref },
      );
      return json({ status: 'sent', amount_minor: balance, transfer: transfer.id });
    } catch (e) {
      // give the money back to the balance if Stripe refused
      await db.from('earnings_ledger').delete().eq('reason', 'payout').eq('ref', ref);
      throw e;
    }
  }),
);

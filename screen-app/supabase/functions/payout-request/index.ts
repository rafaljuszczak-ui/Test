// Pays out a streamer's full earnings balance to their Stripe Connect account.
import { adminClient, userClient } from '../_shared/clients.ts';
import { handle, json } from '../_shared/http.ts';
import { stripeClient } from '../_shared/stripe.ts';

Deno.serve(
  handle(async (req) => {
    const { user } = await userClient(req);
    const db = adminClient();

    // checks the balance and takes it in one locked step, so two taps can't pay twice
    const { data, error } = await db.rpc('begin_payout', { p_user: user.id }).single();
    if (error) throw new Error(error.message);
    const payout = data as { status: string; amount_minor: number; currency: string; ref: string; account: string };
    if (payout.status !== 'ready') return json({ status: payout.status, amount_minor: payout.amount_minor });
    const { ref, amount_minor: balance } = payout;

    try {
      const transfer = await stripeClient().transfers.create(
        { amount: balance, currency: payout.currency.toLowerCase(), destination: payout.account, metadata: { user_id: user.id, ref } },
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

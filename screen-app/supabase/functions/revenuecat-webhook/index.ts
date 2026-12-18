// RevenueCat → credits. Consumable purchases arrive as NON_RENEWING_PURCHASE.
// app_user_id is the Supabase user id (the app calls Purchases.logIn(user.id)).
import { adminClient } from '../_shared/clients.ts';
import { env, fail, json } from '../_shared/http.ts';

// Store product ids are `<slug>_credits_<n>` (see apps/mobile/brand.json).
// Only these pack sizes are sold; keep in sync with apps/mobile/src/brand.ts.
const PACK_SIZES = [50, 120, 350];

function creditsFor(productId: string): number {
  const n = Number(/_credits_(\d+)$/.exec(productId)?.[1]);
  return PACK_SIZES.includes(n) ? n : 0;
}

type RcEvent = {
  type: string;
  app_user_id: string;
  product_id: string;
  transaction_id: string;
};

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${env('REVENUECAT_WEBHOOK_SECRET')}`) {
    return fail('unauthorized', 401);
  }
  const { event } = (await req.json()) as { event: RcEvent };
  const credits = creditsFor(event.product_id);
  if (!credits) return json({ ignored: event.product_id });

  const db = adminClient();
  if (event.type === 'NON_RENEWING_PURCHASE' || event.type === 'INITIAL_PURCHASE') {
    const { error } = await db
      .from('credit_ledger')
      .upsert(
        { user_id: event.app_user_id, delta: credits, reason: 'purchase', ref: event.transaction_id },
        { onConflict: 'reason,ref', ignoreDuplicates: true },
      );
    if (error) return fail(error.message, 500);
  } else if (event.type === 'CANCELLATION') {
    // store refund: take the credits back (balance may go negative; watching then stops)
    const { error } = await db
      .from('credit_ledger')
      .upsert(
        { user_id: event.app_user_id, delta: -credits, reason: 'refund', ref: event.transaction_id },
        { onConflict: 'reason,ref', ignoreDuplicates: true },
      );
    if (error) return fail(error.message, 500);
  }
  return json({ ok: true });
});

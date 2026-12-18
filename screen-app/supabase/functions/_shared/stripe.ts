import Stripe from 'npm:stripe@17';

import { env } from './http.ts';

export function stripeClient(): Stripe {
  return new Stripe(env('STRIPE_SECRET_KEY'), { httpClient: Stripe.createFetchHttpClient() });
}

export const cryptoProvider = Stripe.createSubtleCryptoProvider();

export function ageFromDob(dob: { day: number | null; month: number | null; year: number | null } | null | undefined, now = new Date()): number | null {
  if (!dob?.day || !dob.month || !dob.year) return null;
  let age = now.getUTCFullYear() - dob.year;
  const beforeBirthday =
    now.getUTCMonth() + 1 < dob.month || (now.getUTCMonth() + 1 === dob.month && now.getUTCDate() < dob.day);
  if (beforeBirthday) age -= 1;
  return age;
}

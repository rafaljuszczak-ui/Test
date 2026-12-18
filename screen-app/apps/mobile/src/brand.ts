// The app's name lives in one place: apps/mobile/brand.json.
// Change it there, then run `npm run brand` from the repo root to update the
// files that can't read JSON (iOS extension, Supabase, docs).
import file from '../brand.json';

const bundleId = `app.${file.slug}.mobile`;

export const brand = {
  /** Shown in text: "Join me on Appname". */
  name: file.name,
  /** The lowercase logo text next to the icon. */
  wordmark: file.wordmark,
  /** URL scheme and the root of every store and bundle id. */
  slug: file.slug,
  bundleId,
  broadcastExtensionId: `${bundleId}.broadcast`,
  appGroup: `group.${bundleId}`,
} as const;

/** Credit packs sold in the stores. Product ids are `<slug>_credits_<n>`. */
export const CREDIT_PACK_SIZES = [50, 120, 350] as const;
export const productId = (credits: number) => `${brand.slug}_credits_${credits}`;

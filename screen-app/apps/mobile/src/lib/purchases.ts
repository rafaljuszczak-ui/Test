// Credits are consumable in-app purchases (Apple and Google require this for
// digital goods). RevenueCat handles both stores; its webhook credits the
// user in Supabase (supabase/functions/revenuecat-webhook).
import { Platform } from 'react-native';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';

import { config } from './config';
import { CREDIT_PACK_SIZES, productId } from '@/brand';

let configured = false;

function apiKey() {
  return Platform.OS === 'ios' ? config.revenuecatIosKey : config.revenuecatAndroidKey;
}

export function purchasesAvailable() {
  return Platform.OS !== 'web' && Boolean(apiKey());
}

export async function identifyPurchaser(userId: string) {
  if (!purchasesAvailable()) return;
  if (!configured) {
    Purchases.configure({ apiKey: apiKey(), appUserID: userId });
    configured = true;
    return;
  }
  await Purchases.logIn(userId);
}

/** Store product id → credits, e.g. appname_credits_50 → 50 (see src/brand.ts). */
export const CREDITS_BY_PRODUCT: Record<string, number> = Object.fromEntries(
  CREDIT_PACK_SIZES.map((n) => [productId(n), n]),
);

export type CreditPack = { pkg: PurchasesPackage; credits: number; price: string };

export async function loadCreditPacks(): Promise<CreditPack[]> {
  if (!purchasesAvailable() || !configured) return [];
  const offerings = await Purchases.getOfferings();
  const packages = offerings.current?.availablePackages ?? [];
  return packages
    .map((pkg) => ({
      pkg,
      credits: CREDITS_BY_PRODUCT[pkg.product.identifier] ?? 0,
      price: pkg.product.priceString,
    }))
    .filter((p) => p.credits > 0)
    .sort((a, b) => a.credits - b.credits);
}

export async function buyPack(pack: CreditPack) {
  await Purchases.purchasePackage(pack.pkg);
}

export async function restorePurchases() {
  if (!purchasesAvailable() || !configured) return;
  await Purchases.restorePurchases();
}

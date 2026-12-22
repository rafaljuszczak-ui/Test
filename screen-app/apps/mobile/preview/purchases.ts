// Stand-in for src/lib/purchases.ts in the browser preview. Prices are placeholders.
import { CREDIT_PACK_SIZES, productId } from '@/brand';
/** Store product id → credits, e.g. appname_credits_50 → 50 (see src/brand.ts). */
export const CREDITS_BY_PRODUCT: Record<string, number> = Object.fromEntries(
  CREDIT_PACK_SIZES.map((n) => [productId(n), n]),
);

export type CreditPack = { pkg: unknown; credits: number; price: string };

export const purchasesAvailable = () => true;
export const identifyPurchaser = async () => undefined;
export const loadCreditPacks = async (): Promise<CreditPack[]> => [
  { pkg: { identifier: 'p50' }, credits: 50, price: '9,99 zł' },
  { pkg: { identifier: 'p120' }, credits: 120, price: '21,99 zł' },
  { pkg: { identifier: 'p350' }, credits: 350, price: '59,99 zł' },
];
export const buyPack = async () => new Promise((r) => setTimeout(r, 600));
export const restorePurchases = async () => undefined;

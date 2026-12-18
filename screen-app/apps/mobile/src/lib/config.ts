// Runtime configuration. Set these in apps/mobile/.env (see .env.example).
// EXPO_PUBLIC_* values are bundled into the app, so never put secrets here.
export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  livekitUrl: process.env.EXPO_PUBLIC_LIVEKIT_URL ?? '',
  revenuecatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
  revenuecatAndroidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
  waitlistUrl: 'https://form.jotform.com/263363530881055',
  safetyPageUrl: process.env.EXPO_PUBLIC_SAFETY_URL ?? '',
} as const;

export function assertConfigured() {
  const missing = Object.entries({
    EXPO_PUBLIC_SUPABASE_URL: config.supabaseUrl,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: config.supabaseAnonKey,
    EXPO_PUBLIC_LIVEKIT_URL: config.livekitUrl,
  })
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) {
    console.warn(`[app] Missing env: ${missing.join(', ')} — see apps/mobile/.env.example`);
  }
}

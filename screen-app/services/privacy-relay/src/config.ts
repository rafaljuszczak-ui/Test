function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 8080),
  relaySecret: required('RELAY_SECRET'),
  livekitUrl: required('LIVEKIT_URL'),
  livekitApiKey: required('LIVEKIT_API_KEY'),
  livekitApiSecret: required('LIVEKIT_API_SECRET'),
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  visionUrl: process.env.VISION_API_URL,
  visionKey: process.env.VISION_API_KEY,
  /** Without a vision service every frame is blocked, unless this is explicitly turned off (development only). */
  requireVision: process.env.REQUIRE_VISION !== 'false',
  /** Output frame rate. Screens change slowly; 4 fps keeps memory and cost low. */
  fps: Number(process.env.RELAY_FPS ?? 4),
  /** How often a frame is sent to the vision service. */
  visionIntervalMs: Number(process.env.VISION_INTERVAL_MS ?? 1000),
  width: 540,
  height: 1170,
} as const;

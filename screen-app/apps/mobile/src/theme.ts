// Design tokens: night black, hot pink accent, a sunset-to-violet brand
// gradient for primary actions, coral for LIVE.
export const colors = {
  bg: '#000000',
  surface: '#141416',
  surfaceRaised: '#1C1C1E',
  border: '#2C2C2E',
  text: '#FFFFFF',
  textSecondary: '#AEAEB2',
  textMuted: '#8E8E93',
  accent: '#FF4FA3',
  onAccent: '#14000F',
  sunset: '#FF8A3D',
  violet: '#8B5CFF',
  ice: '#5CE1FF',
  live: '#FF3B5C',
  danger: '#FF453A',
  glass: 'rgba(0,0,0,0.55)',
  scrim: 'rgba(0,0,0,0.6)',
} as const;

/** Brand gradient, left to right: sunset → hot pink → violet. Dark text reads on all three. */
export const brandGradient = ['#FF8A3D', '#FF4FA3', '#8B5CFF'] as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = {
  display: { fontSize: 40, fontWeight: '900' as const, letterSpacing: -1.2, lineHeight: 42 },
  title: { fontSize: 26, fontWeight: '900' as const, letterSpacing: -0.6 },
  heading: { fontSize: 17, fontWeight: '800' as const },
  body: { fontSize: 15, fontWeight: '500' as const },
  small: { fontSize: 13, fontWeight: '500' as const },
  tiny: { fontSize: 11, fontWeight: '700' as const },
} as const;

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { brand } from '@/brand';
import { Float } from '@/components/motion';
import { Button, GlassPill, Icon, LivePill } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space, type } from '@/theme';

export default function Welcome() {
  const { session } = useAuth();
  const { t } = useI18n();
  if (session) return <Redirect href="/" />;

  return (
    <View style={s.root}>
      {/* soft brand glow behind the phones */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(139,92,255,0.38)', 'rgba(255,79,163,0.16)', 'rgba(0,0,0,0)']}
        locations={[0, 0.45, 1]}
        style={s.glow}
      />
      <SafeAreaView style={s.safe}>
        <View style={s.header}>
          <View style={s.logo}>
            <Image source={require('@/assets/images/logo-mark.png')} style={s.logoMark} />
            <Text style={s.logoText}>{brand.wordmark}</Text>
          </View>
          <View style={s.adultBadge}>
            <Text style={s.adultText}>18+</Text>
          </View>
        </View>

        <Hero />

        <Animated.View entering={FadeInDown.duration(520).delay(80)} style={s.bottom}>
          <Text style={s.title}>
            {t('welcome.title')} <Text style={s.titleAccent}>{t('welcome.titleAccent')}</Text>
          </Text>
          <Text style={s.subtitle}>{t('welcome.subtitle')}</Text>
          <Button
            icon="play"
            label={t('welcome.watch')}
            onPress={() => router.push({ pathname: '/sign-in', params: { intent: 'watch' } })}
          />
          <Button
            variant="secondary"
            icon="radio-outline"
            label={t('welcome.share')}
            onPress={() => router.push({ pathname: '/sign-in', params: { intent: 'stream' } })}
          />
          <Text style={s.legal}>{t('welcome.legal')}</Text>
          <Pressable onPress={() => router.push('/about')} hitSlop={10} accessibilityRole="link" style={s.storyLink}>
            <Icon name="train-outline" size={15} color={colors.textSecondary} />
            <Text style={s.storyText}>{t('about.menu')}</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

type Mini = 'shop' | 'chess' | 'map';
/** Three tilted phones, each a drawn sketch of an app (no real people or content). */
const CARDS: { kind: Mini; rotate: string; x: number; y: number; n: number; delay: number; front?: boolean }[] = [
  { kind: 'chess', rotate: '-10deg', x: -92, y: 22, n: 88, delay: 0 },
  { kind: 'map', rotate: '9deg', x: 92, y: 30, n: 57, delay: 700 },
  { kind: 'shop', rotate: '-2deg', x: 0, y: 0, n: 214, delay: 350, front: true },
];
/** Launch markets: Polish phones see Polish cities, everyone else sees Zurich and around. */
const PLACES = { pl: ['Kraków', 'Poznań', 'Warszawa'], en: ['Winterthur', 'Zug', 'Zürich'] } as const;

function Hero() {
  const { locale } = useI18n();
  const places = PLACES[locale];
  return (
    <View style={s.hero} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {CARDS.map((c, i) => (
        <Float key={c.kind} delay={c.delay} distance={c.front ? 10 : 7} style={[s.cardSlot, { zIndex: c.front ? 2 : 1 }]}>
          <View style={[s.phone, c.front && s.phoneFront, { transform: [{ translateX: c.x }, { translateY: c.y }, { rotate: c.rotate }] }]}>
            <MiniScreen kind={c.kind} />
            <View style={s.notch} />
            <View style={s.phoneTop}>
              <LivePill small />
              <GlassPill small icon="eye" label={String(c.n)} />
            </View>
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.78)']} style={s.phoneBottom}>
              <Icon name="location" size={10} color={colors.text} />
              <Text style={s.place}>{places[i]}</Text>
            </LinearGradient>
          </View>
        </Float>
      ))}
    </View>
  );
}

function MiniScreen({ kind }: { kind: Mini }) {
  if (kind === 'chess') {
    return (
      <View style={[s.screen, { backgroundColor: '#302E2B', paddingTop: 34 }]}>
        <View style={s.board}>
          {Array.from({ length: 36 }, (_, i) => (
            <View key={i} style={[s.square, { backgroundColor: (Math.floor(i / 6) + i) % 2 ? '#769656' : '#EEEED2' }]} />
          ))}
        </View>
        <View style={[s.bar, { backgroundColor: '#81B64C', width: '70%', marginTop: 10 }]} />
        <View style={[s.bar, { backgroundColor: 'rgba(255,255,255,0.25)', width: '50%' }]} />
      </View>
    );
  }
  if (kind === 'map') {
    return (
      <View style={[s.screen, { backgroundColor: '#E8F0E3' }]}>
        <View style={[s.road, { top: 70, transform: [{ rotate: '-18deg' }] }]} />
        <View style={[s.road, { top: 140, transform: [{ rotate: '24deg' }] }]} />
        <View style={[s.road, { top: 40, left: 60, width: 10, height: 220 }]} />
        <View style={[s.lake]} />
        <View style={s.pin}>
          <Icon name="location" size={26} color="#EA4335" />
        </View>
        <View style={s.mapSheet}>
          <View style={[s.bar, { backgroundColor: '#1A73E8', width: '55%' }]} />
          <View style={[s.bar, { backgroundColor: '#C9CED6', width: '80%' }]} />
        </View>
      </View>
    );
  }
  return (
    <View style={[s.screen, { backgroundColor: '#FFFFFF', paddingTop: 30 }]}>
      <View style={[s.bar, { backgroundColor: '#FF6A00', height: 22, borderRadius: 7, width: '100%' }]} />
      <View style={s.grid}>
        {['#FFE3CF', '#DDE7FF', '#FFD6E8', '#E3F6DA'].map((bg) => (
          <View key={bg} style={[s.tile, { backgroundColor: bg }]}>
            <View style={[s.bar, { backgroundColor: 'rgba(0,0,0,0.14)', width: '70%', height: 5 }]} />
          </View>
        ))}
      </View>
      <View style={[s.bar, { backgroundColor: '#E5E5EA', width: '85%' }]} />
      <View style={[s.bar, { backgroundColor: '#E5E5EA', width: '60%' }]} />
    </View>
  );
}

const PHONE_W = 136;
const PHONE_H = 268;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 520 },
  safe: { flex: 1, paddingHorizontal: space.xl, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg },
  logo: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logoMark: { width: 34, height: 34, borderRadius: 9 },
  logoText: { color: colors.text, fontSize: 25, fontWeight: '900', letterSpacing: -1 },
  adultBadge: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', borderRadius: radius.pill, paddingHorizontal: 10, height: 26, justifyContent: 'center' },
  adultText: { color: colors.text, fontSize: 12, fontWeight: '800' },

  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 290 },
  cardSlot: { position: 'absolute' },
  phone: {
    width: PHONE_W,
    height: PHONE_H,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: '#2C2C2E',
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  phoneFront: {
    borderColor: '#3A3A3C',
    shadowColor: colors.accent,
    shadowOpacity: 0.55,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 10 },
    elevation: 16,
  },
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: 10, gap: 7 },
  notch: { position: 'absolute', top: 6, alignSelf: 'center', width: 38, height: 10, borderRadius: 5, backgroundColor: '#000' },
  phoneTop: { position: 'absolute', top: 22, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  phoneBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingTop: 30, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 3 },
  place: { color: colors.text, fontSize: 11, fontWeight: '800' },
  bar: { height: 7, borderRadius: 4 },
  board: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', aspectRatio: 1, borderRadius: 4, overflow: 'hidden' },
  square: { width: `${100 / 6}%`, height: `${100 / 6}%` },
  road: { position: 'absolute', left: -20, width: 200, height: 9, backgroundColor: '#FFFFFF', borderRadius: 4 },
  lake: { position: 'absolute', right: -16, top: 96, width: 70, height: 52, borderRadius: 26, backgroundColor: '#AADAFF' },
  pin: { position: 'absolute', top: 92, left: 48 },
  mapSheet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 86, backgroundColor: '#FFFFFF', borderTopLeftRadius: 14, borderTopRightRadius: 14, padding: 10, gap: 7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tile: { width: '47%', height: 64, borderRadius: 8, justifyContent: 'flex-end', padding: 6 },

  bottom: { gap: space.md, paddingBottom: space.lg },
  title: { ...type.display, color: colors.text },
  titleAccent: { color: colors.accent },
  subtitle: { ...type.body, color: colors.textSecondary, lineHeight: 22, marginBottom: space.sm },
  legal: { ...type.small, color: colors.textMuted, textAlign: 'center', marginTop: space.xs },
  storyLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', minHeight: 40 },
  storyText: { ...type.small, color: colors.textSecondary, fontWeight: '700', textDecorationLine: 'underline' },
});

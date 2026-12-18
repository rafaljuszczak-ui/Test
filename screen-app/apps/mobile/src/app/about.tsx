import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space, type } from '@/theme';

/** "Our story": why the app exists. Reachable from the welcome screen and from Me. */
export default function About() {
  const { t } = useI18n();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/welcome'));

  return (
    <SafeAreaView style={s.root}>
      <View style={s.bar}>
        <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.back')} style={s.backBtn}>
          <Icon name="chevron-back" size={28} color={colors.text} />
        </Pressable>
        <Text style={s.barTitle}>{t('about.menu')}</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView contentContainerStyle={s.content}>
        <TrainScene />
        <Text style={s.title}>{t('about.title')}</Text>
        <Text style={s.p}>{t('about.p1')}</Text>
        <Text style={s.quote}>{t('about.quote')}</Text>
        <Text style={s.p}>{t('about.p2')}</Text>
        <Text style={s.p}>{t('about.p3')}</Text>
        <View style={s.team}>
          <Icon name="sparkles" size={18} color={colors.accent} />
          <Text style={s.teamText}>{t('about.team')}</Text>
        </View>
        <Text style={s.sign}>— {t('about.sign')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/** A train window at dusk, two phones, and the glance between them. Decorative only. */
function TrainScene() {
  return (
    <View style={s.scene} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.window}>
        <View style={[s.sky, { backgroundColor: '#3B2A7A', top: 0 }]} />
        <View style={[s.sky, { backgroundColor: '#8E3A8C', top: '34%' }]} />
        <View style={[s.sky, { backgroundColor: '#E2567E', top: '60%' }]} />
        <View style={s.sun} />
        <View style={s.hills} />
        {[18, 34, 52, 70].map((top, i) => (
          <View key={top} style={[s.streak, { top: `${top}%`, left: `${10 + i * 19}%`, width: 50 + (i % 2) * 40 }]} />
        ))}
      </View>
      <View style={s.seats}>
        <View style={[s.phone, s.mine, { transform: [{ rotate: '-8deg' }] }]} />
        <View style={s.glance}>
          <Icon name="eye" size={18} color={colors.onAccent} />
        </View>
        <View style={[s.phone, s.theirs, { transform: [{ rotate: '6deg' }] }]}>
          <View style={[s.line, { width: '80%', backgroundColor: colors.accent }]} />
          <View style={[s.line, { width: '60%' }]} />
          <View style={[s.block]} />
          <View style={[s.line, { width: '70%' }]} />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, height: 48 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barTitle: { ...type.heading, color: colors.text },
  content: { padding: space.lg, paddingBottom: space.xxl * 2, gap: space.lg },
  scene: { height: 220, borderRadius: radius.lg, backgroundColor: '#14121C', overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  window: { position: 'absolute', left: 18, right: 18, top: 16, height: 120, borderRadius: 26, overflow: 'hidden', borderWidth: 6, borderColor: '#2C2838' },
  sky: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sun: { position: 'absolute', right: '18%', bottom: 18, width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFC56E' },
  hills: { position: 'absolute', left: -20, right: -20, bottom: -30, height: 56, borderRadius: 40, backgroundColor: '#2A1E4F' },
  streak: { position: 'absolute', height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  seats: { position: 'absolute', left: 0, right: 0, bottom: -18, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 34 },
  phone: { width: 56, height: 104, borderRadius: 14, borderWidth: 3, padding: 7, gap: 5 },
  mine: { backgroundColor: '#0B0A10', borderColor: '#3A3546' },
  theirs: { backgroundColor: '#F4F4F7', borderColor: '#2C2C2E', shadowColor: colors.accent, shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } },
  line: { height: 5, borderRadius: 3, backgroundColor: '#C9C9D1' },
  block: { height: 22, borderRadius: 5, backgroundColor: '#E2E2E8' },
  glance: { marginBottom: 64, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  title: { ...type.display, fontSize: 34, lineHeight: 38, color: colors.text },
  p: { ...type.body, fontSize: 17, lineHeight: 26, color: colors.textSecondary },
  quote: { fontSize: 24, lineHeight: 31, fontWeight: '800', fontStyle: 'italic', color: colors.text, paddingLeft: space.md, borderLeftWidth: 4, borderLeftColor: colors.accent },
  team: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, marginTop: space.sm },
  teamText: { ...type.body, fontSize: 16, lineHeight: 23, color: colors.text, flex: 1, fontWeight: '700' },
  sign: { ...type.small, color: colors.textMuted, fontWeight: '700' },
});

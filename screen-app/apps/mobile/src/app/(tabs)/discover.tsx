import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon } from '@/components/ui';
import { cityProgress, type CityProgress } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space, type } from '@/theme';

/** Cities: open ones go to their live feed; locked ones show the unlock race (loop 1). */
export default function Discover() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const [cities, setCities] = useState<CityProgress[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCities(await cityProgress());
    } catch (e) {
      console.warn('[app] cities failed', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function invite() {
    if (!profile) return;
    await Share.share({ message: t('me.shareMessage', { code: profile.referral_code, url: config.waitlistUrl }) });
  }

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <Text style={s.title}>{t('discover.title')}</Text>
      <FlatList
        data={cities}
        keyExtractor={(c) => c.id}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.text} />}
        ListHeaderComponent={
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/')} style={s.allRow}>
            <Icon name="globe-outline" />
            <Text style={s.allText}>{t('discover.allCities')}</Text>
            <Icon name="chevron-forward" color={colors.textMuted} />
          </Pressable>
        }
        renderItem={({ item }) =>
          item.is_unlocked ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate({ pathname: '/', params: { city: item.id } })}
              style={s.card}>
              <View style={s.cardHead}>
                <Text style={s.city}>{item.name}</Text>
                <View style={s.livePill}>
                  <View style={s.dot} />
                  <Text style={s.liveText}>{t('discover.liveNow', { n: item.live_now })}</Text>
                </View>
              </View>
            </Pressable>
          ) : (
            <View style={[s.card, s.locked]}>
              <View style={s.cardHead}>
                <Text style={s.city}>{item.name}</Text>
                <Icon name="lock-closed" size={18} color={colors.textSecondary} />
              </View>
              <View style={s.barTrack}>
                <View
                  style={[
                    s.barFill,
                    { width: `${Math.min(100, (item.verified_streamers / Math.max(1, item.streamer_target)) * 100)}%` },
                  ]}
                />
              </View>
              <Text style={s.progress}>
                {t('discover.progress', { n: item.verified_streamers, target: item.streamer_target })}
              </Text>
              <Text style={s.hint}>{t('discover.lockedHint', { target: item.streamer_target })}</Text>
              <Button variant="secondary" icon="share-outline" label={t('me.share')} onPress={invite} />
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { ...type.title, color: colors.text, paddingHorizontal: space.lg, paddingTop: space.md },
  list: { padding: space.lg, gap: space.md },
  allRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: space.lg,
    minHeight: 56,
  },
  allText: { ...type.heading, color: colors.text, flex: 1 },
  card: { backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  locked: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  city: { fontSize: 22, fontWeight: '900', color: colors.text, letterSpacing: -0.4 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  liveText: { ...type.small, color: colors.text, fontWeight: '700' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: colors.accent },
  progress: { ...type.small, color: colors.text, fontWeight: '700' },
  hint: { ...type.small, color: colors.textSecondary },
});

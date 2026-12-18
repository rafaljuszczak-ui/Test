import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PulseDot } from '@/components/motion';
import { Button, Card, Chip, GradientCard, Icon, SectionLabel, Segmented, ToggleRow, type IconName } from '@/components/ui';
import {
  ALL_APPS,
  DEFAULT_APPS,
  cityProgress,
  errorCode,
  startStream,
  type AppId,
  type CityProgress,
  type LocationMode,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { setPendingBroadcast } from '@/lib/broadcastSession';
import { money, PAYOUT_CURRENCY, STREAMER_RATE_MINOR } from '@/lib/format';
import { useI18n, type TKey } from '@/lib/i18n';
import { brandGradient, colors, radius, space, type } from '@/theme';

/** Messages has its own switch below; the chips are for everything else. */
const CHIP_APPS = ALL_APPS.filter((id) => id !== 'messages');

/** Always filtered out by the privacy relay, whatever the streamer picks. */
const NEVER_SHOWN: { icon: IconName; key: TKey }[] = [
  { icon: 'card', key: 'goLive.neverBanking' },
  { icon: 'key', key: 'goLive.neverPasswords' },
  { icon: 'notifications', key: 'goLive.neverNotifications' },
  { icon: 'images', key: 'goLive.neverPhotos' },
  { icon: 'volume-mute', key: 'goLive.neverSound' },
];

const VIEWER_OPTIONS = [10, 50, 200] as const;
const MINUTE_OPTIONS = [15, 30, 60] as const;

export default function GoLive() {
  const { t, locale } = useI18n();
  const { profile, refreshProfile } = useAuth();
  const [title, setTitle] = useState('');
  const [cities, setCities] = useState<CityProgress[]>([]);
  const [cityId, setCityId] = useState<string | null>(null);
  const [apps, setApps] = useState<AppId[]>(DEFAULT_APPS);
  const [locationMode, setLocationMode] = useState<LocationMode>('city');
  const [delay, setDelay] = useState<15 | 30 | 60>(30);
  const [busy, setBusy] = useState(false);
  const [viewers, setViewers] = useState<(typeof VIEWER_OPTIONS)[number]>(50);
  const [minutes, setMinutes] = useState<(typeof MINUTE_OPTIONS)[number]>(30);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      cityProgress()
        .then((list) => {
          setCities(list);
          setCityId((current) => current ?? profile?.city_id ?? list[0]?.id ?? null);
        })
        .catch((e) => console.warn('[app] cities failed', e));
    }, [refreshProfile, profile?.city_id]),
  );

  const ready = profile?.identity_status === 'verified' && Boolean(profile?.rules_accepted_at);

  if (!ready) {
    return (
      <SafeAreaView style={[s.root, s.centered]}>
        <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.verifyIcon}>
          <Icon name="shield-checkmark" size={34} color={colors.onAccent} />
        </LinearGradient>
        <Text style={s.title}>{t('goLive.needVerify')}</Text>
        <Text style={s.body}>{t('goLive.alwaysHidden')}</Text>
        <Button label={t('me.setUpStreaming')} onPress={() => router.push('/verify')} />
      </SafeAreaView>
    );
  }

  const rate = money(STREAMER_RATE_MINOR, PAYOUT_CURRENCY, locale);
  const exampleMinor = viewers * minutes * STREAMER_RATE_MINOR;
  const messagesOn = apps.includes('messages');

  function toggleApp(id: AppId) {
    setApps((list) => (list.includes(id) ? list.filter((a) => a !== id) : [...list, id]));
  }

  async function goLive() {
    if (!cityId || apps.length === 0) return;
    setBusy(true);
    try {
      const res = await startStream({
        title: title.trim() || t('goLive.titlePlaceholder'),
        cityId,
        locationMode,
        delaySeconds: delay,
        allowedApps: apps,
      });
      setPendingBroadcast({ streamId: res.streamId, token: res.token, room: res.room, delaySeconds: delay });
      router.push('/broadcast');
    } catch (e) {
      const code = errorCode(e);
      Alert.alert(code ? t(`errors.${code}`) : t('common.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.flex}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.header}>
            <View style={s.titleRow}>
              <PulseDot size={10} color={colors.live} />
              <Text style={s.title}>{t('goLive.title')}</Text>
            </View>
            <Text style={s.body}>{t('goLive.subtitle')}</Text>
          </View>

          {/* an example, clearly labelled as one, so nobody reads it as a promise */}
          <Animated.View entering={FadeInDown.duration(450)}>
            <GradientCard>
              <View style={s.exampleHead}>
                <View style={s.exampleTag}>
                  <Icon name="calculator" size={12} color={colors.accent} />
                  <Text style={s.exampleTagText}>{t('goLive.exampleLabel')}</Text>
                </View>
                <Text style={s.exampleLine}>{t('goLive.exampleLine', { viewers, minutes })}</Text>
              </View>
              <Text style={s.exampleAmount} accessibilityLiveRegion="polite">
                {money(exampleMinor, PAYOUT_CURRENCY, locale)}
              </Text>
              <View style={s.exampleControls}>
                <View style={s.flex}>
                  <Text style={s.controlLabel}>{t('goLive.exampleViewers')}</Text>
                  <Segmented value={viewers} onChange={setViewers} options={VIEWER_OPTIONS.map((v) => ({ value: v, label: String(v) }))} />
                </View>
                <View style={s.flex}>
                  <Text style={s.controlLabel}>{t('goLive.exampleMinutes')}</Text>
                  <Segmented value={minutes} onChange={setMinutes} options={MINUTE_OPTIONS.map((v) => ({ value: v, label: String(v) }))} />
                </View>
              </View>
              <Text style={s.exampleNote}>{t('goLive.exampleNote', { rate })}</Text>
            </GradientCard>
          </Animated.View>

          <Card>
            <SectionLabel>{t('goLive.streamTitle')}</SectionLabel>
            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={80}
              placeholder={t('goLive.titlePlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={s.input}
            />
          </Card>

          <Card>
            <SectionLabel>{t('goLive.visible')}</SectionLabel>
            <View style={s.chips}>
              {CHIP_APPS.map((id) => (
                <Chip key={id} label={t(`apps.${id}`)} selected={apps.includes(id)} onPress={() => toggleApp(id)} />
              ))}
            </View>
            <View style={s.note}>
              <Icon name="musical-notes" size={14} color={colors.textSecondary} />
              <Text style={s.noteText}>{t('goLive.notAllowed')}</Text>
            </View>
          </Card>

          <Card>
            <SectionLabel>{t('goLive.neverTitle')}</SectionLabel>
            {NEVER_SHOWN.map((row) => (
              <View key={row.key} style={s.neverRow}>
                <View style={s.neverIcon}>
                  <Icon name={row.icon} size={16} color={colors.text} />
                </View>
                <Text style={s.neverText}>{t(row.key)}</Text>
                <View style={s.hiddenPill}>
                  <Icon name="eye-off" size={11} color={colors.ice} />
                  <Text style={s.hiddenText}>{t('goLive.hidden')}</Text>
                </View>
              </View>
            ))}
          </Card>

          <Card>
            <SectionLabel>{t('goLive.privacy')}</SectionLabel>
            <ToggleRow
              icon="chatbubble-ellipses"
              title={t('goLive.messagesToggle')}
              subtitle={t('goLive.messagesSub')}
              value={messagesOn}
              onChange={() => toggleApp('messages')}
            />
            <View style={s.divider} />
            <ToggleRow
              icon="location"
              title={t('goLive.cityToggle')}
              subtitle={t('goLive.citySub')}
              value={locationMode === 'city'}
              onChange={(on) => setLocationMode(on ? 'city' : 'country')}
            />
          </Card>

          <Card>
            <SectionLabel>{t('goLive.city')}</SectionLabel>
            <View style={s.chips}>
              {cities.map((c) => (
                <Chip key={c.id} label={c.name} selected={c.id === cityId} onPress={() => setCityId(c.id)} />
              ))}
            </View>
            <SectionLabel>{t('goLive.delay')}</SectionLabel>
            <Segmented
              value={delay}
              onChange={setDelay}
              options={[
                { value: 15, label: '15 s' },
                { value: 30, label: '30 s' },
                { value: 60, label: '60 s' },
              ]}
            />
          </Card>
        </ScrollView>

        {/* always visible, so nobody has to scroll to find how to start */}
        <View style={s.footer}>
          <Button icon="radio" label={t('goLive.start')} onPress={goLive} loading={busy} disabled={!cityId || apps.length === 0} />
          <Text style={s.stopNote}>{t('goLive.stopNote')}</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  centered: { justifyContent: 'center', padding: space.xl, gap: space.lg },
  verifyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  header: { gap: space.xs, marginBottom: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { ...type.title, color: colors.text },
  body: { ...type.body, color: colors.textSecondary, lineHeight: 21 },
  exampleHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  exampleTag: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,79,163,0.14)', borderRadius: radius.pill, paddingHorizontal: 10, height: 24 },
  exampleTagText: { color: colors.accent, fontSize: 12, fontWeight: '800' },
  exampleLine: { ...type.small, color: colors.textSecondary, flexShrink: 1, textAlign: 'right' },
  exampleAmount: { color: colors.text, fontSize: 44, fontWeight: '900', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  exampleControls: { flexDirection: 'row', gap: space.md },
  controlLabel: { ...type.tiny, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  exampleNote: { ...type.small, color: colors.textMuted, lineHeight: 17 },
  input: { color: colors.text, fontSize: 17, fontWeight: '700', minHeight: 32 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  note: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  noteText: { ...type.small, color: colors.textSecondary, flex: 1 },
  neverRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  neverIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  neverText: { ...type.body, color: colors.text, flex: 1 },
  hiddenPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 8, height: 22, backgroundColor: 'rgba(92,225,255,0.12)' },
  hiddenText: { color: colors.ice, fontSize: 11, fontWeight: '800' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  stopNote: { ...type.small, color: colors.textMuted, textAlign: 'center' },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    gap: space.sm,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});

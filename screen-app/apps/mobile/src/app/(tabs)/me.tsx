import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Icon, Segmented } from '@/components/ui';
import { balances, deleteAccount, redeemReferral, requestPayout, updateProfile, type Balances } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';
import { MIN_PAYOUT_MINOR, money } from '@/lib/format';
import { useI18n, type Locale } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { brandGradient, colors, radius, space, type } from '@/theme';

export default function Me() {
  const { t, locale, setLocale } = useI18n();
  const { profile, refreshProfile } = useAuth();
  const [bal, setBal] = useState<Balances | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      balances()
        .then((b) => setBal(b ?? null))
        .catch(() => undefined);
    }, [refreshProfile]),
  );

  const currency = bal?.currency ?? 'CHF';
  const earnings = bal?.earnings_minor ?? 0;
  const isStreamer = profile?.identity_status === 'verified' && Boolean(profile?.rules_accepted_at);

  async function withdraw() {
    if (!profile?.payouts_enabled) {
      router.push('/verify');
      return;
    }
    setBusy(true);
    try {
      const res = await requestPayout();
      Alert.alert(res.status);
      setBal(await balances());
    } catch {
      Alert.alert(t('common.error'));
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!profile) return;
    await Share.share({ message: t('me.shareMessage', { code: profile.referral_code, url: config.waitlistUrl }) });
  }

  async function redeem() {
    const result = await redeemReferral(code).catch(() => 'invalid_code' as const);
    Alert.alert(result === 'double_rate' || result === 'credits' ? t('me.redeemDone') : result);
    setCode('');
  }

  async function changeLocale(next: Locale) {
    setLocale(next);
    await updateProfile({ locale: next }).catch(() => undefined);
  }

  function confirmDelete() {
    Alert.alert(t('me.deleteAccount'), t('me.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('me.deleteAccount'),
        style: 'destructive',
        onPress: async () => {
          await deleteAccount().catch(() => Alert.alert(t('common.error')));
          await supabase.auth.signOut();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.header}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{profile?.handle.slice(-2).toUpperCase() ?? '··'}</Text>
          </View>
          <Text style={s.handle}>@{profile?.handle ?? ''}</Text>
        </View>

        {isStreamer ? (
          <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.earnCard}>
            <View style={s.flex}>
              <Text style={s.earnLabel}>{t('me.available')}</Text>
              <Text style={s.earnValue}>{money(earnings, currency, locale)}</Text>
              <Text style={s.earnNote}>{t('me.minPayout', { amount: money(MIN_PAYOUT_MINOR, currency, locale) })}</Text>
            </View>
            <Button
              variant="dark"
              label={t('me.withdraw')}
              onPress={withdraw}
              loading={busy}
              disabled={earnings < MIN_PAYOUT_MINOR}
              style={s.withdraw}
            />
          </LinearGradient>
        ) : (
          <Button icon="radio" label={t('me.setUpStreaming')} onPress={() => router.push('/verify')} />
        )}

        <Card>
          <Text style={s.cardTitle}>{t('me.invite')}</Text>
          <Text style={s.hint}>{t('me.inviteHint')}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => profile && Clipboard.setStringAsync(profile.referral_code)}
            style={s.codeBox}>
            <Text style={s.codeLabel}>{t('me.yourCode')}</Text>
            <Text style={s.code}>{profile?.referral_code ?? ''}</Text>
            <Icon name="copy-outline" size={18} color={colors.textSecondary} />
          </Pressable>
          <Button variant="secondary" icon="share-outline" label={t('me.share')} onPress={share} />
          {!profile?.referred_by ? (
            <View style={s.redeemRow}>
              <TextInput
                value={code}
                onChangeText={setCode}
                autoCapitalize="none"
                placeholder={t('me.redeem')}
                placeholderTextColor={colors.textMuted}
                style={s.input}
              />
              <Button variant="secondary" label="OK" onPress={redeem} disabled={code.trim().length < 4} style={s.okButton} />
            </View>
          ) : null}
        </Card>

        <Card>
          <Text style={s.cardTitle}>{t('me.language')}</Text>
          <Segmented<Locale>
            value={locale}
            onChange={changeLocale}
            options={[
              { value: 'pl', label: 'Polski' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Card>

        <Button variant="ghost" icon="train-outline" label={t('about.menu')} onPress={() => router.push('/about')} />
        {config.safetyPageUrl ? (
          <Button variant="ghost" icon="shield-checkmark-outline" label={t('me.safety')} onPress={() => WebBrowser.openBrowserAsync(config.safetyPageUrl)} />
        ) : null}
        <Button variant="ghost" label={t('me.signOut')} onPress={() => supabase.auth.signOut()} />
        <Button variant="danger" label={t('me.deleteAccount')} onPress={confirmDelete} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  header: { alignItems: 'center', gap: space.sm, marginBottom: space.md },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: '#4A2440',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontSize: 28, fontWeight: '900' },
  handle: { ...type.heading, color: colors.text },
  earnCard: {
    borderRadius: radius.lg,
    padding: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  earnLabel: { ...type.small, color: colors.onAccent, fontWeight: '700' },
  earnValue: { fontSize: 32, fontWeight: '900', color: colors.onAccent, letterSpacing: -1 },
  earnNote: { ...type.tiny, color: colors.onAccent, fontWeight: '500' },
  withdraw: { minHeight: 46, paddingHorizontal: space.lg },
  cardTitle: { ...type.heading, color: colors.text },
  hint: { ...type.small, color: colors.textSecondary },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.md,
    minHeight: 48,
  },
  codeLabel: { ...type.small, color: colors.textSecondary },
  code: { ...type.heading, color: colors.text, flex: 1, letterSpacing: 2 },
  redeemRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  input: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: space.md,
  },
  okButton: { minHeight: 48, paddingHorizontal: space.lg },
});

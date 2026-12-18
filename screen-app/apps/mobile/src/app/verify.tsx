import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Icon } from '@/components/ui';
import { acceptRules, startIdentityCheck, startPayoutOnboarding } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money, PAYOUT_CURRENCY, STREAMER_RATE_MINOR } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space, type } from '@/theme';

/** Streamer onboarding: 18+ ID check, payout account, house rules. */
export default function Verify() {
  const { t, locale } = useI18n();
  const { profile, refreshProfile } = useAuth();
  const [rules, setRules] = useState([false, false, false]);
  const [busy, setBusy] = useState<string | null>(null);

  const idStatus = profile?.identity_status ?? 'none';
  const allRules = rules.every(Boolean);

  async function openFlow(kind: 'id' | 'payout') {
    setBusy(kind);
    try {
      const { url } = kind === 'id' ? await startIdentityCheck() : await startPayoutOnboarding();
      await WebBrowser.openBrowserAsync(url);
      await refreshProfile();
    } catch (e) {
      console.warn('[app] onboarding flow failed', e);
      Alert.alert(t('common.error'));
    } finally {
      setBusy(null);
    }
  }

  async function finish() {
    setBusy('rules');
    try {
      await acceptRules();
      await refreshProfile();
      router.replace('/go-live');
    } catch {
      Alert.alert(t('common.error'));
    } finally {
      setBusy(null);
    }
  }

  const example = money(STREAMER_RATE_MINOR * 10 * 60, PAYOUT_CURRENCY, locale);

  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => router.back()} style={s.close}>
          <Icon name="close" />
        </Pressable>
        <Text style={s.title}>{t('verify.title')}</Text>
        <View style={s.example}>
          <Text style={s.exampleText}>{t('verify.earnExample', { amount: example })}</Text>
        </View>

        <Card>
          <Row
            done={idStatus === 'verified'}
            title={t('verify.idTitle')}
            hint={
              idStatus === 'pending'
                ? t('verify.idPending')
                : idStatus === 'failed'
                  ? t('verify.idFailed')
                  : idStatus === 'verified'
                    ? t('verify.idDone')
                    : t('verify.idHint')
            }
          />
          {idStatus !== 'verified' ? (
            <Button
              variant="secondary"
              label={t('verify.idStart')}
              onPress={() => openFlow('id')}
              loading={busy === 'id'}
              disabled={idStatus === 'pending'}
            />
          ) : null}
        </Card>

        <Card>
          <Row
            done={Boolean(profile?.payouts_enabled)}
            title={t('verify.payoutTitle')}
            hint={profile?.payouts_enabled ? t('verify.payoutDone') : t('verify.payoutHint')}
          />
          {!profile?.payouts_enabled ? (
            <Button variant="secondary" label={t('verify.payoutStart')} onPress={() => openFlow('payout')} loading={busy === 'payout'} />
          ) : null}
        </Card>

        <Card>
          <Text style={s.rulesTitle}>{t('verify.rulesTitle')}</Text>
          {(['verify.rule1', 'verify.rule2', 'verify.rule3'] as const).map((key, i) => (
            <Pressable
              key={key}
              accessibilityRole="switch"
              accessibilityState={{ checked: rules[i] }}
              onPress={() => setRules((r) => r.map((v, j) => (j === i ? !v : v)))}
              style={s.rule}>
              <Text style={s.ruleText}>{t(key)}</Text>
              <Icon name={rules[i] ? 'toggle' : 'toggle-outline'} size={34} color={rules[i] ? colors.accent : colors.textMuted} />
            </Pressable>
          ))}
        </Card>

        <Button
          label={t('verify.accept')}
          onPress={finish}
          loading={busy === 'rules'}
          disabled={!allRules || idStatus !== 'verified'}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ done, title, hint }: { done: boolean; title: string; hint: string }) {
  return (
    <View style={s.row}>
      <View style={[s.badge, done && { backgroundColor: colors.accent }]}>
        <Icon name={done ? 'checkmark' : 'ellipse-outline'} size={16} color={done ? colors.onAccent : colors.textMuted} />
      </View>
      <View style={s.rowText}>
        <Text style={s.rowTitle}>{title}</Text>
        <Text style={s.rowHint}>{hint}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md },
  close: { width: 44, height: 44, justifyContent: 'center' },
  title: { ...type.display, fontSize: 34, lineHeight: 36, color: colors.text },
  example: { backgroundColor: colors.accent, borderRadius: radius.lg, padding: space.lg },
  exampleText: { ...type.heading, color: colors.onAccent },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  badge: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...type.heading, color: colors.text },
  rowHint: { ...type.small, color: colors.textSecondary },
  rulesTitle: { ...type.heading, color: colors.text },
  rule: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  ruleText: { ...type.body, color: colors.text, flex: 1 },
});

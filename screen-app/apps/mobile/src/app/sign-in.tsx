import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon } from '@/components/ui';
import { redeemReferral, updateProfile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { colors, radius, space, type } from '@/theme';

export default function SignIn() {
  const { intent } = useLocalSearchParams<{ intent?: 'watch' | 'stream' }>();
  const { t, locale } = useI18n();
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [referral, setReferral] = useState('');
  const [adult, setAdult] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    if (!adult) {
      Alert.alert(t('signin.adultRequired'));
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) Alert.alert(t('common.error'), error.message);
    else setSent(true);
  }

  async function verify() {
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) {
      setBusy(false);
      Alert.alert(t('common.error'), error.message);
      return;
    }
    try {
      await updateProfile({ is_adult_confirmed: true, wants_to_stream: intent === 'stream', locale });
      if (referral.trim()) await redeemReferral(referral.trim());
      await refreshProfile();
    } catch (e) {
      console.warn('[app] profile setup failed', e);
    }
    setBusy(false);
    router.replace(intent === 'stream' ? '/verify' : '/');
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.flex}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => router.back()} style={s.back}>
          <Icon name="chevron-back" />
        </Pressable>
        <Text style={s.title}>{t('signin.title')}</Text>

        {!sent ? (
          <View style={s.form}>
            <Text style={s.label}>{t('signin.email')}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              style={s.input}
            />
            <Text style={s.label}>{t('signin.referral')}</Text>
            <TextInput
              value={referral}
              onChangeText={setReferral}
              autoCapitalize="none"
              placeholder="a1b2c3d4"
              placeholderTextColor={colors.textMuted}
              style={s.input}
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: adult }}
              onPress={() => setAdult((v) => !v)}
              style={s.check}>
              <Icon name={adult ? 'checkbox' : 'square-outline'} color={adult ? colors.accent : colors.textSecondary} />
              <Text style={s.checkText}>{t('signin.adult')}</Text>
            </Pressable>
            <Button label={t('signin.send')} onPress={sendCode} loading={busy} disabled={!email.includes('@')} />
          </View>
        ) : (
          <View style={s.form}>
            <Text style={s.hint}>{t('signin.sent', { email })}</Text>
            <TextInput
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              placeholder={t('signin.code')}
              placeholderTextColor={colors.textMuted}
              maxLength={6}
              style={[s.input, s.codeInput]}
            />
            <Button label={t('signin.verify')} onPress={verify} loading={busy} disabled={code.trim().length < 6} />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.xl },
  flex: { flex: 1 },
  back: { width: 44, height: 44, justifyContent: 'center' },
  title: { ...type.title, color: colors.text, marginTop: space.lg, marginBottom: space.xl },
  form: { gap: space.md },
  label: { ...type.small, color: colors.textSecondary, fontWeight: '700' },
  input: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    color: colors.text,
    paddingHorizontal: space.lg,
    fontSize: 16,
  },
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center' },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  checkText: { ...type.body, color: colors.text, flex: 1 },
  hint: { ...type.body, color: colors.textSecondary },
});

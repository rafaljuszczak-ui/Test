import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon } from '@/components/ui';
import { balances } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { buyPack, loadCreditPacks, restorePurchases, type CreditPack } from '@/lib/purchases';
import { brandGradient, colors, radius, space, type } from '@/theme';

export default function Wallet() {
  const { t } = useI18n();
  const [credits, setCredits] = useState<number | null>(null);
  const [packs, setPacks] = useState<CreditPack[]>([]);
  const [selected, setSelected] = useState(1);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const b = await balances();
      setCredits(b?.credits ?? 0);
    } catch (e) {
      console.warn('[app] balance failed', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      loadCreditPacks()
        .then((p) => {
          setPacks(p);
          setSelected(Math.min(1, Math.max(0, p.length - 1)));
        })
        .catch((e) => console.warn('[app] packs failed', e));
    }, [refresh]),
  );

  async function buy() {
    const pack = packs[selected];
    if (!pack) return;
    setBusy(true);
    try {
      await buyPack(pack);
      Alert.alert(t('wallet.purchased'));
      // the webhook credits the ledger; poll briefly so the balance updates
      for (let i = 0; i < 5; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        await refresh();
      }
    } catch (e) {
      const cancelled = typeof e === 'object' && e !== null && 'userCancelled' in e && (e as { userCancelled?: boolean }).userCancelled;
      if (!cancelled) Alert.alert(t('common.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>{t('wallet.title')}</Text>

        <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.balance}>
          <View>
            <Text style={s.balanceBig}>{t('wallet.balance', { n: credits ?? '–' })}</Text>
            <Text style={s.balanceSmall}>{t('wallet.minutes', { n: credits ?? 0 })}</Text>
          </View>
          <Icon name="flash" size={40} color={colors.onAccent} />
        </LinearGradient>

        <Text style={s.section}>{t('wallet.topUp')}</Text>
        {packs.length === 0 ? (
          <Text style={s.note}>{t('wallet.storeUnavailable')}</Text>
        ) : (
          <View style={s.packs}>
            {packs.map((p, i) => {
              const isSelected = i === selected;
              return (
                <Pressable
                  key={p.pkg.identifier}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelected(i)}
                  style={[s.pack, isSelected && s.packSelected]}>
                  <Icon name="flash" size={18} color={colors.accent} />
                  <Text style={s.packCredits}>{p.credits}</Text>
                  <Text style={s.packPrice}>{p.price}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {packs[selected] ? (
          <Button label={t('wallet.buy', { price: packs[selected].price })} onPress={buy} loading={busy} />
        ) : null}
        <Text style={s.note}>{t('wallet.storeNote')}</Text>
        <Button variant="ghost" label={t('wallet.restore')} onPress={() => restorePurchases().then(refresh)} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  title: { ...type.title, color: colors.text },
  balance: {
    borderRadius: radius.lg,
    padding: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceBig: { fontSize: 32, fontWeight: '900', color: colors.onAccent, letterSpacing: -1 },
  balanceSmall: { ...type.small, color: colors.onAccent },
  section: { ...type.heading, color: colors.text },
  packs: { flexDirection: 'row', gap: space.md },
  pack: {
    flex: 1,
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xl,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  packSelected: { borderColor: colors.accent, backgroundColor: '#2A0E1F' },
  packCredits: { fontSize: 28, fontWeight: '900', color: colors.text },
  packPrice: { ...type.small, color: colors.text, fontWeight: '800' },
  note: { ...type.small, color: colors.textMuted, textAlign: 'center' },
});

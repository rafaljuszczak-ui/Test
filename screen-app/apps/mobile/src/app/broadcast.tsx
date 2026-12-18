import { LiveKitRoom, useRoomContext } from '@livekit/react-native';
import { ScreenCapturePickerView } from '@livekit/react-native-webrtc';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon, LivePill, type IconName } from '@/components/ui';
import { setStreamStatus, streamStats, type StreamStats } from '@/lib/api';
import { clearPendingBroadcast, getPendingBroadcast, type PendingBroadcast } from '@/lib/broadcastSession';
import { config } from '@/lib/config';
import { clock, money } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { setScreenShareMuted, startScreenShare, stopScreenShare } from '@/lib/screenshare';
import { supabase } from '@/lib/supabase';
import { colors, radius, space, type } from '@/theme';

export default function Broadcast() {
  const [session] = useState<PendingBroadcast | null>(() => getPendingBroadcast());
  if (!session) return <Redirect href="/go-live" />;
  return (
    <LiveKitRoom serverUrl={config.livekitUrl} token={session.token} connect audio={false} video={false}>
      <BroadcastControls session={session} />
    </LiveKitRoom>
  );
}

function BroadcastControls({ session }: { session: PendingBroadcast }) {
  const { t, locale } = useI18n();
  const room = useRoomContext();
  const pickerRef = useRef<ComponentRef<typeof ScreenCapturePickerView>>(null);
  const [sharing, setSharing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hiddenFor, setHiddenFor] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState<StreamStats | null>(null);
  const [liveReactions, setLiveReactions] = useState(0);
  const [busy, setBusy] = useState(false);

  // stream timer (stops while paused or hidden)
  useEffect(() => {
    const id = setInterval(() => {
      if (sharing && !paused && hiddenFor === 0) setElapsed((s) => s + 1);
      setHiddenFor((h) => (h > 0 ? h - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [sharing, paused, hiddenFor]);

  // "hide 60 s" resumes by itself when the countdown ends
  const wasHidden = useRef(false);
  useEffect(() => {
    if (hiddenFor > 0) wasHidden.current = true;
    if (hiddenFor === 0 && wasHidden.current && !paused) {
      wasHidden.current = false;
      applyPause(false).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hiddenFor]);

  // earnings, viewers and places, every 5 s
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      streamStats(session.streamId)
        .then((st) => !cancelled && setStats(st))
        .catch(() => undefined);
    load();
    const id = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [session.streamId]);

  // reactions arrive live through Supabase Realtime
  useEffect(() => {
    const channel = supabase
      .channel(`reactions:${session.streamId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'reactions', filter: `stream_id=eq.${session.streamId}` },
        () => setLiveReactions((n) => n + 1),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.streamId]);

  // Android back button: ask before ending
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmEnd();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startSharing() {
    setBusy(true);
    try {
      await startScreenShare(room.localParticipant, pickerRef.current);
      setSharing(true);
    } catch (e) {
      console.warn('[app] screen share failed', e);
      Alert.alert(t('common.error'));
    } finally {
      setBusy(false);
    }
  }

  async function applyPause(pause: boolean) {
    await setScreenShareMuted(room.localParticipant, pause);
    await setStreamStatus(session.streamId, pause ? 'paused' : 'live');
  }

  async function togglePause() {
    const next = !paused;
    setPaused(next);
    setHiddenFor(0);
    await applyPause(next).catch(() => Alert.alert(t('common.error')));
  }

  async function hideFor60() {
    setHiddenFor(60);
    await applyPause(true).catch(() => Alert.alert(t('common.error')));
  }

  function confirmEnd() {
    Alert.alert(t('broadcast.end'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('broadcast.end'), style: 'destructive', onPress: endStream },
    ]);
  }

  async function endStream() {
    await setStreamStatus(session.streamId, 'ended').catch(() => undefined);
    await stopScreenShare(room.localParticipant).catch(() => undefined);
    await room.disconnect();
    clearPendingBroadcast();
    router.replace('/me');
  }

  const isLive = sharing && !paused && hiddenFor === 0;
  const currency = stats?.currency ?? 'CHF';

  return (
    <SafeAreaView style={s.root}>
      {Platform.OS === 'ios' ? <ScreenCapturePickerView ref={pickerRef} /> : null}

      <View style={s.topBar}>
        {isLive ? <LivePill label={t('broadcast.live')} /> : <Text style={s.pausedPill}>{t('broadcast.paused')}</Text>}
        <Text style={s.clock}>{clock(elapsed)}</Text>
        <View style={s.viewers}>
          <Icon name="eye" size={16} />
          <Text style={s.viewersText}>{stats?.viewers ?? 0}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('broadcast.end')} onPress={confirmEnd} style={s.close}>
          <Icon name="close" />
        </Pressable>
      </View>

      {!sharing ? (
        <View style={s.startBox}>
          <Icon name="phone-portrait-outline" size={56} color={colors.accent} />
          <Text style={s.startHint}>{t('broadcast.shareHint', { delay: session.delaySeconds })}</Text>
          <Button icon="radio" label={t('broadcast.startShare')} onPress={startSharing} loading={busy} />
        </View>
      ) : (
        <View style={s.middle}>
          <View style={s.hero}>
            <View style={[s.ring, !isLive && s.ringOff]}>
              <Icon name={isLive ? 'radio' : 'eye-off'} size={44} color={isLive ? colors.onAccent : colors.textSecondary} />
            </View>
            <Text style={s.heroTitle}>{isLive ? t('broadcast.liveTitle') : t('broadcast.hiddenTitle')}</Text>
            {isLive ? <Text style={s.heroHint}>{t('broadcast.liveHint')}</Text> : null}
          </View>
          {hiddenFor > 0 || paused ? (
            <View style={s.notice}>
              <Icon name="eye-off" size={16} />
              <Text style={s.noticeText}>
                {hiddenFor > 0 ? t('broadcast.hiddenFor', { n: hiddenFor }) : t('broadcast.pausedNote')}
              </Text>
            </View>
          ) : (
            <Text style={s.stopHint}>{t('broadcast.stopHint')}</Text>
          )}

          <View style={s.earnCard}>
            <Text style={s.earnLabel}>{t('broadcast.earned')}</Text>
            <Text style={s.earnValue}>{money(stats?.earned_minor ?? 0, currency, locale)}</Text>
            <View style={s.statRow}>
              <Stat label={t('broadcast.watching')} value={stats?.viewers ?? 0} />
              <Stat label={t('broadcast.reactions')} value={Math.max(stats?.reactions ?? 0, liveReactions)} />
            </View>
            {stats?.top_places?.length ? (
              <Text style={s.places}>
                {t('broadcast.watchingFrom')}: {stats.top_places.map((p) => `${p.place} ${p.n}`).join(' · ')}
              </Text>
            ) : null}
          </View>
        </View>
      )}

      {sharing ? (
        <View style={s.controls}>
          <Control
            icon={paused ? 'play' : 'pause'}
            label={paused ? t('broadcast.resume') : t('broadcast.pause')}
            onPress={togglePause}
            highlighted={paused}
          />
          <Control icon="eye-off-outline" label={t('broadcast.hide')} onPress={hideFor60} />
          <Control icon="stop" label={t('broadcast.end')} onPress={confirmEnd} danger />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function Control({
  icon,
  label,
  onPress,
  highlighted,
  danger,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  highlighted?: boolean;
  danger?: boolean;
}) {
  const fg = highlighted ? colors.onAccent : danger ? colors.live : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[s.control, highlighted && { backgroundColor: colors.accent }]}>
      <Icon name={icon} size={26} color={fg} />
      <Text style={[s.controlText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.lg },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 48 },
  pausedPill: {
    backgroundColor: colors.border,
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    overflow: 'hidden',
  },
  clock: { color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  viewers: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: space.sm },
  viewersText: { color: colors.text, fontWeight: '700' },
  close: { marginLeft: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  startBox: { flex: 1, justifyContent: 'center', gap: space.lg },
  startHint: { ...type.body, color: colors.textSecondary, lineHeight: 22 },
  middle: { flex: 1, justifyContent: 'flex-end', gap: space.md, paddingBottom: space.lg },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.lg },
  ring: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 10,
    borderColor: 'rgba(212,255,58,0.25)',
  },
  ringOff: { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
  heroTitle: { ...type.title, color: colors.text, textAlign: 'center' },
  heroHint: { ...type.body, color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: space.md,
  },
  noticeText: { ...type.small, color: colors.text, flex: 1 },
  stopHint: { ...type.small, color: colors.textMuted },
  earnCard: { backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  earnLabel: { ...type.small, color: colors.textSecondary, fontWeight: '700' },
  earnValue: { fontSize: 44, fontWeight: '900', color: colors.accent, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  statRow: { flexDirection: 'row', gap: space.xl },
  stat: { gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  statLabel: { ...type.small, color: colors.textSecondary },
  places: { ...type.small, color: colors.textSecondary },
  controls: { flexDirection: 'row', gap: space.md, paddingBottom: space.lg },
  control: {
    flex: 1,
    height: 92,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  controlText: { fontSize: 13, fontWeight: '800' },
});

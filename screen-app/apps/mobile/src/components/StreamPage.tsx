import { LiveKitRoom, useTracks, VideoTrack } from '@livekit/react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Track } from 'livekit-client';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';

import { useWatchSession } from '@/hooks/useWatchSession';
import { blockStreamerOf, react, reportStream, type FeedItem, type ReactionKind, type ReportReason } from '@/lib/api';
import { config } from '@/lib/config';
import { useI18n } from '@/lib/i18n';
import { brandGradient, colors, radius, space, type } from '@/theme';

import { FloatingHeart, TapHeart, usePop } from './motion';
import { ReportSheet } from './ReportSheet';
import { Avatar, Button, GlassPill, Icon, LivePill, type IconName } from './ui';

type Props = {
  item: FeedItem;
  active: boolean;
  height: number;
  onNext: () => void;
  onToast: (text: string) => void;
};

type Burst = { id: number; drift: number };
type Tap = { id: number; x: number; y: number };

/** One full-screen page of the vertical feed. Only the active page connects and pays. */
export function StreamPage({ item, active, height, onNext, onToast }: Props) {
  const { t } = useI18n();
  const watch = useWatchSession(item.stream_id, active);
  const [reportOpen, setReportOpen] = useState(false);
  const [counts, setCounts] = useState<Record<ReactionKind, number>>({ heart: item.hearts, laugh: 0, wow: 0 });
  const [mine, setMine] = useState<Record<ReactionKind, boolean>>({ heart: false, laugh: false, wow: false });
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [taps, setTaps] = useState<Tap[]>([]);
  const lastTap = useRef(0);
  const nextId = useRef(0);

  function burst() {
    const id = ++nextId.current;
    const drift = (Math.random() - 0.5) * 70;
    setBursts((b) => [...b.slice(-6), { id, drift }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1200);
  }

  async function sendReaction(kind: ReactionKind) {
    setCounts((c) => ({ ...c, [kind]: c[kind] + 1 }));
    setMine((m) => ({ ...m, [kind]: true }));
    if (kind === 'heart') burst();
    try {
      await react(item.stream_id, kind);
      onToast(t('feed.reactionSent'));
    } catch {
      setCounts((c) => ({ ...c, [kind]: c[kind] - 1 }));
    }
  }

  /** TikTok-style: double-tap anywhere on the screen sends a heart. */
  function onScreenPress(e: GestureResponderEvent) {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      const id = ++nextId.current;
      const { locationX: x, locationY: y } = e.nativeEvent;
      setTaps((list) => [...list.slice(-3), { id, x, y }]);
      setTimeout(() => setTaps((list) => list.filter((p) => p.id !== id)), 950);
      sendReaction('heart');
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }

  async function report(reason: ReportReason) {
    setReportOpen(false);
    await reportStream(item.stream_id, reason).catch(() => undefined);
    onToast(t('feed.reported'));
    onNext();
  }

  async function block() {
    setReportOpen(false);
    await blockStreamerOf(item.stream_id).catch(() => undefined);
    onNext();
  }

  const price =
    watch.status !== 'watching'
      ? t('feed.priceChipFree')
      : watch.isPreview
        ? t('feed.priceChipPreview', { n: watch.nextChargeIn })
        : t('feed.priceChip');
  const place = item.city_id ? item.place : t(`countries.${item.country_code}`);

  return (
    <View style={[s.page, { height }]}>
      {active && watch.status === 'watching' && watch.token ? (
        <LiveKitRoom
          serverUrl={config.livekitUrl}
          token={watch.token}
          connect
          audio={false}
          video={false}
          options={{ adaptiveStream: { pixelDensity: 'screen' } }}>
          <RemoteScreen pausedLabel={t('feed.paused')} />
        </LiveKitRoom>
      ) : (
        <StatusLayer status={watch.status} />
      )}

      {/* double-tap layer sits under the controls */}
      <Pressable accessible={false} onPress={onScreenPress} style={StyleSheet.absoluteFill} />
      {taps.map((p) => (
        <TapHeart key={p.id} x={p.x} y={p.y} />
      ))}

      {/* scrims keep white text readable over any screen */}
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.88)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} locations={[0, 0.55, 1]} style={[s.scrim, { top: 0, height: 200 }]} />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.62)', 'rgba(0,0,0,0.93)']}
        locations={[0, 0.32, 0.62]}
        style={[s.scrim, { bottom: 0, height: 440 }]}
      />

      <View style={s.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('tabs.wallet')} onPress={() => router.navigate('/wallet')} style={s.creditPill}>
          <Icon name="flash" size={14} color={colors.accent} />
          <Text style={s.creditText}>{watch.balance ?? '–'}</Text>
        </Pressable>
        <View style={s.tabs}>
          <Pressable accessibilityRole="tab" onPress={() => router.navigate('/discover')} hitSlop={8}>
            <Text style={s.tabInactive}>{t('feed.cities')}</Text>
          </Pressable>
          <View style={s.tabActiveWrap} accessibilityRole="tab" accessibilityState={{ selected: true }}>
            <Text style={s.tabActive}>{t('feed.forYou')}</Text>
            <LinearGradient colors={brandGradient} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={s.tabUnderline} />
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('feed.search')} onPress={() => router.navigate('/discover')} style={s.roundButton}>
          <Icon name="search" size={19} />
        </Pressable>
      </View>

      <View style={s.rail}>
        <View>
          <RailButton icon={mine.heart ? 'heart' : 'heart-outline'} tint={mine.heart ? colors.accent : colors.text} label={compact(counts.heart)} onPress={() => sendReaction('heart')} a11y={t('feed.heart')} />
          <View style={s.burstLayer} pointerEvents="none">
            {bursts.map((b) => (
              <FloatingHeart key={b.id} drift={b.drift} />
            ))}
          </View>
        </View>
        <RailButton icon="happy" tint={mine.laugh ? '#FFD60A' : colors.text} label={compact(counts.laugh)} onPress={() => sendReaction('laugh')} a11y={t('feed.laugh')} />
        <RailButton icon="sparkles" tint={mine.wow ? colors.ice : colors.text} label={compact(counts.wow)} onPress={() => sendReaction('wow')} a11y={t('feed.wow')} />
        <RailButton icon="flag-outline" label={t('feed.report')} onPress={() => setReportOpen(true)} a11y={t('feed.report')} />
        <RailButton icon="chevron-down" label={t('feed.next')} onPress={onNext} a11y={t('feed.next')} />
      </View>

      <View style={s.caption} pointerEvents="box-none">
        <View style={s.streamer}>
          <Avatar handle={item.handle} />
          <Text style={s.handle} numberOfLines={1}>
            @{item.handle}
          </Text>
        </View>
        <View style={s.pills}>
          <LivePill />
          <GlassPill icon="eye" label={t('feed.watching', { n: compact(item.viewers) })} />
          <GlassPill icon="location" label={place} />
        </View>
        <Text style={s.title} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={s.priceChip}>
          <Icon name="flash" size={12} color={colors.accent} />
          <Text style={s.priceText}>{price}</Text>
        </View>
      </View>

      {active && watch.status === 'watching' ? (
        <View style={s.progressTrack}>
          <LinearGradient
            colors={brandGradient}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[s.progressFill, { width: `${(watch.nextChargeIn / watch.period) * 100}%` }]}
          />
        </View>
      ) : null}

      {watch.status === 'no_credits' ? (
        <View style={s.blocker}>
          <View style={s.blockerCard}>
            <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.blockerIcon}>
              <Icon name="flash" size={30} color={colors.onAccent} />
            </LinearGradient>
            <Text style={s.blockerText}>{t('feed.noCredits')}</Text>
            <Text style={s.blockerHint}>{t('feed.noCreditsHint')}</Text>
            <Button label={t('feed.topUp')} onPress={() => router.navigate('/wallet')} style={{ alignSelf: 'stretch' }} />
          </View>
        </View>
      ) : null}

      <ReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} onReport={report} onBlock={block} />
    </View>
  );
}

/** 1280 → "1.3k", so counts never push the rail wider. */
function compact(n: number) {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, '')}k`;
}

function RemoteScreen({ pausedLabel }: { pausedLabel: string }) {
  // The privacy relay republishes the streamer's screen as a screen-share track.
  const tracks = useTracks([Track.Source.ScreenShare]);
  const track = tracks[0];
  if (!track) {
    return (
      <View style={s.center}>
        <Text style={s.statusText}>{pausedLabel}</Text>
      </View>
    );
  }
  return <VideoTrack trackRef={track} style={FILL} objectFit="cover" />;
}

function StatusLayer({ status }: { status: string }) {
  const { t } = useI18n();
  return (
    <View style={s.center}>
      {status === 'connecting' ? <ActivityIndicator color={colors.text} /> : null}
      {status === 'ended' ? <Text style={s.statusText}>{t('feed.ended')}</Text> : null}
      {status === 'error' ? <Text style={s.statusText}>{t('common.error')}</Text> : null}
    </View>
  );
}

function RailButton({
  icon,
  label,
  onPress,
  a11y,
  tint = colors.text,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  a11y: string;
  tint?: string;
}) {
  const [popStyle, pop] = usePop();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={() => {
        pop();
        onPress();
      }}
      style={s.railButton}>
      <Animated.View style={[s.railCircle, popStyle]}>
        <Icon name={icon} size={26} color={tint} />
      </Animated.View>
      <Text style={s.railLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };

const s = StyleSheet.create({
  page: { width: '100%', backgroundColor: '#0A0A0C', overflow: 'hidden' },
  center: { ...FILL, alignItems: 'center', justifyContent: 'center' },
  statusText: { ...type.heading, color: colors.textSecondary },
  scrim: { position: 'absolute', left: 0, right: 0 },
  topBar: {
    position: 'absolute',
    top: 54,
    left: space.md,
    right: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  creditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    minWidth: 60,
  },
  creditText: { color: colors.text, fontWeight: '800', fontSize: 14 },
  tabs: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  tabInactive: { color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '700', ...shadow },
  tabActiveWrap: { alignItems: 'center', gap: 5 },
  tabActive: { color: colors.text, fontSize: 17, fontWeight: '900', ...shadow },
  tabUnderline: { width: 22, height: 3, borderRadius: 2 },
  roundButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rail: { position: 'absolute', right: 8, bottom: 28, alignItems: 'center', gap: 12, width: 64 },
  railButton: { alignItems: 'center', gap: 3, minWidth: 48 },
  railCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLabel: { color: colors.text, fontSize: 12, fontWeight: '800', ...shadow },
  burstLayer: { position: 'absolute', left: 0, right: 0, top: 10, height: 1, alignItems: 'center' },
  caption: { position: 'absolute', left: space.lg, right: 84, bottom: 28, gap: 9 },
  streamer: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  handle: { color: colors.text, fontSize: 16, fontWeight: '800', flexShrink: 1, ...shadow },
  pills: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { color: colors.text, fontSize: 15, fontWeight: '500', lineHeight: 20, ...shadow },
  priceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,79,163,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,79,163,0.45)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 26,
  },
  priceText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.18)' },
  progressFill: { height: 3 },
  blocker: {
    ...FILL,
    backgroundColor: 'rgba(0,0,0,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  blockerCard: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg + 6,
    padding: space.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  blockerIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  blockerText: { ...type.title, color: colors.text, textAlign: 'center' },
  blockerHint: { ...type.body, color: colors.textSecondary, textAlign: 'center', marginBottom: space.sm },
});

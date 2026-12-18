import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Share, StyleSheet, Text, View, type FlatListProps } from 'react-native';

import { StreamPage } from '@/components/StreamPage';
import { Button } from '@/components/ui';
import { liveFeed, type FeedItem } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { config } from '@/lib/config';
import { useI18n } from '@/lib/i18n';
import { colors, space, type } from '@/theme';

type ViewableChange = Parameters<NonNullable<FlatListProps<FeedItem>['onViewableItemsChanged']>>[0];

export default function Feed() {
  const { city } = useLocalSearchParams<{ city?: string }>();
  const { t } = useI18n();
  const { profile } = useAuth();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [height, setHeight] = useState(0);
  const [focused, setFocused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const listRef = useRef<FlatList<FeedItem>>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await liveFeed(city ?? null));
      setIndex(0);
    } catch (e) {
      console.warn('[app] feed failed', e);
    } finally {
      setLoading(false);
    }
  }, [city]);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      load();
      return () => setFocused(false); // leaving the tab ends the paid session
    }, [load]),
  );

  const onViewable = useRef(({ viewableItems }: ViewableChange) => {
    const first = viewableItems[0];
    if (first?.index != null) setIndex(first.index);
  }).current;

  function showToast(text: string) {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }

  function next() {
    if (index + 1 < items.length) listRef.current?.scrollToIndex({ index: index + 1, animated: true });
    else load();
  }

  async function invite() {
    if (!profile) return;
    await Share.share({ message: t('me.shareMessage', { code: profile.referral_code, url: config.waitlistUrl }) });
  }

  return (
    <View style={s.root} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {loading && items.length === 0 ? (
        <ActivityIndicator style={s.flex} color={colors.text} />
      ) : items.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyTitle}>{t('feed.empty')}</Text>
          <Text style={s.emptyHint}>{t('feed.emptyHint')}</Text>
          <Button label={t('me.share')} onPress={invite} />
          <Button variant="secondary" label={t('discover.title')} onPress={() => router.navigate('/discover')} />
        </View>
      ) : height > 0 ? (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(i) => i.stream_id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 80 }}
          onRefresh={load}
          refreshing={loading}
          renderItem={({ item, index: i }) => (
            <StreamPage item={item} active={focused && i === index} height={height} onNext={next} onToast={showToast} />
          )}
        />
      ) : null}

      {toast ? (
        <View pointerEvents="none" style={s.toast}>
          <Text style={s.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.md },
  emptyTitle: { ...type.title, color: colors.text },
  emptyHint: { ...type.body, color: colors.textSecondary, marginBottom: space.md },
  toast: {
    position: 'absolute',
    top: 110,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 19,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toastText: { color: colors.text, fontSize: 13, fontWeight: '600' },
});

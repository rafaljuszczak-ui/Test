import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { brandGradient, colors } from '@/theme';

export default function TabsLayout() {
  const { session } = useAuth();
  const { t } = useI18n();
  if (!session) return <Redirect href="/welcome" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.surfaceRaised, borderTopWidth: StyleSheet.hairlineWidth },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'home' : 'home-outline'} color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: t('tabs.discover'),
          tabBarIcon: ({ color }) => <Icon name="search" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="go-live"
        options={{
          title: t('tabs.goLive'),
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: t('tabs.goLive'),
          tabBarButton: ({ onPress, accessibilityState }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('tabs.goLive')}
              accessibilityState={accessibilityState}
              onPress={onPress}
              style={s.goLiveSlot}>
              <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.goLiveButton}>
                <Icon name="add" color={colors.onAccent} size={26} />
              </LinearGradient>
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: t('tabs.wallet'),
          tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'flash' : 'flash-outline'} color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: t('tabs.me'),
          tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'person' : 'person-outline'} color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}

const s = StyleSheet.create({
  goLiveSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  goLiveButton: {
    width: 52,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
});

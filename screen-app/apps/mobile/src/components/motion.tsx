// Small Reanimated building blocks used across the app. Everything respects the
// system "reduce motion" setting. Shared values use .get()/.set() so the React
// Compiler (enabled in app.json) can optimise these components safely.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/theme';

/** Gentle, endless up-and-down drift for decorative cards. */
export function Float({
  children,
  distance = 8,
  duration = 2800,
  delay = 0,
  style,
}: {
  children: ReactNode;
  distance?: number;
  duration?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    const ease = { duration: duration / 2, easing: Easing.inOut(Easing.sin) };
    y.set(withDelay(delay, withRepeat(withSequence(withTiming(-distance, ease), withTiming(0, ease)), -1)));
  }, [reduced, y, delay, distance, duration]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A dot with a ring that keeps pulsing outwards: the "live" heartbeat. */
export function PulseDot({ size = 6, color = '#FFFFFF' }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    p.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }), -1, false));
  }, [reduced, p]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.75 * (1 - p.get()),
    transform: [{ scale: 1 + p.get() * 1.8 }],
  }));
  const dot = { width: size, height: size, borderRadius: size / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, dot, ring]} />
      <View style={dot} />
    </View>
  );
}

/** Returns a style and a trigger: the view springs a little bigger and back. */
export function usePop() {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const pop = () => {
    scale.set(withSequence(withTiming(1.28, { duration: 90 }), withSpring(1, { damping: 9, stiffness: 260 })));
  };
  return [style, pop] as const;
}

/** One heart that floats up, drifts sideways and fades. Remove it after ~1.2 s. */
export function FloatingHeart({ drift, color = colors.accent, size = 30 }: { drift: number; color?: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 1150, easing: Easing.out(Easing.cubic) }));
  }, [t]);
  const animated = useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: v < 0.65 ? 1 : 1 - (v - 0.65) / 0.35,
      transform: [
        { translateY: -180 * v },
        { translateX: drift * v },
        { scale: 0.5 + 0.7 * Math.min(1, v * 4) },
        { rotate: `${(drift / 4) * v}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.floating, animated]}>
      <Ionicons name="heart" size={size} color={color} />
    </Animated.View>
  );
}

/** The big heart that bursts where you double-tap the screen. */
export function TapHeart({ x, y }: { x: number; y: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [t]);
  const animated = useAnimatedStyle(() => {
    const v = t.get();
    const grow = v < 0.25 ? v / 0.25 : 1;
    return {
      opacity: v < 0.6 ? 1 : 1 - (v - 0.6) / 0.4,
      transform: [{ translateY: -60 * Math.max(0, v - 0.4) }, { scale: 0.4 + 0.9 * grow - 0.15 * Math.max(0, v - 0.25) }, { rotate: '-12deg' }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.tap, { left: x - 48, top: y - 48 }, animated]}>
      <Ionicons name="heart" size={96} color={colors.accent} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  floating: { position: 'absolute', bottom: 0, alignSelf: 'center' },
  tap: { position: 'absolute', width: 96, height: 96 },
});

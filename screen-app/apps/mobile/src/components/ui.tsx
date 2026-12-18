import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

import { brandGradient, colors, radius, space, type } from '@/theme';

import { PulseDot } from './motion';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: ColorValue }) {
  return <Ionicons name={name} size={size} color={color as ComponentProps<typeof Ionicons>['color']} />;
}

type ButtonProps = {
  label: string;
  onPress?: () => void;
  /** `primary`: the brand gradient. `dark`: black button for use on a pink or gradient background. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const fg = isPrimary ? colors.onAccent : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        isPrimary && { overflow: 'hidden' },
        variant === 'secondary' && { backgroundColor: 'rgba(255,255,255,0.12)' },
        variant === 'dark' && { backgroundColor: colors.bg },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        variant === 'danger' && { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger },
        (disabled || pressed) && { opacity: disabled ? 0.4 : 0.8 },
        style,
      ]}>
      {isPrimary ? (
        <LinearGradient
          colors={brandGradient}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Icon name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? { backgroundColor: colors.accent, borderColor: colors.accent } : null]}>
      <Text style={[styles.chipText, { color: selected ? colors.onAccent : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && { backgroundColor: colors.text }]}>
            <Text style={[styles.segmentText, { color: selected ? colors.bg : colors.textSecondary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export function LivePill({ label = 'LIVE', small }: { label?: string; small?: boolean }) {
  return (
    <View style={[styles.livePill, small && styles.livePillSmall]}>
      <PulseDot size={small ? 5 : 6} />
      <Text style={[styles.liveText, small && { fontSize: 9 }]}>{label}</Text>
    </View>
  );
}

/** Dark see-through pill for counts and labels on top of a live screen. */
export function GlassPill({ icon, label, color = colors.text, small }: { icon?: IconName; label: string; color?: ColorValue; small?: boolean }) {
  return (
    <View style={[styles.glassPill, small && styles.glassPillSmall]}>
      {icon ? <Icon name={icon} size={small ? 10 : 13} color={color} /> : null}
      <Text style={[styles.glassText, small && { fontSize: 10 }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Anonymous streamer avatar: a gradient ring around two letters of the handle. */
export function Avatar({ handle, size = 38 }: { handle: string; size?: number }) {
  const letters = handle.replace(/^anon-/, '').slice(0, 2).toUpperCase();
  return (
    <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, padding: 2 }}>
      <View style={styles.avatarInner}>
        <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{letters}</Text>
      </View>
    </LinearGradient>
  );
}

/** A card with a thin brand-gradient border. */
export function GradientCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientBorder}>
      <View style={[styles.gradientInner, style]}>{children}</View>
    </LinearGradient>
  );
}

/** A setting with a title, a short explanation and a switch. */
export function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={styles.toggleRow}>
      <View style={styles.toggleIcon}>
        <Icon name={icon} size={18} color={value ? colors.accent : colors.textSecondary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.toggleTitle}>{title}</Text>
        {subtitle ? <Text style={styles.toggleSub}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as object)}
      />
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  buttonText: { fontSize: 17, fontWeight: '800' },
  chip: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, fontWeight: '700' },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segment: { flex: 1, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 14, fontWeight: '700' },
  card: { backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  sectionLabel: { ...type.small, fontWeight: '700', color: colors.textSecondary, marginBottom: space.sm },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.live,
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 22,
  },
  livePillSmall: { height: 18, paddingHorizontal: 6, gap: 4, borderRadius: 5 },
  liveText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 24,
  },
  glassPillSmall: { height: 18, paddingHorizontal: 6, gap: 3 },
  glassText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  avatarInner: { flex: 1, borderRadius: 999, backgroundColor: '#1A0B24', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.text, fontWeight: '900', letterSpacing: -0.3 },
  gradientBorder: { borderRadius: radius.lg + 1.5, padding: 1.5 },
  gradientInner: { backgroundColor: '#120A14', borderRadius: radius.lg, padding: space.lg, gap: space.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  toggleIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  toggleTitle: { ...type.body, color: colors.text, fontWeight: '700' },
  toggleSub: { ...type.small, color: colors.textSecondary, lineHeight: 17 },
});

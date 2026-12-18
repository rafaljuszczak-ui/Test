import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ReportReason } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { colors, radius, space, type } from '@/theme';

const REASONS: ReportReason[] = ['private_info', 'nudity', 'minor', 'violence', 'illegal', 'other'];

export function ReportSheet({
  visible,
  onClose,
  onReport,
  onBlock,
}: {
  visible: boolean;
  onClose: () => void;
  onReport: (reason: ReportReason) => void;
  onBlock: () => void;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={s.grabber} />
        <Text style={s.title}>{t('feed.reportTitle')}</Text>
        {REASONS.map((reason) => (
          <Pressable key={reason} accessibilityRole="button" style={s.row} onPress={() => onReport(reason)}>
            <Text style={s.rowText}>{t(`reportReasons.${reason}`)}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" style={[s.row, s.blockRow]} onPress={onBlock}>
          <Text style={[s.rowText, { color: colors.danger }]}>{t('feed.block')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: space.lg },
  title: { ...type.heading, color: colors.text, marginBottom: space.sm },
  row: { minHeight: 52, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  blockRow: { borderBottomWidth: 0, marginTop: space.sm, borderRadius: radius.md },
  rowText: { ...type.body, color: colors.text },
});

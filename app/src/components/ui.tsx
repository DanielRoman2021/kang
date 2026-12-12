import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactElement, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, R, S } from '@/constants/theme';

export function Screen({
  children,
  scroll = true,
  refreshControl,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1, paddingBottom: S.lg }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.btn,
        kind === 'primary' && styles.btnPrimary,
        kind === 'secondary' && styles.btnSecondary,
        (pressed || off) && { opacity: 0.6 },
      ]}>
      {loading ? <ActivityIndicator color={kind === 'primary' ? C.bg : C.text} /> : null}
      <Text style={[styles.btnText, kind === 'primary' && { color: C.bg }, kind === 'ghost' && { color: C.muted }]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={C.muted} {...props} style={[styles.input, style]} />;
}

/** Acțiune mică, pentru rândurile dese (acceptă, refuză, adaugă). */
export function SmallButton({
  title,
  onPress,
  color = C.accent,
  disabled,
}: {
  title: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.smallBtn,
        { borderColor: color },
        (pressed || disabled) && { opacity: 0.45 },
      ]}>
      <Text style={{ color, fontWeight: '800', fontSize: 13 }}>{title}</Text>
    </Pressable>
  );
}

/** Bara de progres a unui grup: câți au terminat misiunea. */
export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  big,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  big?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, big && styles.chipBig, selected && styles.chipOn]}>
      <Text style={[styles.chipText, big && { fontSize: 26 }, selected && !big && { color: C.bg }]}>{label}</Text>
    </Pressable>
  );
}

/** Antet cu săgeată înapoi, pentru ecranele deschise peste taburi. */
export function BackHeader({ title, onBack, label }: { title: string; onBack: () => void; label: string }) {
  return (
    <Row>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onBack} hitSlop={12} style={styles.back}>
        <Ionicons name="chevron-back" size={24} color={C.text} />
      </Pressable>
      <Title style={{ fontSize: 22, flex: 1 }}>{title}</Title>
    </Row>
  );
}

export function Pill({ text, color = C.accent }: { text: string; color?: string }) {
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <Text style={{ color, fontWeight: '800', fontSize: 14 }}>{text}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: S.md, gap: S.md, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { color: C.text, fontSize: 28, fontWeight: '800' },
  label: { color: C.muted, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  body: { color: C.text, fontSize: 16, lineHeight: 22 },
  card: {
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.md,
    gap: S.sm,
  },
  btn: {
    minHeight: 50,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: S.sm,
  },
  btnPrimary: { backgroundColor: C.accent },
  btnSecondary: { backgroundColor: C.cardHi, borderWidth: 1, borderColor: C.border },
  btnText: { color: C.text, fontSize: 16, fontWeight: '700' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: C.cardHi,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipBig: { width: 56, height: 56, paddingHorizontal: 0, paddingVertical: 0, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontSize: 15, fontWeight: '600' },
  input: {
    backgroundColor: C.bg,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 14,
    fontSize: 17,
  },
  smallBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  progressTrack: { height: 8, borderRadius: 999, backgroundColor: C.cardHi, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: C.accent },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.cardHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, alignItems: 'center' },
});

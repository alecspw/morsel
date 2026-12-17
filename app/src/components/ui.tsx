import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, GestureResponderEvent, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp,
  StyleSheet, Text, TextStyle, TextInput, TextInputProps, View, ViewStyle, LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '../theme';

type IconName = keyof typeof Ionicons.glyphMap;

export function Screen({ children, scroll = true, pad = true, footer, bottomInset = false }: {
  children: ReactNode; scroll?: boolean; pad?: boolean; footer?: ReactNode; bottomInset?: boolean;
}) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: pad ? space.lg : 0, paddingTop: pad ? space.lg : 0, paddingBottom: 48, gap: space.lg }}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, padding: pad ? space.lg : 0 }}>{children}</View>
  );
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {body}
      {footer ? <View style={{ padding: space.lg, paddingBottom: space.lg + (bottomInset ? ins.bottom : 0), backgroundColor: t.bg }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Large title for tab roots (tabs hide the native header). */
export function Title({ children, right }: { children: string; right?: ReactNode }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: ins.top + space.sm }}>
      <Text style={{ fontSize: 30, fontWeight: '800', color: t.text, letterSpacing: -0.5 }}>{children}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>{right}</View>
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const t = useTheme();
  const s = [{ backgroundColor: t.card, borderRadius: radius, padding: space.lg, borderWidth: t.dark ? 0 : StyleSheet.hairlineWidth, borderColor: t.line }, style];
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => [...s, pressed && { opacity: 0.85 }]}>{children}</Pressable> : <View style={s}>{children}</View>;
}

export function H({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md }}>
      <Text style={{ fontSize: 17, fontWeight: '700', color: t.text }}>{children}</Text>
      {right}
    </View>
  );
}
export function Sub({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[{ color: t.sub, fontSize: 13, lineHeight: 18 }, style]}>{children}</Text>;
}
export function Body({ children, bold, style }: { children: ReactNode; bold?: boolean; style?: object }) {
  const t = useTheme();
  return <Text style={[{ color: t.text, fontSize: 15, fontWeight: bold ? '600' : '400', lineHeight: 21 }, style]}>{children}</Text>;
}

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'ghost' | 'danger'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.primary : kind === 'danger' ? t.red : kind === 'soft' ? t.cardAlt : 'transparent';
  const fg = kind === 'primary' || kind === 'danger' ? '#fff' : kind === 'soft' ? t.text : t.primary;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [{
        backgroundColor: bg, borderRadius: 16, paddingVertical: 15, paddingHorizontal: 20, flexDirection: 'row', gap: 8,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
      }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, color, size = 22, label }: { icon: IconName; onPress: () => void; color?: string; size?: number; label?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityLabel={label ?? icon} hitSlop={8} onPress={onPress}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={size} color={color ?? t.text} />
    </Pressable>
  );
}

export function Field({ label, suffix, ...p }: TextInputProps & { label?: string; suffix?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6, flexGrow: 1, flexShrink: 1 }}>
      {label ? <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600' }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.input, borderRadius: 14, paddingHorizontal: 14 }}>
        <TextInput
          placeholderTextColor={t.sub}
          autoCapitalize="none"
          {...p}
          style={[{ flex: 1, color: t.text, fontSize: 16, paddingVertical: 13, minWidth: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null, p.style]}
        />
        {suffix ? <Text style={{ color: t.sub, marginLeft: 6 }}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Chip({ label, active, onPress, color, icon }: { label: string; active?: boolean; onPress: () => void; color?: string; icon?: IconName }) {
  const t = useTheme();
  const c = color ?? t.primary;
  return (
    <Pressable onPress={onPress} style={{
      flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999,
      backgroundColor: active ? c : t.cardAlt,
    }}>
      {icon ? <Ionicons name={icon} size={15} color={active ? '#fff' : t.sub} /> : null}
      <Text style={{ color: active ? '#fff' : t.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}
export function ChipRow({ children }: { children: ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: 2 }}>{children}</ScrollView>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.cardAlt, borderRadius: 14, padding: 4 }}>
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} style={{ flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center', backgroundColor: value === o.key ? t.card : 'transparent' }}>
          <Text style={{ color: value === o.key ? t.text : t.sub, fontWeight: '700', fontSize: 14 }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Row({ icon, title, sub, right, onPress, color, left }: { icon?: IconName; title: string; sub?: string; right?: ReactNode; onPress?: () => void; color?: string; left?: ReactNode }) {
  const t = useTheme();
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 12 }}>
      {left ?? null}
      {icon ? (
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: (color ?? t.primary) + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={19} color={color ?? t.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={{ color: t.sub, fontSize: 12.5, marginTop: 1 }} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={t.sub} /> : null)}
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{inner}</Pressable> : inner;
}
export const Divider = () => { const t = useTheme(); return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.line }} />; };

export function Empty({ icon, text }: { icon: IconName; text: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 10, padding: space.xl }}>
      <Ionicons name={icon} size={36} color={t.sub} />
      <Text style={{ color: t.sub, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}
export const Spinner = () => { const t = useTheme(); return <ActivityIndicator color={t.primary} style={{ padding: space.xl }} />; };
export function ErrorText({ children }: { children?: string }) {
  const t = useTheme();
  return children ? <Text style={{ color: t.red, fontSize: 14 }}>{children}</Text> : null;
}

/** Horizontal slider that works on native and web via the responder system. */
export function Slider({ value, onChange, min = 0, max = 100, color }: { value: number; onChange: (v: number) => void; min?: number; max?: number; color?: string }) {
  const t = useTheme();
  const w = useRef(1);
  const set = (e: GestureResponderEvent) => {
    const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / w.current));
    onChange(Math.round(min + r * (max - min)));
  };
  const frac = (value - min) / (max - min);
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => { w.current = e.nativeEvent.layout.width || 1; }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={set}
      onResponderMove={set}
      style={{ height: 36, justifyContent: 'center' }}
    >
      <View pointerEvents="none" style={{ height: 8, borderRadius: 4, backgroundColor: t.track }}>
        <View style={{ width: `${frac * 100}%`, height: 8, borderRadius: 4, backgroundColor: color ?? t.primary }} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: `${frac * 100}%`, marginLeft: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', borderWidth: 3, borderColor: color ?? t.primary }} />
    </View>
  );
}

/** Centered dialog shell used by Menu and Prompt. */
function Dialog({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: space.xl }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: t.card, borderRadius: radius, padding: space.lg, gap: space.sm }}>{children}</Pressable>
      </Pressable>
    </Modal>
  );
}

/** Action list in a dialog; works the same on native and web. */
export function Menu({ visible, title, items, onClose }: { visible: boolean; title?: string; items: { label: string; icon: IconName; onPress: () => void; hidden?: boolean }[]; onClose: () => void }) {
  return (
    <Dialog visible={visible} onClose={onClose}>
      {title ? <H>{title}</H> : null}
      {items.filter((i) => !i.hidden).map((i) => <Row key={i.label} icon={i.icon} title={i.label} onPress={() => { onClose(); i.onPress(); }} />)}
    </Dialog>
  );
}

/** Single text/number input dialog (Alert.prompt is iOS-only). */
export function Prompt({ visible, title, initial = '', keyboardType, submitLabel, onSubmit, onClose }: {
  visible: boolean; title: string; initial?: string; keyboardType?: TextInputProps['keyboardType']; submitLabel: string; onSubmit: (v: string) => void; onClose: () => void;
}) {
  const [v, setV] = useState(initial);
  useEffect(() => { if (visible) setV(initial); }, [visible, initial]);
  return (
    <Dialog visible={visible} onClose={onClose}>
      <H>{title}</H>
      <Field value={v} onChangeText={setV} keyboardType={keyboardType} autoCapitalize="sentences" autoFocus onSubmitEditing={() => v.trim() && (onClose(), onSubmit(v))} />
      <Button title={submitLabel} disabled={!v.trim()} onPress={() => { onClose(); onSubmit(v); }} />
    </Dialog>
  );
}

/** - value + control with a label produced by the caller. */
export function Stepper({ label, onMinus, onPlus }: { label: string; onMinus: () => void; onPlus: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <IconBtn icon="remove" size={18} onPress={onMinus} />
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', minWidth: 54, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{label}</Text>
      <IconBtn icon="add" size={18} onPress={onPlus} />
    </View>
  );
}

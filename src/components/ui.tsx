import { NavigationRouteContext } from '@react-navigation/native';
import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import { InputAccessoryView, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { Palette, space, TAP, useTheme } from '../theme';

/** The iPhone number keyboards have no Done key, so numeric fields get a Done bar above the keyboard. */
export const DONE_BAR_ID = 'doneBar';
export const doneBarProps = Platform.OS === 'ios' ? { inputAccessoryViewID: DONE_BAR_ID } : {};

function DoneBar() {
  const { c } = useTheme();
  const { t } = useI18n();
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={DONE_BAR_ID}>
      <View style={{ backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, alignItems: 'flex-end' }}>
        <Pressable accessibilityRole="button" onPress={Keyboard.dismiss} style={{ minHeight: 44, minWidth: 80, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: c.accent }}>{t('common.done')}</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

export function useIsTablet() {
  const { width } = useWindowDimensions();
  return width >= 768;
}

function makeStyles(c: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { padding: space.lg, paddingBottom: 48, gap: space.md },
    scrollTablet: { alignSelf: 'center', width: '100%', maxWidth: 900, padding: space.xl },
    card: { backgroundColor: c.card, borderRadius: 20, padding: space.lg, borderWidth: 1, borderColor: c.line, gap: space.sm },
    h1: { fontSize: 28, fontWeight: '800', color: c.text, letterSpacing: -0.5 },
    h2: { fontSize: 17, fontWeight: '700', color: c.text },
    body: { fontSize: 16, color: c.text, lineHeight: 22 },
    label: { fontSize: 13, fontWeight: '600', color: c.muted, marginBottom: space.xs },
    eyebrow: { fontSize: 12, fontWeight: '800', color: c.muted, letterSpacing: 1.6, textTransform: 'uppercase' },
    input: { minHeight: TAP, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: space.md, fontSize: 18, color: c.text, backgroundColor: c.cardAlt },
    button: { minHeight: TAP, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
    buttonText: { fontSize: 15, fontWeight: '800', letterSpacing: 0.8 },
    chip: { minHeight: 44, paddingHorizontal: space.md, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center' },
    chipText: { fontSize: 15, fontWeight: '600', color: c.text },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  });
}

export function useStyles() {
  const { c } = useTheme();
  return useMemo(() => makeStyles(c), [c]);
}

/** Stack screens that show a native header. That header already clears the status bar. */
const SCREENS_WITH_HEADER = ['Round', 'RoundReview', 'Session', 'Drill', 'AddCourse'];

/**
 * Scrollable screen that centers a max-width column on tablets. Screens with a native header
 * get their top inset from that header. Tab screens and onboarding have none, so they pad for
 * the status bar themselves, which also means a new tab needs no change here.
 */
const ScrollTopContext = createContext<() => void>(() => {});
/** Returns a function that scrolls the surrounding `Screen` back to the top. */
export const useScrollToTop = () => useContext(ScrollTopContext);
const ScrollViewContext = createContext<(view: any) => void>(() => {}); // eslint-disable-line @typescript-eslint/no-explicit-any
/** Returns a function that scrolls the surrounding `Screen` so the given view (a ref's current) is at the top. */
export const useScrollToView = () => useContext(ScrollViewContext);

/** Scroll helpers of a `Screen`, for the screen component that renders it (hooks cannot reach up to a parent's provider). */
export interface ScrollApi {
  toTop: () => void;
  toView: (view: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export function Screen({ children, scrollApi }: { children: React.ReactNode; scrollApi?: React.MutableRefObject<ScrollApi | null> }) {
  const scrollRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const toTop = React.useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), []);
  const toView = React.useCallback((view: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      const inner = scrollRef.current?.getInnerViewRef?.();
      if (view && inner) view.measureLayout(inner, (_x: number, y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }), () => {});
    } catch { /* scrolling is a convenience only */ }
  }, []);
  if (scrollApi) scrollApi.current = { toTop, toView };
  const tablet = useIsTablet();
  const styles = useStyles();
  const route = useContext(NavigationRouteContext);
  const needsTopInset = !route || !SCREENS_WITH_HEADER.includes(route.name);
  return (
    <SafeAreaView style={styles.safe} edges={needsTopInset ? ['top', 'left', 'right'] : ['left', 'right']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scroll, tablet && styles.scrollTablet]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
      >
        <ScrollTopContext.Provider value={toTop}><ScrollViewContext.Provider value={toView}>{children}</ScrollViewContext.Provider></ScrollTopContext.Provider>
      </ScrollView>
      <DoneBar />
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={useStyles().h1}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={useStyles().h2}>{children}</Text>;
}
/** Small uppercase label, used above headings and on stat cards. */
export function Eyebrow({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  const { c } = useTheme();
  return <Text style={[useStyles().eyebrow, accent && { color: c.accent }]}>{children}</Text>;
}
export function Body({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: object }) {
  const { c } = useTheme();
  return <Text style={[useStyles().body, muted && { color: c.muted }, style]}>{children}</Text>;
}

export function Button({
  label, onPress, variant = 'primary', disabled, flex, compact,
}: { label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; flex?: boolean; compact?: boolean }) {
  const { c } = useTheme();
  const styles = useStyles();
  const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.bad : 'transparent';
  const fg = variant === 'primary' ? c.onPrimary : variant === 'danger' ? '#FFFFFF' : c.accent;
  const border = variant === 'secondary' ? c.accent : bg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        flex && { flex: 1 },
        compact && { height: 46, minHeight: 46, paddingVertical: 0, paddingHorizontal: 6 },
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      <Text
        numberOfLines={compact ? 1 : undefined}
        adjustsFontSizeToFit={compact}
        minimumFontScale={0.8}
        style={[styles.buttonText, compact && { fontSize: 15, letterSpacing: 0, textAlign: 'center' }, { color: fg }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: c.primary, borderColor: c.primary }]}
    >
      <Text style={[styles.chipText, selected && { color: c.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={useStyles().chipRow}>{children}</View>;
}

export function Field({
  label, value, onChangeText, keyboardType, placeholder,
}: { label: string; value: string; onChangeText: (t: string) => void; keyboardType?: 'default' | 'numeric' | 'decimal-pad'; placeholder?: string }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        style={styles.input}
        {...(keyboardType && keyboardType !== 'default' ? doneBarProps : {})}
      />
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md }, style]}>{children}</View>;
}

export function SgValue({ value, size = 18 }: { value: number; size?: number }) {
  const { c } = useTheme();
  const color = value > 0.05 ? c.good : value < -0.05 ? c.bad : c.muted;
  return <Text style={{ color, fontWeight: '800', fontSize: size }}>{value > 0 ? '+' : ''}{value.toFixed(2)}</Text>;
}

/** Compact metric tile for the dashboard: label, big value, small footnote. */
export function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.card, { flexGrow: 1, flexBasis: '45%', gap: 4, padding: space.md }]}>
      <Eyebrow>{label}</Eyebrow>
      <Text style={{ fontSize: 30, fontWeight: '800', color: c.text, letterSpacing: -0.5 }}>{value}</Text>
      <Text style={{ fontSize: 12, color: c.muted }}>{note}</Text>
    </View>
  );
}

export interface SelectOption {
  key: string;
  label: string;
}

/** Drop-down: a field that opens a list to choose from, with an optional search box. */
export function Select({
  label, valueLabel, placeholder, options, selectedKey, onSelect, searchable, searchPlaceholder, emptyText, closeLabel,
}: {
  label?: string;
  valueLabel?: string;
  placeholder: string;
  options: SelectOption[];
  selectedKey?: string | null;
  onSelect: (key: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText: string;
  closeLabel: string;
}) {
  const { c } = useTheme();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
  return (
    <View style={{ marginBottom: space.md }}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${valueLabel ?? placeholder}` : valueLabel ?? placeholder}
        onPress={() => { setQ(''); setOpen(true); }}
        style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }]}
      >
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 18, color: valueLabel ? c.text : c.muted }}>{valueLabel ?? placeholder}</Text>
        <Text style={{ fontSize: 16, color: c.muted }}>{'\u25be'}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: c.line, maxHeight: '80%', padding: space.lg, paddingBottom: 36, gap: space.sm }}
          >
            {!!label && <Text style={{ fontSize: 17, fontWeight: '800', color: c.text }}>{label}</Text>}
            {searchable && (
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={searchPlaceholder}
                placeholderTextColor={c.muted}
                autoCorrect={false}
                style={styles.input}
              />
            )}
            <ScrollView keyboardShouldPersistTaps="handled">
              {shown.map((o) => {
                const on = o.key === selectedKey;
                return (
                  <Pressable
                    key={o.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => { onSelect(o.key); setOpen(false); }}
                    style={{ minHeight: TAP, justifyContent: 'center', paddingHorizontal: space.sm, borderRadius: 12, backgroundColor: on ? c.cardAlt : 'transparent' }}
                  >
                    <Text style={{ fontSize: 17, fontWeight: on ? '800' : '500', color: on ? c.accent : c.text }}>{o.label}</Text>
                  </Pressable>
                );
              })}
              {shown.length === 0 && <Text style={{ color: c.muted, padding: space.md }}>{emptyText}</Text>}
            </ScrollView>
            <Button label={closeLabel} variant="secondary" onPress={() => setOpen(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

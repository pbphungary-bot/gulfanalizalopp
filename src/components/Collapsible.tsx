import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from './ui';
import { space, useTheme } from '../theme';

/** A golf tee as the open/close mark: a bare tee when closed, a ball on it when open. */
export function TeeMark({ open }: { open: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 26, height: 30, alignItems: 'center', justifyContent: 'flex-end' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {open && <View style={{ position: 'absolute', top: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: c.text, borderWidth: 1, borderColor: c.line }} />}
      <View style={{ width: 14, height: 5, borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: c.accent }} />
      <View style={{ width: 4, height: 12, backgroundColor: c.accent }} />
      <View style={{ width: 0, height: 0, borderLeftWidth: 2, borderRightWidth: 2, borderTopWidth: 5, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: c.accent }} />
    </View>
  );
}

/** A card that shows only its title and a one-line summary until tapped. */
export function Collapsible({ title, summary, children }: { title: string; summary?: string; children: React.ReactNode }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ paddingVertical: space.sm, gap: 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={summary ? `${title}. ${summary}` : title}
        onPress={() => setOpen((o) => !o)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40 }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>{title}</Text>
          {summary ? <Text style={{ color: c.muted, fontSize: 13, marginTop: 2 }}>{summary}</Text> : null}
        </View>
        <Text style={{ color: c.accent, fontSize: 20, fontWeight: '800' }}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open && <View style={{ gap: space.sm, marginTop: space.sm }}>{children}</View>}
    </Card>
  );
}

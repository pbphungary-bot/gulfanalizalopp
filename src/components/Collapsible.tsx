import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from './ui';
import { space, useTheme } from '../theme';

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

import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Card } from './ui';
import { space, useTheme } from '../theme';

/**
 * A striped bamboo golf tee (assets/tee.png, drawn by tools/assets/make_tee.py) as the open/close mark.
 * Closed: it lies at an angle, like the ones in a pack. Open: it stands upright with a ball on the cup.
 */
export function TeeMark({ open }: { open: boolean }) {
  const { c } = useTheme();
  const L = 46;
  const T = 14;
  return (
    <View style={{ width: 44, height: 60 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {open && <View style={{ position: 'absolute', top: 0, left: 16, width: 12, height: 12, borderRadius: 6, backgroundColor: c.text, borderWidth: 1, borderColor: c.line }} />}
      <Image
        source={require('../../assets/tee.png')}
        resizeMode="contain"
        style={{ position: 'absolute', left: (44 - L) / 2, top: (open ? 36 : 30) - T / 2, width: L, height: T, transform: [{ rotate: open ? '-90deg' : '-28deg' }] }}
      />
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
        <TeeMark open={open} />
      </Pressable>
      {open && <View style={{ gap: space.sm, marginTop: space.sm }}>{children}</View>}
    </Card>
  );
}

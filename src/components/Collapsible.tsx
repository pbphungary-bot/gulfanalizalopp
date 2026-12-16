import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from './ui';
import { space, useTheme } from '../theme';

const WOOD = '#E2BE82';
const STRIPE_RED = '#C8102E';
const STRIPE_BLACK = '#141414';
/** Widths of the flared cup, top to bottom: a wide flat top that narrows smoothly into the shaft (not a dome). */
const CUP = Array.from({ length: 20 }, (_, k) => 5 + 17 * Math.pow(1 - k / 19, 2));

/**
 * A striped bamboo golf tee as the open/close mark. Closed: the tee lies on its side, like the ones in a pack.
 * Open: it stands upright with a ball resting on the cup.
 */
export function TeeMark({ open }: { open: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ alignItems: 'center', transform: [{ rotate: open ? '0deg' : '70deg' }] }}>
        {open && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.text, borderWidth: 1, borderColor: c.line, marginBottom: -3, zIndex: 1 }} />}
        {CUP.map((w, k) => <View key={k} style={{ width: w, height: 0.5, backgroundColor: WOOD }} />)}
        <View style={{ width: 5, height: 14, backgroundColor: WOOD, justifyContent: 'space-around' }}>
          <View style={{ height: 3, backgroundColor: STRIPE_RED }} />
          <View style={{ height: 3, backgroundColor: STRIPE_BLACK }} />
          <View style={{ height: 3, backgroundColor: STRIPE_RED }} />
        </View>
        <View style={{ width: 0, height: 0, borderLeftWidth: 2.5, borderRightWidth: 2.5, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: WOOD }} />
      </View>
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

import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from './ui';
import { space, useTheme } from '../theme';

const WOOD = '#E2BE82';
const WOOD_DARK = '#C99F5E';
const STRIPE_RED = '#C8102E';
const STRIPE_BLACK = '#141414';

/**
 * A striped bamboo golf tee as the open/close mark. Closed: the tee lies on its side, like the ones in a pack.
 * Open: it stands upright with a ball on it.
 */
export function TeeMark({ open }: { open: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ width: 22, height: 34, alignItems: 'center', justifyContent: 'flex-end', transform: [{ rotate: open ? '0deg' : '70deg' }] }}>
        {open && <View style={{ position: 'absolute', top: -2, width: 13, height: 13, borderRadius: 7, backgroundColor: c.text, borderWidth: 1, borderColor: c.line }} />}
        <View style={{ width: 20, height: 7, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: WOOD, borderWidth: 1, borderColor: WOOD_DARK }} />
        <View style={{ width: 6, height: 17, backgroundColor: WOOD, justifyContent: 'space-around', alignItems: 'stretch' }}>
          <View style={{ height: 3, backgroundColor: STRIPE_RED }} />
          <View style={{ height: 3, backgroundColor: STRIPE_BLACK }} />
          <View style={{ height: 3, backgroundColor: STRIPE_RED }} />
        </View>
        <View style={{ width: 0, height: 0, borderLeftWidth: 3, borderRightWidth: 3, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: WOOD }} />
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

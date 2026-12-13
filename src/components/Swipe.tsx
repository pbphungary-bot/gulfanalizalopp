import React, { useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Pressable } from 'react-native';
import { space, useTheme } from '../theme';

const ACTION_W = 96;

/**
 * A row that slides left to show a delete button. Built on a horizontal ScrollView, so it needs no gesture library.
 * The row snaps back after the button is pressed, so a cancelled confirm leaves it closed.
 */
export function SwipeDeleteRow({ children, label, onDelete }: { children: React.ReactNode; label: string; onDelete: () => void }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const ref = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ borderRadius: 16, overflow: 'hidden' }}>
      {w > 0 && (
        <ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToOffsets={[0, ACTION_W]}
          decelerationRate="fast"
          bounces={false}
          nestedScrollEnabled
        >
          <View style={{ width: w }}>{children}</View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => { ref.current?.scrollTo({ x: 0, animated: true }); onDelete(); }}
            style={{ width: ACTION_W, backgroundColor: c.bad, alignItems: 'center', justifyContent: 'center', marginVertical: space.xs, borderRadius: 16 }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>{label}</Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

/** Cards side by side that snap into place when swiped, e.g. rounds in progress. */
export function SwipeCards({ children, onIndex }: { children: React.ReactNode[]; onIndex?: (i: number) => void }) {
  const [w, setW] = useState(0);
  const many = React.Children.count(children) > 1;
  const cardW = many ? Math.max(0, w - space.xl) : w;
  const gap = space.sm;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + gap}
          decelerationRate="fast"
          contentContainerStyle={{ gap }}
          onMomentumScrollEnd={(e) => onIndex?.(Math.round(e.nativeEvent.contentOffset.x / (cardW + gap)))}
          nestedScrollEnabled
        >
          {React.Children.map(children, (ch) => <View style={{ width: cardW }}>{ch}</View>)}
        </ScrollView>
      )}
    </View>
  );
}

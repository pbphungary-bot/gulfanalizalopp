import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

export interface BoardCell {
  label: string;
  value: string;
  /** Under par: painted red, like the hand-hung boards at the majors */
  red?: boolean;
}

const PAINT = '#141414';
const RED = '#C8102E';
const BOARD = '#F3EFE3';
const FRAME = '#0B4F32';
const FONT = Platform.select({ ios: 'Georgia', default: 'serif' });

/**
 * An old-school manually operated scoreboard: painted numerals in ruled cells on an off-white board
 * with a dark green frame. Fixed colours on purpose (it is a physical-looking object, same in dark and light mode).
 */
export interface BoardHole {
  n: number;
  score?: number;
  par: number | null;
  selected: boolean;
  onPress: () => void;
  label: string;
}

/** One hole column: the hole number on a small header cell, the painted score under it. */
function HoleCell({ h, last }: { h: BoardHole; last: boolean }) {
  const under = h.score !== undefined && h.par !== null && h.score < h.par;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${h.label}${h.score !== undefined ? `: ${h.score}` : ''}`}
      onPress={h.onPress}
      style={{ flex: 1, borderRightWidth: last ? 0 : 2, borderColor: PAINT }}
    >
      <View style={{ backgroundColor: h.selected ? FRAME : 'transparent', alignItems: 'center', paddingVertical: 2, borderBottomWidth: 2, borderColor: PAINT }}>
        <Text style={{ color: h.selected ? BOARD : PAINT, fontFamily: FONT, fontWeight: '900', fontSize: 12 }}>{h.n}</Text>
      </View>
      <View style={{ alignItems: 'center', paddingVertical: 4, minHeight: 36, justifyContent: 'center' }}>
        <Text style={{ color: under ? RED : PAINT, fontFamily: FONT, fontWeight: '900', fontSize: 22 }}>{h.score === undefined ? '' : h.score}</Text>
      </View>
    </Pressable>
  );
}

export function Scoreboard({ top, bottom, holes }: { top: BoardCell[]; bottom: BoardCell[]; holes?: BoardHole[] }) {
  const perRow = 9;
  const holeRows: BoardHole[][] = [];
  if (holes) for (let i = 0; i < holes.length; i += perRow) holeRows.push(holes.slice(i, i + perRow));
  const cell = (x: BoardCell, big: boolean, last: boolean) => (
    <View
      key={x.label}
      style={{ flex: 1, alignItems: 'center', paddingVertical: big ? 6 : 4, borderRightWidth: last ? 0 : 2, borderColor: PAINT }}
      accessibilityLabel={`${x.label}: ${x.value}`}
    >
      <Text style={{ color: PAINT, fontFamily: FONT, fontWeight: '900', fontSize: big ? 13 : 11, letterSpacing: 1 }}>{x.label}</Text>
      <Text style={{ color: x.red ? RED : PAINT, fontFamily: FONT, fontWeight: '900', fontSize: big ? 44 : 22, lineHeight: big ? 50 : 28 }}>{x.value}</Text>
    </View>
  );
  const rowOf = (cells: BoardCell[], big: boolean, first: boolean) => (
    <View style={{ flexDirection: 'row', borderTopWidth: first ? 0 : 2, borderColor: PAINT }}>
      {cells.map((x, i) => cell(x, big, i === cells.length - 1))}
    </View>
  );
  return (
    <View style={{ backgroundColor: FRAME, borderRadius: 10, padding: 6, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}>
      <View style={{ backgroundColor: BOARD, borderWidth: 2, borderColor: PAINT }}>
        {rowOf(top, true, true)}
        {rowOf(bottom, false, false)}
        {holeRows.map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row', borderTopWidth: 2, borderColor: PAINT }}>
            {row.map((h, i) => <HoleCell key={h.n} h={h} last={i === row.length - 1 && row.length === perRow} />)}
            {row.length < perRow && Array.from({ length: perRow - row.length }, (_, k) => <View key={`pad${k}`} style={{ flex: 1 }} />)}
          </View>
        ))}
      </View>
    </View>
  );
}

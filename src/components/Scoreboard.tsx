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
// Times New Roman has lining figures; Georgia's old-style figures (3, 4, 5 drop below the line) made numbers look off-centre.
const FONT = Platform.select({ ios: 'Times New Roman', default: 'serif' });
const NUMS = ['lining-nums', 'tabular-nums'] as const;

/**
 * An old-school manually operated scoreboard: painted numerals in ruled cells on an off-white board
 * with a dark green frame. Fixed colours on purpose (it is a physical-looking object, same in dark and light mode).
 */
export interface BoardHole {
  n: number;
  score?: number;
  par: number | null;
  selected: boolean;
  /** Tapping the score cell opens this hole */
  onPress: () => void;
  label: string;
}

export interface BoardRowLabels {
  hole: string;
  par: string;
  score: string;
}

const LABEL_W = 44;

/** Marks like the majors' scorecards: circle under par (double for eagle), square over (double for double bogey or worse). The number sits in the middle of the mark. */
function ScoreMark({ score, par, under }: { score: number; par: number | null; under: boolean }) {
  const d = par === null ? 0 : score - par;
  const col = d < 0 ? RED : PAINT;
  const ring = (inset: number) => (
    <View style={{ position: 'absolute', top: inset, left: inset, right: inset, bottom: inset, borderWidth: 1.5, borderColor: col, borderRadius: d < 0 ? 16 : 2 }} />
  );
  return (
    <View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
      {d !== 0 && ring(0)}
      {(d <= -2 || d >= 2) && ring(2.5)}
      <Text style={{ color: under ? RED : PAINT, fontFamily: FONT, fontVariant: [...NUMS], fontWeight: '900', fontSize: score >= 10 ? 17 : 22, lineHeight: 26, textAlign: 'center', includeFontPadding: false }}>{score}</Text>
    </View>
  );
}

function RowLabel({ text }: { text: string }) {
  return (
    <View style={{ width: LABEL_W, justifyContent: 'center', paddingLeft: 4, borderRightWidth: 2, borderColor: PAINT }}>
      <Text numberOfLines={1} style={{ color: PAINT, fontFamily: FONT, fontVariant: [...NUMS], fontWeight: '900', fontSize: 9 }}>{text}</Text>
    </View>
  );
}

/** Hole numbers, par and painted scores in the layout of a major's scorecard: three ruled rows per nine holes. */
function HoleBlock({ row, perRow, labels }: { row: BoardHole[]; perRow: number; labels: BoardRowLabels }) {
  const pad = (kind: string) => Array.from({ length: perRow - row.length }, (_, k) => <View key={`${kind}${k}`} style={{ flex: 1 }} />);
  const line = (children: React.ReactNode, first = false) => (
    <View style={{ flexDirection: 'row', borderTopWidth: first ? 0 : 2, borderColor: PAINT }}>{children}</View>
  );
  const cellBorder = (i: number) => ({ borderRightWidth: i === perRow - 1 ? 0 : 1, borderColor: PAINT });
  return (
    <View style={{ borderTopWidth: 2, borderColor: PAINT }}>
      {line(
        <>
          <RowLabel text={labels.hole} />
          {row.map((h, i) => (
            <View key={h.n} style={[{ flex: 1, alignItems: 'center', paddingVertical: 3, backgroundColor: h.selected ? FRAME : 'transparent' }, cellBorder(i)]}>
              <Text style={{ color: h.selected ? BOARD : PAINT, fontFamily: FONT, fontVariant: [...NUMS], fontWeight: '900', fontSize: 13 }}>{h.n}</Text>
            </View>
          ))}
          {pad('h')}
        </>,
        true,
      )}
      {line(
        <>
          <RowLabel text={labels.par} />
          {row.map((h, i) => (
            <View key={h.n} style={[{ flex: 1, alignItems: 'center', paddingVertical: 3, backgroundColor: h.selected ? 'rgba(11,79,50,0.38)' : 'transparent' }, cellBorder(i)]}>
              <Text style={{ color: PAINT, fontFamily: FONT, fontVariant: [...NUMS], fontWeight: '700', fontSize: 13 }}>{h.par ?? ''}</Text>
            </View>
          ))}
          {pad('p')}
        </>,
      )}
      {line(
        <>
          <RowLabel text={labels.score} />
          {row.map((h, i) => {
            const under = h.score !== undefined && h.par !== null && h.score < h.par;
            return (
              <Pressable
                key={h.n}
                accessibilityRole="button"
                accessibilityLabel={`${h.label}${h.score !== undefined ? `: ${h.score}` : ''}`}
                onPress={h.onPress}
                style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 46, borderBottomWidth: 0 }, cellBorder(i), h.selected ? { backgroundColor: 'rgba(11,79,50,0.12)' } : null]}
              >
                {h.score !== undefined && <ScoreMark score={h.score} par={h.par} under={under} />}
              </Pressable>
            );
          })}
          {pad('s')}
        </>,
      )}
    </View>
  );
}

export function Scoreboard({ top, bottom, holes, rowLabels }: { top: BoardCell[]; bottom: BoardCell[]; holes?: BoardHole[]; rowLabels: BoardRowLabels }) {
  const perRow = 9;
  const holeRows: BoardHole[][] = [];
  if (holes) for (let i = 0; i < holes.length; i += perRow) holeRows.push(holes.slice(i, i + perRow));
  const cell = (x: BoardCell, big: boolean, last: boolean) => (
    <View
      key={x.label}
      style={{ flex: 1, alignItems: 'center', paddingVertical: big ? 6 : 2, borderRightWidth: last ? 0 : 2, borderColor: PAINT }}
      accessibilityLabel={`${x.label}: ${x.value}`}
    >
      <Text style={{ color: PAINT, fontFamily: FONT, fontVariant: [...NUMS], fontWeight: '900', fontSize: big ? 13 : 9, letterSpacing: big ? 1 : 0.5 }}>{x.label}</Text>
      <Text style={{ color: x.red ? RED : PAINT, fontFamily: FONT, fontVariant: [...NUMS], fontWeight: '900', fontSize: big ? 44 : 15, lineHeight: big ? 50 : 18 }}>{x.value}</Text>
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
        {holeRows.map((row, ri) => <HoleBlock key={ri} row={row} perRow={perRow} labels={rowLabels} />)}
      </View>
    </View>
  );
}

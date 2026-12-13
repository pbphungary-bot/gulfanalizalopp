import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, Field, H2, Row } from '../components/ui';
import { addRangeShots } from '../db/range';
import { DISTANCE_CLUBS } from '../domain/clubs';
import { parseNumber } from '../domain/importer';
import type { RangeShot } from '../domain/range';
import { KMH_PER_MPH } from '../domain/units';
import { useI18n } from '../i18n';

const num = (s: string): number | null => {
  const n = parseNumber(s);
  return Number.isNaN(n) ? null : n;
};

/** Fast manual entry: club and group stay selected between shots, only the numbers are typed. */
export function RangeEntry({ sessionId, onSaved }: { sessionId: number; onSaved: () => void }) {
  const { t, system, unitLong, unitSpeed, parseLen, lenNum } = useI18n();
  const [club, setClub] = useState('7i');
  const [group, setGroup] = useState('');
  const [carry, setCarry] = useState('');
  const [side, setSide] = useState('');
  const [sideDir, setSideDir] = useState<'L' | 'R'>('R');
  const [more, setMore] = useState(false);
  const [v, setV] = useState({ clubSpeed: '', ballSpeed: '', path: '', face: '', backspin: '', launch: '' });
  const [count, setCount] = useState(0);

  const save = async () => {
    const c = num(carry);
    const carryM = c === null ? NaN : parseLen(carry);
    if (c === null || Number.isNaN(carryM) || carryM < 8 || carryM > 400) {
      Alert.alert(t('cd.errCarryTitle'), t('cd.errCarryBody', { unit: unitLong, lo: Math.round(lenNum(8)), hi: Math.round(lenNum(400)) }));
      return;
    }
    const sd = num(side);
    const speed = (s: string) => { const n = num(s); return n === null ? null : system === 'imperial' ? n * KMH_PER_MPH : n; };
    const shot: RangeShot = {
      club, group: group.trim(), carryM,
      totalM: null,
      sideM: sd === null ? null : (sideDir === 'L' ? -1 : 1) * Math.abs(parseLen(side)),
      clubSpeedKmh: speed(v.clubSpeed), ballSpeedKmh: speed(v.ballSpeed), smash: null,
      pathDeg: num(v.path), faceDeg: num(v.face), backspin: num(v.backspin), sidespin: null, launchDeg: num(v.launch),
      excluded: false,
    };
    await addRangeShots(sessionId, [shot]);
    setCarry(''); setSide(''); setV({ clubSpeed: '', ballSpeed: '', path: '', face: '', backspin: '', launch: '' });
    setCount((n) => n + 1);
    onSaved();
  };

  return (
    <Card>
      <H2>{t('rg.entryTitle')}</H2>
      <ChipRow>
        {DISTANCE_CLUBS.map((c) => <Chip key={c} label={c} selected={club === c} onPress={() => setClub(c)} />)}
      </ChipRow>
      <Field label={t('rg.groupLabel')} value={group} onChangeText={setGroup} placeholder={t('rg.groupPlaceholder')} />
      <Field label={t('rg.carryIn', { unit: unitLong })} value={carry} onChangeText={setCarry} keyboardType="decimal-pad" />
      <Row>
        <Chip label={t('rg.left')} selected={sideDir === 'L'} onPress={() => setSideDir('L')} />
        <Chip label={t('rg.right')} selected={sideDir === 'R'} onPress={() => setSideDir('R')} />
      </Row>
      <Field label={t('rg.sideIn', { unit: unitLong })} value={side} onChangeText={setSide} keyboardType="decimal-pad" />
      <Chip label={t(more ? 'rg.lessFields' : 'rg.moreFields')} selected={more} onPress={() => setMore(!more)} />
      {more && (
        <>
          <Field label={t('rg.clubSpeedIn', { unit: unitSpeed })} value={v.clubSpeed} onChangeText={(clubSpeed) => setV({ ...v, clubSpeed })} keyboardType="decimal-pad" />
          <Field label={t('rg.ballSpeedIn', { unit: unitSpeed })} value={v.ballSpeed} onChangeText={(ballSpeed) => setV({ ...v, ballSpeed })} keyboardType="decimal-pad" />
          <Field label={t('rg.pathIn')} value={v.path} onChangeText={(path) => setV({ ...v, path })} keyboardType="decimal-pad" />
          <Field label={t('rg.faceIn')} value={v.face} onChangeText={(face) => setV({ ...v, face })} keyboardType="decimal-pad" />
          <Field label={t('rg.backspinIn')} value={v.backspin} onChangeText={(backspin) => setV({ ...v, backspin })} keyboardType="numeric" />
          <Field label={t('rg.launchIn')} value={v.launch} onChangeText={(launch) => setV({ ...v, launch })} keyboardType="decimal-pad" />
        </>
      )}
      <Button label={t('rg.saveShot')} onPress={save} />
      {count > 0 && <Body muted>{t('rg.savedN', { n: count })}</Body>}
    </Card>
  );
}

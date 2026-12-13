import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, Field, H2 } from '../components/ui';
import { addRangeShots } from '../db/range';
import { isZip, parseDelimited, parseXlsxSheets, pickBestSheet, Sheet, toTable } from '../domain/importer';
import { DistUnit, RangeField, SideUnit, detectRangeMapping, detectRangeUnits, rangeShotsFromTable, SpeedUnit } from '../domain/range';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';

const MAX_BYTES = 8 * 1024 * 1024;
const SHOWN: RangeField[] = ['club', 'carry', 'total', 'side', 'clubSpeed', 'ballSpeed', 'smash', 'path', 'face', 'backspin', 'sidespin', 'launch'];

/** Read a launch-monitor CSV or Excel export into a range session. Units are chosen by the player, never assumed. */
export function RangeImport({ sessionId, onSaved }: { sessionId: number; onSaved: () => void }) {
  const { c } = useTheme();
  const { t, system } = useI18n();
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [fileName, setFileName] = useState('');
  const [dist, setDist] = useState<DistUnit | null>(null);
  const [side, setSide] = useState<SideUnit | null>(null);
  const [speed, setSpeed] = useState<SpeedUnit | null>(null);
  const [group, setGroup] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const table = useMemo(() => (sheets[sheetIdx] ? toTable(sheets[sheetIdx].rows) : null), [sheets, sheetIdx]);
  const mapping = useMemo(() => (table ? detectRangeMapping(table.headers) : {}), [table]);
  const detected = useMemo(() => (table ? detectRangeUnits(table, mapping) : { dist: null, side: null, speed: null }), [table, mapping]);
  const distUnit: DistUnit = dist ?? detected.dist ?? (system === 'metric' ? 'meters' : 'yards');
  const sideUnit: SideUnit = side ?? detected.side ?? distUnit;
  const speedUnit: SpeedUnit = speed ?? detected.speed ?? (system === 'metric' ? 'kmh' : 'mph');
  const result = useMemo(
    () => (table && mapping.club !== undefined && mapping.carry !== undefined ? rangeShotsFromTable(table, mapping, distUnit, speedUnit, group.trim(), sideUnit) : null),
    [table, mapping, distUnit, speedUnit, group, sideUnit],
  );

  const pick = async () => {
    setError(''); setMessage('');
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setBusy(true);
      if (/\.xls$/i.test(asset.name)) { setError(t('imp.xlsError')); return; }
      if (/\.pdf$/i.test(asset.name) || /\.(png|jpe?g|heic)$/i.test(asset.name)) { setError(t('rg.imgError')); return; }
      if (asset.size && asset.size > MAX_BYTES) { setError(t('imp.bigError')); return; }
      const file = new File(asset.uri);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const found: Sheet[] = isZip(bytes) ? parseXlsxSheets(bytes) : [{ name: asset.name, rows: parseDelimited(await file.text()) }];
      if (!found.some((s) => s.rows.length >= 2)) { setError(t('imp.emptyError')); return; }
      setFileName(asset.name); setSheets(found); setSheetIdx(pickBestSheet(found)); setDist(null); setSide(null); setSpeed(null);
    } catch (e) {
      setError(t('imp.readError'));
      console.warn('range import failed', e);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!result || !result.shots.length) return;
    setBusy(true);
    try {
      await addRangeShots(sessionId, result.shots);
      setMessage(t('rg.imported', { n: result.shots.length }));
      setSheets([]); setFileName('');
      onSaved();
    } catch (e) {
      setError(t('imp.saveError'));
      console.warn('range save failed', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <H2>{t('rg.importTitle')}</H2>
      <Body muted>{t('rg.importIntro')}</Body>
      <Button label={sheets.length ? t('imp.chooseOther') : t('imp.choose')} variant={sheets.length ? 'secondary' : 'primary'} onPress={pick} disabled={busy} />
      {!!error && <Text style={{ color: c.bad, fontSize: 14 }}>{error}</Text>}
      {!!message && <Text style={{ color: c.good, fontSize: 14 }}>{message}</Text>}
      {table && (
        <>
          <Body muted>{fileName}</Body>
          {sheets.length > 1 && (
            <ChipRow>
              {sheets.map((s, i) => <Chip key={i} label={s.name} selected={sheetIdx === i} onPress={() => { setSheetIdx(i); setDist(null); setSide(null); setSpeed(null); }} />)}
            </ChipRow>
          )}
          {result === null ? (
            <Text style={{ color: c.bad, fontSize: 14 }}>{t('rg.needCols')}</Text>
          ) : (
            <>
              <Body muted>{t('rg.found', { cols: SHOWN.filter((f) => mapping[f] !== undefined).map((f) => t(`rg.col.${f}`)).join(', ') })}</Body>
              <Body muted>{t('rg.units')}</Body>
              <ChipRow>
                <Chip label={t('imp.yards')} selected={distUnit === 'yards'} onPress={() => setDist('yards')} />
                <Chip label={t('imp.meters')} selected={distUnit === 'meters'} onPress={() => setDist('meters')} />
              </ChipRow>
              {mapping.side !== undefined && (
                <>
                  <Body muted>{t('rg.sideUnit')}</Body>
                  <ChipRow>
                    <Chip label={t('rg.feet')} selected={sideUnit === 'feet'} onPress={() => setSide('feet')} />
                    <Chip label={t('imp.yards')} selected={sideUnit === 'yards'} onPress={() => setSide('yards')} />
                    <Chip label={t('imp.meters')} selected={sideUnit === 'meters'} onPress={() => setSide('meters')} />
                  </ChipRow>
                </>
              )}
              <Body muted>{t('rg.speedUnit')}</Body>
              <ChipRow>
                <Chip label="mph" selected={speedUnit === 'mph'} onPress={() => setSpeed('mph')} />
                <Chip label="km/h" selected={speedUnit === 'kmh'} onPress={() => setSpeed('kmh')} />
              </ChipRow>
              {(detected.dist === null || (mapping.side !== undefined && detected.side === null)) && <Body muted style={{ fontSize: 12 }}>{t('rg.unitGuess')}</Body>}
              <Field label={t('rg.groupLabel')} value={group} onChangeText={setGroup} placeholder={t('rg.groupPlaceholder')} />
              <Body>{t('rg.preview', { used: result.shots.length, read: result.rowsRead, skipped: result.skipped })}</Body>
              {result.suspicious > 0 && <Text style={{ color: c.bad, fontSize: 14 }}>{t('rg.suspicious', { n: result.suspicious })}</Text>}
              <Button label={t('rg.saveImport', { n: result.shots.length })} onPress={save} disabled={busy || result.shots.length === 0} />
            </>
          )}
        </>
      )}
    </Card>
  );
}

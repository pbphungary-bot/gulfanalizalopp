import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, Field, H1, H2, Row, Screen } from '../components/ui';
import { addShot, deleteLastShotOfHole, getRound, holeScores, setHoleScore, setRoundState, shotsForRound } from '../db';
import { getCourse, getRoundPlan } from '../db/courses';
import type { Course, Tee } from '../domain/courses';
import { expectedStrokes } from '../domain/strokesGained';
import { SHOT_KINDS } from '../domain/greens';
import type { Lie, MissDir, Round, Shot, ShotKind } from '../domain/types';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { space, useTheme } from '../theme';

const CLUBS = ['Driver', '3W', '5W', 'Hybrid', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW', 'Putter'];
const END_LIES: Lie[] = ['fairway', 'firstcut', 'rough', 'fringe', 'sand', 'recovery', 'green'];
const MISS_DIRS: MissDir[] = ['left', 'right', 'short', 'long'];
const MAX_STROKES = 15;

const strokesOf = (shots: Shot[]) => shots.length + shots.reduce((a, s) => a + s.penalty, 0);

/** The hole the player most likely wants next: the first one without a score. */
const firstUnscored = (scores: Record<number, number>, holes: number) => {
  for (let h = 1; h <= holes; h++) if (scores[h] === undefined) return h;
  return holes;
};

/**
 * Score first: enter the strokes for each hole, then optionally add the shots of a hole
 * (for strokes gained). Entering shots keeps the hole score in step with them.
 */
export function RoundScreen() {
  const { c } = useTheme();
  const { t, num, len, short, unitLong, unitShort, parseLen, parseShort } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { params } = useRoute<RouteProp<RootStackParams, 'Round'>>();
  const [round, setRound] = useState<Round | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [hole, setHole] = useState(1);
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<{ course: Course; tee: Tee } | null>(null);
  const [showShots, setShowShots] = useState(false);

  const [par, setPar] = useState<3 | 4 | 5>(4);
  const [yardage, setYardage] = useState('');
  const [club, setClub] = useState('Driver');
  const [endLie, setEndLie] = useState<Lie>('fairway');
  const [endDist, setEndDist] = useState('');
  const [penalty, setPenalty] = useState(0);
  const [missDir, setMissDir] = useState<MissDir | null>(null);
  const [offline, setOffline] = useState('');
  const [kind, setKind] = useState<ShotKind | null>(null);

  const refresh = useCallback(async () => {
    const [r, s, stored] = await Promise.all([getRound(params.roundId), shotsForRound(params.roundId), holeScores(params.roundId)]);
    // Rounds from before hole scores existed: count the strokes of holes that were holed out.
    const merged = { ...stored };
    const byHole = new Map<number, Shot[]>();
    s.forEach((x) => byHole.set(x.hole, [...(byHole.get(x.hole) ?? []), x]));
    byHole.forEach((list, h) => {
      if (merged[h] === undefined && list.some((x) => x.endLie === 'holed')) merged[h] = strokesOf(list);
    });
    setRound(r);
    setShots(s);
    setScores(merged);
    return { r, merged };
  }, [params.roundId]);

  useEffect(() => {
    getRoundPlan(params.roundId)
      .then(async (p) => {
        const course = p ? await getCourse(p.courseId) : null;
        const tee = course?.tees.find((x) => x.id === p?.teeId);
        if (course && tee) setPlan({ course, tee });
      })
      .catch(() => {});
  }, [params.roundId]);

  useEffect(() => {
    refresh().then(({ r, merged }) => {
      if (r) setHole(firstUnscored(merged, r.holes));
      setReady(true);
    });
  }, [refresh]);

  const totalHoles = plan ? plan.course.holes.length : round?.holes ?? 18;
  const holeShots = shots.filter((s) => s.hole === hole);
  const last = holeShots[holeShots.length - 1];
  const holeDone = last?.endLie === 'holed';
  const planned = plan && hole <= plan.course.holes.length
    ? { par: plan.course.holes[hole - 1].par, si: plan.course.holes[hole - 1].si, length: plan.tee.lengths[hole - 1] }
    : null;
  const holePar = planned ? planned.par : holeShots[0]?.par ?? par;
  const shown = scores[hole] ?? holePar;

  // Collapse the shot details when moving to another hole.
  useEffect(() => { setShowShots(false); setEndDist(''); setPenalty(0); setMissDir(null); setOffline(''); setKind(null); setEndLie('fairway'); setClub(holePar === 3 ? '7i' : 'Driver'); }, [hole]); // eslint-disable-line react-hooks/exhaustive-deps

  const scoredHoles = Object.keys(scores).map(Number).filter((h) => h >= 1 && h <= totalHoles);
  const totalStrokes = scoredHoles.reduce((a, h) => a + scores[h], 0);
  const parSum = plan ? scoredHoles.reduce((a, h) => a + (plan.course.holes[h - 1]?.par ?? 0), 0) : null;
  const signed = (d: number) => (d === 0 ? 'E' : d > 0 ? `+${d}` : String(d));

  const diffName = (strokes: number) => {
    const d = strokes - holePar;
    if (strokes === 1 && holePar > 2) return t('score.holeInOne');
    if (d <= -2) return t('score.eagle');
    if (d === -1) return t('score.birdie');
    if (d === 0) return t('score.par');
    if (d === 1) return t('score.bogey');
    if (d === 2) return t('score.double');
    return t('score.over', { n: d });
  };

  const writeScore = async (h: number, strokes: number) => {
    if (!round) return;
    const v = Math.max(1, Math.min(MAX_STROKES, strokes));
    setScores((s) => ({ ...s, [h]: v }));
    await setHoleScore(round.id, h, v);
  };

  const finish = async () => {
    if (!round) return;
    if (scoredHoles.length === 0) {
      Alert.alert(t('round.noScoresTitle'), t('round.noScoresBody'));
      return;
    }
    await setRoundState(round.id, 'done');
    nav.replace('RoundReview', { roundId: round.id });
  };

  const nextHole = async () => {
    await writeScore(hole, shown);
    if (hole >= totalHoles) await finish();
    else setHole(hole + 1);
  };

  // ---- shot details
  const start = last
    ? { lie: last.endLie, dist: last.endDist }
    : { lie: 'tee' as Lie, dist: planned ? planned.length : parseLen(yardage) };
  const inputs = endLie === 'green' ? parseShort(endDist) : parseLen(endDist);
  const canSave = !holeDone && !Number.isNaN(start.dist) && start.dist > 0 && !Number.isNaN(inputs) && inputs >= 0;
  const offlineM = offline.trim() === '' || Number.isNaN(parseLen(offline)) ? null : parseLen(offline);
  // Short-game shots (off the green, within about 50 yards, not the putter) can be given a type.
  const showKind = start.lie !== 'green' && start.lie !== 'tee' && club !== 'Putter' && start.dist <= 46;
  const showOffline = start.lie === 'tee' && holePar >= 4 && endLie !== 'fairway' && endLie !== 'green';
  const canHole = !holeDone && !Number.isNaN(start.dist) && start.dist >= 0;

  const saveShot = async (holeOut = false) => {
    if (!round || holeDone || (holeOut ? !canHole : !canSave)) return;
    const lie: Lie = holeOut ? 'holed' : endLie;
    await addShot({
      roundId: round.id, hole, par: holePar, shotNo: holeShots.length + 1,
      club: holeOut && start.lie === 'green' ? 'Putter' : club,
      startLie: start.lie, startDist: start.dist, endLie: lie, endDist: lie === 'holed' ? 0 : inputs, penalty,
      missDir: holeOut ? null : missDir,
      kind: showKind ? kind : null,
      offline: holeOut || offlineM === null ? null : offlineM,
    });
    await writeScore(hole, holeShots.length + 1 + holeShots.reduce((a, s) => a + s.penalty, 0) + penalty);
    setEndDist('');
    setPenalty(0);
    setMissDir(null);
    setOffline('');
    setKind(null);
    setClub(lie === 'green' ? 'Putter' : club);
    await refresh();
  };

  const undoShot = async () => {
    if (!round || holeShots.length === 0) return;
    await deleteLastShotOfHole(round.id, hole);
    const remaining = holeShots.slice(0, -1);
    if (remaining.length > 0) await writeScore(hole, strokesOf(remaining));
    await refresh();
  };

  const unit = (lie: Lie) => (lie === 'green' ? unitShort : unitLong);
  const sgPreview = canSave
    ? expectedStrokes(start.lie, start.dist) - expectedStrokes(endLie, inputs) - 1 - penalty
    : null;
  const lieText = (s: Shot) =>
    s.endLie === 'holed'
      ? t('lie.holed')
      : `${t(`lie.${s.endLie}`)} ${s.endLie === 'green' ? short(s.endDist) : len(s.endDist)}${s.missDir ? `, ${t(`miss.${s.missDir}`)}` : ''}`;

  if (!ready) return null;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <H1>{t('round.hole', { n: hole })}</H1>
        <Text numberOfLines={2} style={{ flex: 1, textAlign: 'right', fontSize: 15, color: c.muted }}>{round?.course ?? ''}</Text>
      </Row>
      {planned ? (
        <Body muted>{t('course.holeInfo', { par: planned.par, si: planned.si, len: len(planned.length) })}</Body>
      ) : (
        <ChipRow>
          {([3, 4, 5] as const).map((p) => (
            <Chip key={p} label={t('round.par', { n: p })} selected={holePar === p} onPress={() => setPar(p)} />
          ))}
        </ChipRow>
      )}

      <Body style={{ fontWeight: '700' }}>
        {scoredHoles.length === 0
          ? t('round.noneYet')
          : parSum !== null
            ? t('round.after', { n: scoredHoles.length, strokes: totalStrokes, diff: signed(totalStrokes - parSum) })
            : t('round.afterNoPar', { n: scoredHoles.length, strokes: totalStrokes })}
      </Body>

      <View accessibilityLabel={t('round.holesStrip')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: space.xs }}>
          {Array.from({ length: totalHoles }, (_, i) => i + 1).map((h) => {
            const on = h === hole;
            const sc = scores[h];
            return (
              <Pressable key={h} accessibilityRole="button" accessibilityLabel={`${t('round.hole', { n: h })}${sc !== undefined ? `: ${sc}` : ''}`} onPress={() => setHole(h)} style={{ alignItems: 'center', gap: 2 }}>
                <View
                  style={{
                    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2,
                    borderColor: on ? c.accent : c.line, backgroundColor: sc !== undefined ? c.cardAlt : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 17, fontWeight: '800', color: sc !== undefined ? c.text : c.muted }}>{sc !== undefined ? sc : '·'}</Text>
                </View>
                <Text style={{ fontSize: 11, color: on ? c.accent : c.muted, fontWeight: on ? '800' : '500' }}>{h}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <Card>
        <H2>{t('score.title')}</H2>
        <Row style={{ justifyContent: 'center', gap: space.xl }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('score.less')}
            onPress={() => writeScore(hole, shown - 1)}
            style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: c.line, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 40, lineHeight: 46, color: c.text }}>{'−'}</Text>
          </Pressable>
          <Text style={{ fontSize: 72, lineHeight: 80, fontWeight: '800', color: scores[hole] === undefined ? c.muted : c.text, minWidth: 90, textAlign: 'center' }}>{shown}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('score.more')}
            onPress={() => writeScore(hole, shown + 1)}
            style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: c.accent, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 40, lineHeight: 46, color: c.accent }}>+</Text>
          </Pressable>
        </Row>
        <Body style={{ textAlign: 'center', fontWeight: '700', color: c.accent }}>{diffName(shown)}</Body>
        <Button label={hole >= totalHoles ? t('round.finishRound') : t('round.nextHole')} onPress={nextHole} />
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <H2>{t('round.shotDetails')}</H2>
            {holeShots.length > 0 && <Body muted>{t('round.shotsRecorded', { n: holeShots.length })}</Body>}
          </View>
          <Button label={showShots ? t('round.hideShots') : t('round.showShots')} variant="secondary" onPress={() => setShowShots(!showShots)} />
        </Row>

        {showShots && (
          <>
            <Body muted>{t('round.shotDetailsHint')}</Body>
            {holeShots.map((s, i) => (
              <Body key={s.id}>{t('round.shotLine', { n: i + 1, club: s.kind ? `${s.club} (${t(`kind.${s.kind}`)})` : s.club, lie: lieText(s) })}</Body>
            ))}

            {holeDone ? (
              <Body style={{ fontWeight: '700' }}>{t('round.holeComplete', { n: holeShots.length })}</Body>
            ) : (
              <>
                {!planned && holeShots.length === 0 && (
                  <Field label={t('round.length', { unit: unitLong })} value={yardage} onChangeText={setYardage} keyboardType="decimal-pad" />
                )}
                <H2>
                  {Number.isNaN(start.dist)
                    ? t('round.shotFrom', { n: holeShots.length + 1, lie: t(`lie.${start.lie}`) })
                    : t('round.shotFromDist', { n: holeShots.length + 1, lie: t(`lie.${start.lie}`), dist: start.lie === 'green' ? short(start.dist) : len(start.dist) })}
                </H2>
                <Body muted>{t('round.club')}</Body>
                <ChipRow>
                  {CLUBS.map((cl) => (
                    <Chip key={cl} label={cl} selected={club === cl} onPress={() => setClub(cl)} />
                  ))}
                </ChipRow>
                {showKind && (
                  <>
                    <Body muted>{t('shot.kindTitle')}</Body>
                    <ChipRow>
                      {SHOT_KINDS.map((k) => (
                        <Chip key={k} label={t(`kind.${k}`)} selected={kind === k} onPress={() => setKind(kind === k ? null : k)} />
                      ))}
                    </ChipRow>
                    {kind && <Body muted style={{ fontSize: 12 }}>{t(`kind.${kind}.hint`)}</Body>}
                  </>
                )}
                <Body muted>{t('round.finish')}</Body>
                <ChipRow>
                  {END_LIES.map((l) => (
                    <Chip key={l} label={t(`lie.${l}`)} selected={endLie === l} onPress={() => setEndLie(l)} />
                  ))}
                </ChipRow>
                {(endLie === 'recovery' || endLie === 'fringe') && <Body muted style={{ fontSize: 12 }}>{t(`lie.${endLie}.hint`)}</Body>}
                <Field label={t('round.dist', { unit: unit(endLie) })} value={endDist} onChangeText={setEndDist} keyboardType="decimal-pad" />
                <Body muted>{t('shot.missTitle')}</Body>
                <ChipRow>
                  {MISS_DIRS.map((m) => (
                    <Chip key={m} label={t(`miss.${m}`)} selected={missDir === m} onPress={() => setMissDir(missDir === m ? null : m)} />
                  ))}
                </ChipRow>
                {showOffline && (
                  <Field label={t('shot.offline', { unit: unitLong })} value={offline} onChangeText={setOffline} keyboardType="decimal-pad" />
                )}
                <Body muted>{t('round.penalty')}</Body>
                <ChipRow>
                  {[0, 1, 2].map((n) => (
                    <Chip key={n} label={String(n)} selected={penalty === n} onPress={() => setPenalty(n)} />
                  ))}
                </ChipRow>
                {sgPreview !== null && <Body muted>{t('round.sgPreview', { v: `${sgPreview > 0 ? '+' : ''}${num(sgPreview, 2)}` })}</Body>}
                <Button label={t('round.saveShot')} onPress={() => saveShot()} disabled={!canSave} />
                <Button label={t('round.holeOutShot')} variant="secondary" onPress={() => saveShot(true)} disabled={!canHole} />
              </>
            )}
            {holeShots.length > 0 && <Button label={t('round.undo')} variant="secondary" onPress={undoShot} />}
          </>
        )}
      </Card>

      {scoredHoles.length === totalHoles && (
        <Body style={{ fontWeight: '700' }}>{t('round.allScored', { strokes: totalStrokes })}</Body>
      )}
      <Button label={t('round.finishRound')} variant={scoredHoles.length === totalHoles ? 'primary' : 'secondary'} onPress={finish} />
    </Screen>
  );
}

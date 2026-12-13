import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, Field, H1, H2, Row, Screen, useScrollToTop, useScrollToView } from '../components/ui';
import { Collapsible } from '../components/Collapsible';
import { roundBoard } from '../domain/roundBoard';
import { holeHistory, type PastRound } from '../domain/holeHistory';
import { teeStyle } from '../domain/teeColors';
import { ScoreMark, SCORE_COLORS } from '../components/ScoreMark';
import { scoreKind } from '../domain/scoreKind';
import { addShot, deleteLastShotOfHole, deleteRound, getRound, getRoundState, holeScores, RoundState, roundsOnCourse, setHoleScore, setRoundState, shotsForRound, updateShot } from '../db';
import { getCourse, getRoundPlan } from '../db/courses';
import { carryTable } from '../db/suggest';
import { CarryRef, suggestClub } from '../domain/clubSuggest';
import type { Course, Tee } from '../domain/courses';
import { expectedStrokes } from '../domain/strokesGained';
import { SHOT_KINDS } from '../domain/greens';
import { longFromM, shortFromM } from '../domain/units';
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
  const { t, tm, num, len, short, unitLong, unitShort, parseLen, parseShort, system } = useI18n();
  const toTop = useScrollToTop();
  const toView = useScrollToView();
  const clubRowRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [past, setPast] = useState<PastRound[]>([]);
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { params } = useRoute<RouteProp<RootStackParams, 'Round'>>();
  const [round, setRound] = useState<Round | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [hole, setHole] = useState(1);
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<{ course: Course; tee: Tee } | null>(null);
  const [showShots, setShowShots] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [state, setState] = useState<RoundState | null>(null);
  const [table, setTable] = useState<CarryRef[]>([]);
  const [suggested, setSuggested] = useState<CarryRef | null>(null);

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
    setState((await getRoundState(params.roundId)) ?? null);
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

  useEffect(() => { carryTable().then(setTable).catch(() => {}); }, []);

  useEffect(() => {
    refresh().then(({ r, merged }) => {
      if (r) setHole(firstUnscored(merged, r.holes));
      setReady(true);
    });
  }, [refresh]);

  useEffect(() => {
    if (round) roundsOnCourse(round.course, round.id).then(setPast).catch(() => setPast([]));
  }, [round?.id, round?.course]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalHoles = plan ? plan.course.holes.length : round?.holes ?? 18;
  const holeShots = shots.filter((s) => s.hole === hole);
  const last = holeShots[holeShots.length - 1];
  const holeDone = last?.endLie === 'holed';
  const editing = editingId !== null ? holeShots.find((x) => x.id === editingId) ?? null : null;
  const editingIsLast = !!editing && editing === last;
  const editHoled = editing?.endLie === 'holed';
  const planned = plan && hole <= plan.course.holes.length
    ? { par: plan.course.holes[hole - 1].par, si: plan.course.holes[hole - 1].si, length: plan.tee.lengths[hole - 1] }
    : null;
  const holePar = planned ? planned.par : holeShots[0]?.par ?? par;
  const shown = scores[hole] ?? holePar;
  const parOf = (h: number): number | null => (h === hole ? holePar : plan?.course.holes[h - 1]?.par ?? shots.find((x) => x.hole === h)?.par ?? null);
  const kindNow = scores[hole] !== undefined ? scoreKind(shown, holePar) : null;
  const kindColor = (kindNow && SCORE_COLORS[kindNow]) || null;

  // Collapse the shot details when moving to another hole.
  useEffect(() => { setShowShots(false); setEditingId(null); setEndDist(''); setPenalty(0); setMissDir(null); setOffline(''); setKind(null); setEndLie('fairway'); setClub(holePar === 3 ? '7i' : 'Driver'); }, [hole]); // eslint-disable-line react-hooks/exhaustive-deps

  const scoredHoles = Object.keys(scores).map(Number).filter((h) => h >= 1 && h <= totalHoles);
  const totalStrokes = scoredHoles.reduce((a, h) => a + scores[h], 0);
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

  const remove = () =>
    Alert.alert(t('review.deleteTitle'), t('review.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => { if (round) { await deleteRound(round.id); nav.goBack(); } } },
    ]);

  const nextHole = async () => {
    await writeScore(hole, shown);
    if (hole >= totalHoles) await finish();
    else setHole(hole + 1);
  };

  // ---- shot details
  const start = editing
    ? { lie: editing.startLie, dist: editing.startDist }
    : last
      ? { lie: last.endLie, dist: last.endDist }
      : { lie: 'tee' as Lie, dist: planned ? planned.length : parseLen(yardage) };
  const inputs = endLie === 'green' ? parseShort(endDist) : parseLen(endDist);
  /** A typed 0 means the ball is in the hole. */
  const zeroEntered = endDist.trim() !== '' && inputs === 0;
  const canSave = editing
    ? editHoled || (!Number.isNaN(inputs) && inputs >= 0 && (!zeroEntered || editingIsLast))
    : !holeDone && !Number.isNaN(start.dist) && start.dist > 0 && !Number.isNaN(inputs) && inputs >= 0;
  const offlineM = offline.trim() === '' || Number.isNaN(parseLen(offline)) ? null : parseLen(offline);
  // Short-game shots (off the green, within about 50 yards, not the putter) can be given a type.
  const showKind = start.lie !== 'green' && start.lie !== 'tee' && club !== 'Putter' && start.dist <= 46;
  const showOffline = start.lie === 'tee' && holePar >= 4 && endLie !== 'fairway' && endLie !== 'green';
  const canHole = !holeDone && !editing && !Number.isNaN(start.dist) && start.dist >= 0;

  // Pick the club for the next shot from the player's own carry numbers. Only a suggestion: any tap on a club overrides it.
  useEffect(() => {
    if (editing || holeDone) { setSuggested(null); return; }
    const sug = suggestClub(start.dist, table, { lie: start.lie, par: holePar });
    setSuggested(sug);
    if (sug) setClub(sug.club);
  }, [table, hole, holeShots.length, start.dist, start.lie, editing, holeDone]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetForm = (lie: Lie) => {
    setEndDist('');
    setPenalty(0);
    setMissDir(null);
    setOffline('');
    setKind(null);
    setClub(lie === 'green' ? 'Putter' : club);
  };

  const fmtIn = (v: number) => num(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1);

  const startEdit = (x: Shot) => {
    setEditingId(x.id);
    setShowShots(true);
    setClub(x.club);
    setEndLie(x.endLie === 'holed' ? 'green' : x.endLie);
    setEndDist(x.endLie === 'holed' ? '' : fmtIn(x.endLie === 'green' ? shortFromM(x.endDist, system) : longFromM(x.endDist, system)));
    setPenalty(x.penalty);
    setMissDir(x.missDir ?? null);
    setOffline(x.offline == null ? '' : fmtIn(longFromM(x.offline, system)));
    setKind(x.kind ?? null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    resetForm(endLie);
    setEndLie('fairway');
  };

  const saveEdit = async () => {
    if (!round || !editing || !canSave) return;
    const toHoled = editHoled || zeroEntered;
    await updateShot(editing.id, {
      club,
      endLie: toHoled ? 'holed' : endLie,
      endDist: toHoled ? 0 : inputs,
      penalty,
      missDir: toHoled ? null : missDir,
      offline: toHoled || offlineM === null ? null : offlineM,
      kind: showKind ? kind : null,
    });
    const total = holeShots.length + holeShots.reduce((a, x) => a + (x.id === editing.id ? penalty : x.penalty), 0);
    await writeScore(hole, total);
    cancelEdit();
    await refresh();
  };

  const saveShot = async (holeOutButton = false) => {
    const holeOut = holeOutButton || zeroEntered;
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
    resetForm(lie);
    await refresh();
    if (holeOut) toTop();
    else setTimeout(() => toView(clubRowRef.current), 80);
  };

  const undoShot = async () => {
    if (!round || holeShots.length === 0) return;
    await deleteLastShotOfHole(round.id, hole);
    const remaining = holeShots.slice(0, -1);
    if (remaining.length > 0) await writeScore(hole, strokesOf(remaining));
    if (editingId === last?.id) setEditingId(null);
    await refresh();
    toTop();
  };

  const unit = (lie: Lie) => (lie === 'green' ? unitShort : unitLong);
  const sgPreview = canSave
    ? expectedStrokes(start.lie, start.dist) - expectedStrokes(endLie, inputs) - 1 - penalty
    : null;
  const lieText = (s: Shot) =>
    s.endLie === 'holed'
      ? t('lie.holed')
      : `${t(`lie.${s.endLie}`)} ${s.endLie === 'green' ? short(s.endDist) : len(s.endDist)}${s.missDir ? `, ${t(`miss.${s.missDir}`)}` : ''}`;

  const board = roundBoard(scores, parOf, shots, totalHoles);
  const hist = holeHistory(past, hole, plan ? holePar : null);

  if (!ready) return null;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <H1>{t('round.hole', { n: hole })}</H1>
      </Row>
      {planned && plan ? (
        (() => {
          const ts = teeStyle(plan.tee.color, c.bg);
          return (
            <View
              style={{ alignSelf: 'flex-start', backgroundColor: ts.bg, borderRadius: 12, paddingHorizontal: space.md, paddingVertical: 6, borderWidth: ts.outline ? 2 : 0, borderColor: ts.outline ?? undefined, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}
              accessibilityLabel={`${t(`tee.${plan.tee.color}`)}: ${t('course.holeInfo', { par: planned.par, si: planned.si, len: len(planned.length) })}`}
            >
              <Text style={{ color: ts.fg, fontWeight: '800', fontSize: 16 }}>{t('course.holeInfo', { par: planned.par, si: planned.si, len: len(planned.length) })}</Text>
            </View>
          );
        })()
      ) : planned ? (
        <Body muted>{t('course.holeInfo', { par: planned.par, si: planned.si, len: len(planned.length) })}</Body>
      ) : (
        <ChipRow>
          {([3, 4, 5] as const).map((p) => (
            <Chip key={p} label={t('round.par', { n: p })} selected={holePar === p} onPress={() => setPar(p)} />
          ))}
        </ChipRow>
      )}

      <Card style={{ paddingVertical: space.md }}>
        {board.thru === 0 ? (
          <Body muted>{t('board.scoreFirst')}</Body>
        ) : (
          <>
            <Row style={{ justifyContent: 'space-around' }}>
              {[
                { label: t('board.today'), value: board.toPar === null ? '\u2013' : signed(board.toPar), color: board.toPar === null ? c.text : board.toPar < 0 ? c.good : board.toPar > 0 ? c.bad : c.text },
                { label: t('board.thru'), value: String(board.thru), color: c.text },
                { label: t('board.total'), value: String(board.strokes), color: c.text },
              ].map((x) => (
                <View key={x.label} style={{ alignItems: 'center', minWidth: 80 }}>
                  <Text style={{ color: c.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>{x.label}</Text>
                  <Text style={{ color: x.color, fontSize: 34, fontWeight: '800' }}>{x.value}</Text>
                </View>
              ))}
            </Row>
            <Row style={{ justifyContent: 'space-around', marginTop: space.sm }}>
              {[
                { label: t('board.fw'), value: board.fairways ? `${board.fairways.hit}/${board.fairways.of}` : t('board.none') },
                { label: t('board.gir'), value: board.gir ? `${board.gir.hit}/${board.gir.of}` : t('board.none') },
                { label: t('board.putts'), value: board.puttsPerHole === null ? t('board.none') : num(board.puttsPerHole, 1) },
              ].map((x) => (
                <View key={x.label} style={{ alignItems: 'center', minWidth: 80 }}>
                  <Text style={{ color: c.muted, fontSize: 11 }}>{x.label}</Text>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{x.value}</Text>
                </View>
              ))}
            </Row>
          </>
        )}
      </Card>

      <View accessibilityLabel={t('round.holesStrip')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: space.xs }}>
          {Array.from({ length: totalHoles }, (_, i) => i + 1).map((h) => {
            const on = h === hole;
            const sc = scores[h];
            return (
              <Pressable key={h} accessibilityRole="button" accessibilityLabel={`${t('round.hole', { n: h })}${sc !== undefined ? `: ${sc}` : ''}`} onPress={() => setHole(h)} style={{ alignItems: 'center', gap: 2 }}>
                <ScoreMark strokes={sc} par={parOf(h)} selected={on} />
                <Text style={{ fontSize: 11, color: on ? c.accent : c.muted, fontWeight: on ? '800' : '500' }}>{h}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <Collapsible
        title={t('hole.title')}
        summary={hist.played === 0 ? t('hole.firstShort') : t('hole.played', { n: hist.played, d: hist.avgToPar === null ? '\u2013' : signed(Math.round(hist.avgToPar * 10) / 10), best: hist.best ?? '\u2013' })}
      >
        {hist.played > 0 && hist.notes.length === 0 && <Body muted>{t('hole.noPattern')}</Body>}
        {hist.notes.map((m, i) => <Body key={i}>{'\u2022'} {tm(m)}</Body>)}
        {hist.played === 0 && <Body muted>{t('hole.first')}</Body>}
      </Collapsible>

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
          <Text style={{ fontSize: 72, lineHeight: 80, fontWeight: '800', color: scores[hole] === undefined ? c.muted : kindColor ?? c.text, minWidth: 90, textAlign: 'center' }}>{shown}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('score.more')}
            onPress={() => writeScore(hole, shown + 1)}
            style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: c.accent, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 40, lineHeight: 46, color: c.accent }}>+</Text>
          </Pressable>
        </Row>
        <Body style={{ textAlign: 'center', fontWeight: '700', color: kindColor ?? c.accent }}>{diffName(shown)}</Body>
        <Button label={hole >= totalHoles ? (state === 'done' ? t('round.saveChanges') : t('round.finishRound')) : t('round.nextHole')} onPress={nextHole} />
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <H2>{t('round.shotDetails')}</H2>
          </View>
          <Button label={showShots ? t('round.hideShots') : t('round.showShots')} variant="secondary" onPress={() => setShowShots(!showShots)} />
        </Row>

        {showShots && (
          <>
            <Body muted>{t('round.shotDetailsHint')}</Body>
            {holeShots.length > 0 && <Body muted style={{ fontSize: 12 }}>{t('round.editHint')}</Body>}
            {holeShots.map((s, i) => (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                accessibilityLabel={t('round.editShot', { n: i + 1 })}
                onPress={() => (editingId === s.id ? cancelEdit() : startEdit(s))}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm, borderRadius: 8, borderWidth: 1, borderColor: editingId === s.id ? c.accent : c.line, backgroundColor: editingId === s.id ? c.cardAlt : 'transparent' }}
              >
                <Body>{s.endLie === 'holed'
                  ? t('round.shotHoled', { n: i + 1, club: s.kind ? `${s.club} (${t(`kind.${s.kind}`)})` : s.club })
                  : t('round.shotLine', { n: i + 1, club: s.kind ? `${s.club} (${t(`kind.${s.kind}`)})` : s.club, lie: lieText(s) })}</Body>
              </Pressable>
            ))}

            {holeDone && !editing ? (
              <Body style={{ fontWeight: '700' }}>{t('round.holeComplete', { n: holeShots.length })}</Body>
            ) : (
              <>
                {!planned && holeShots.length === 0 && (
                  <Field label={t('round.length', { unit: unitLong })} value={yardage} onChangeText={setYardage} keyboardType="decimal-pad" />
                )}
                <H2>
                  {editing
                    ? t('round.editShot', { n: editing.shotNo })
                    : Number.isNaN(start.dist)
                      ? t('round.shotFrom', { n: holeShots.length + 1, lie: t(`lie.${start.lie}`) })
                      : t('round.shotFromDist', { n: holeShots.length + 1, lie: t(`lie.${start.lie}`), dist: start.lie === 'green' ? short(start.dist) : len(start.dist) })}
                </H2>
                {editing && !Number.isNaN(start.dist) && <Body muted>{t('round.shotFromDist', { n: editing.shotNo, lie: t(`lie.${start.lie}`), dist: start.lie === 'green' ? short(start.dist) : len(start.dist) })}</Body>}
                <View ref={clubRowRef} collapsable={false}><Body muted>{t('round.club')}</Body></View>
                <ChipRow>
                  {CLUBS.map((cl) => (
                    <Chip key={cl} label={cl} selected={club === cl} onPress={() => setClub(cl)} />
                  ))}
                </ChipRow>
                {suggested && !editing && club === suggested.club && (
                  <Body muted style={{ fontSize: 12 }}>{t(suggested.source === 'range' ? 'round.suggestRange' : 'round.suggestDist', { club: suggested.club, carry: len(suggested.carryM) })}</Body>
                )}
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
                {!editHoled && <Body muted>{t('round.finish')}</Body>}
                {!editHoled && <ChipRow>
                  {END_LIES.map((l) => (
                    <Chip key={l} label={t(`lie.${l}`)} selected={endLie === l} onPress={() => setEndLie(l)} />
                  ))}
                </ChipRow>}
                {!editHoled && (endLie === 'recovery' || endLie === 'fringe') && <Body muted style={{ fontSize: 12 }}>{t(`lie.${endLie}.hint`)}</Body>}
                {!editHoled && <Field label={t('round.dist', { unit: unit(endLie) })} value={endDist} onChangeText={setEndDist} keyboardType="decimal-pad" />}
                {!editHoled && <Body muted style={{ fontSize: 12 }}>{t('round.zeroHoled')}</Body>}
                {editing && zeroEntered && !editingIsLast && <Body style={{ color: c.bad, fontSize: 13 }}>{t('round.zeroNotLast')}</Body>}
                {!editHoled && <Body muted>{t('shot.missTitle')}</Body>}
                {!editHoled && <ChipRow>
                  {MISS_DIRS.map((m) => (
                    <Chip key={m} label={t(`miss.${m}`)} selected={missDir === m} onPress={() => setMissDir(missDir === m ? null : m)} />
                  ))}
                </ChipRow>}
                {!editHoled && showOffline && (
                  <Field label={t('shot.offline', { unit: unitLong })} value={offline} onChangeText={setOffline} keyboardType="decimal-pad" />
                )}
                <Body muted>{t('round.penalty')}</Body>
                <ChipRow>
                  {[0, 1, 2].map((n) => (
                    <Chip key={n} label={String(n)} selected={penalty === n} onPress={() => setPenalty(n)} />
                  ))}
                </ChipRow>
                {sgPreview !== null && !editHoled && <Body muted>{t('round.sgPreview', { v: `${sgPreview > 0 ? '+' : ''}${num(sgPreview, 2)}` })}</Body>}
                {editing ? (
                  <>
                    <Button label={t('round.saveChanges')} onPress={saveEdit} disabled={!canSave} />
                    <Button label={t('round.cancelEdit')} variant="secondary" onPress={cancelEdit} />
                  </>
                ) : (
                  <>
                    <Button label={t('round.saveShot')} onPress={() => saveShot()} disabled={!canSave} />
                    <Button label={t('round.holeOutShot')} variant="secondary" onPress={() => saveShot(true)} disabled={!canHole} />
                  </>
                )}
              </>
            )}
            {holeShots.length > 0 && !editing && <Button label={t('round.undo')} variant="secondary" onPress={undoShot} />}
          </>
        )}
      </Card>

      {scoredHoles.length === totalHoles && (
        <Body style={{ fontWeight: '700' }}>{t('round.allScored', { strokes: totalStrokes })}</Body>
      )}
      <Button
        label={state === 'done' ? t('round.saveChanges') : t('round.finishRound')}
        variant={scoredHoles.length === totalHoles ? 'primary' : 'secondary'}
        onPress={finish}
      />
      <Button label={t('review.delete')} variant="danger" onPress={remove} />
    </Screen>
  );
}

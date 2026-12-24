import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { Body, Button, Card, H1, H2, Row, Screen, SgValue } from '../components/ui';
import { deleteRound, getProfile, getRound, holeScores, setRoundState, shotsForRound } from '../db';
import { getCourse, getRoundPlan, listCourses } from '../db/courses';
import { sameCourseName } from '../domain/golfigoPaste';
import { courseHandicap, coursePar, ratingFor } from '../domain/courses';
import { roundToCsv } from '../domain/roundExport';
import { netResult, scoreStats } from '../domain/scoreStats';
import { totalStrokes } from '../domain/stats';
import { approachBands, roundStrokesGained } from '../domain/strokesGained';
import type { SgCategory } from '../domain/types';
import { formatBand } from '../domain/units';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useLoad } from '../useLoad';

export function RoundReview() {
  const { t, num, date, system } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { params } = useRoute<RouteProp<RootStackParams, 'RoundReview'>>();
  const { data } = useLoad(async () => {
    const [round, shots, scores] = await Promise.all([getRound(params.roundId), shotsForRound(params.roundId), holeScores(params.roundId)]);
    const plan = await getRoundPlan(params.roundId).catch(() => null);
    // an imported round may have no tee chosen: the course is then found by name, so pars and stats still show
    const course = plan
      ? await getCourse(plan.courseId).catch(() => null)
      : round ? (await listCourses().catch(() => [])).find((x) => sameCourseName(x.name, round.course) && x.holes.length === round.holes && coursePar(x) === round.parTotal) ?? null : null;
    const profile = await getProfile().catch(() => null);
    const tee = course && plan ? course.tees.find((x) => x.id === plan.teeId) ?? null : null;
    const rating = tee && plan ? ratingFor(tee, plan.gender) ?? null : null;
    const playingHcp = course && rating && profile && round ? courseHandicap(profile.handicap, rating, coursePar(course), course.holes.length) : null;
    return { round, shots, scores, pars: course ? course.holes.map((h) => h.par) : null, holes: course ? course.holes : null, playingHcp, index: profile?.handicap ?? null };
  }, [params.roundId]);

  if (!data?.round) return null;
  const { round, shots, scores, pars, holes: courseHoles, playingHcp, index } = data;
  const stats = scoreStats(scores, courseHoles, round.holes);
  const net = courseHoles && playingHcp !== null ? netResult(scores, courseHoles, playingHcp) : null;
  const holesScored = Object.keys(scores).length;
  const { totals } = roundStrokesGained(shots);
  const bands = approachBands(shots, system);
  const cats: SgCategory[] = ['tee', 'approach', 'short', 'putting'];
  const worst = cats.reduce((a, b) => (totals[a] <= totals[b] ? a : b));

  const remove = () =>
    Alert.alert(t('review.deleteTitle'), t('review.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => { await deleteRound(round.id); nav.goBack(); } },
    ]);

  const exportRound = async () => {
    try {
      const csv = roundToCsv({ round, shots, scores, parOf: (h) => pars?.[h - 1] ?? null });
      const slug = round.course.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'round';
      const f = new File(Paths.cache, `golf-round-${round.playedAt.slice(0, 10)}-${slug}.csv`);
      if (f.exists) f.delete();
      f.create();
      f.write(csv);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', dialogTitle: t('review.exportTitle') });
      else Alert.alert(t('review.export'), t('bak.noShare'));
    } catch (e) {
      console.warn('round export failed', e);
      Alert.alert(t('review.export'), t('review.exportFail'));
    }
  };

  return (
    <Screen>
      <H1>{round.course}</H1>
      <Card>
        <H2>{t('review.score')}</H2>
        <Body style={{ fontSize: 40, lineHeight: 48, fontWeight: '800' }}>{totalStrokes(scores, shots)}</Body>
        <Body muted>{holesScored > 0 ? t('review.scoreMeta', { holes: holesScored, shots: shots.length, date: date(round.playedAt) }) : t('review.shotsDate', { n: shots.length, date: date(round.playedAt) })}</Body>
      </Card>
      {stats.holesScored > 0 && (
        <Card>
          <H2>{t('ss.title')}</H2>
          {stats.toPar !== null && <Body>{t('ss.toPar', { v: stats.toPar > 0 ? `+${stats.toPar}` : stats.toPar === 0 ? 'E' : `${stats.toPar}` })}</Body>}
          {stats.front !== null && stats.back !== null && <Body>{t('ss.nines', { f: stats.front, b: stats.back })}</Body>}
          {stats.counts && (
            <Body>{t('ss.counts', { e: stats.counts.eagleOrBetter, b: stats.counts.birdie, p: stats.counts.par, g: stats.counts.bogey, d: stats.counts.doubleOrWorse })}</Body>
          )}
          {stats.avgByPar && (
            <Body>{t('ss.avgPar', {
              a3: stats.avgByPar[3] === null ? '–' : num(stats.avgByPar[3], 2),
              a4: stats.avgByPar[4] === null ? '–' : num(stats.avgByPar[4], 2),
              a5: stats.avgByPar[5] === null ? '–' : num(stats.avgByPar[5], 2),
            })}</Body>
          )}
          {stats.best && stats.worst && <Body muted>{t('ss.bestWorst', { bh: stats.best.hole, bd: stats.best.diff > 0 ? `+${stats.best.diff}` : `${stats.best.diff}`, wh: stats.worst.hole, wd: stats.worst.diff > 0 ? `+${stats.worst.diff}` : `${stats.worst.diff}` })}</Body>}
          {net && (
            <>
              <Body style={{ fontWeight: '800' }}>{t('ss.net', { net: net.net, pts: net.stableford, ph: net.playingHcp })}</Body>
              <Body muted style={{ fontSize: 12 }}>{t('ss.netNote', { idx: index === null ? '' : num(index, 1) })}</Body>
            </>
          )}
          {!net && courseHoles && <Body muted style={{ fontSize: 12 }}>{t('ss.netWait')}</Body>}
        </Card>
      )}
      {shots.length === 0 && (
        <Card>
          <Body muted>{t('review.noShots')}</Body>
        </Card>
      )}
      {shots.length > 0 && (
      <Card>
        <H2>{t('review.sg')}</H2>
        {cats.map((c) => (
          <Row key={c} style={{ justifyContent: 'space-between' }}>
            <Body>{t(`sg.${c}`)}</Body>
            <SgValue value={totals[c]} />
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between' }}>
          <Body style={{ fontWeight: '800' }}>{t('review.total')}</Body>
          <SgValue value={totals.total} />
        </Row>
        <Body muted>{t('review.placeholder')}</Body>
      </Card>
      )}
      {shots.length > 0 && (
      <Card>
        <H2>{t('review.opp')}</H2>
        <Body>{t('review.oppBody', { cat: t(`sg.${worst}`), v: { n: totals[worst], d: 2 } })}</Body>
      </Card>
      )}
      {bands.length > 0 && (
        <Card>
          <H2>{t('review.approachBands')}</H2>
          {bands.map((b) => (
            <Row key={b.loM} style={{ justifyContent: 'space-between' }}>
              <Body>{formatBand(b, system)} ({num(b.shots)})</Body>
              <SgValue value={b.avgSg} size={16} />
            </Row>
          ))}
        </Card>
      )}
      {holesScored >= round.holes ? (
        // Every hole has a score: the round is complete, so it can be edited but there is nothing to continue.
        <Button label={t('review.edit')} variant="secondary" onPress={() => nav.replace('Round', { roundId: round.id })} />
      ) : (
        <Button label={t('review.continue')} variant="secondary" onPress={async () => { await setRoundState(round.id, 'open'); nav.replace('Round', { roundId: round.id }); }} />
      )}
      <Button label={t('review.export')} variant="secondary" onPress={exportRound} />
      <Button label={t('review.delete')} variant="danger" onPress={remove} />
    </Screen>
  );
}

declare function require(name: string): any;
const assert = require('node:assert/strict');
import { buildWeeklyPlan, diagnose } from './src/domain/coach';
import { checkBackup, BACKUP_TABLES } from './src/domain/backup';
import { parseDecimal } from './src/domain/units';
import { muscleWikiUrl } from './src/domain/contact';
import { muscleWikiLink, MUSCLEWIKI_SLUGS } from './src/domain/muscleWikiSlugs';
import { roundBoard } from './src/domain/roundBoard';
import { holeHistory } from './src/domain/holeHistory';
import { teeStyle, TEE_HEX } from './src/domain/teeColors';
import { DIAGRAMS, NEEDS_END, SHAPE_KINDS } from './src/domain/drillDiagrams';
import { buildWarmup, shareMinutes, WARMUP_LENGTHS, WARMUP_PARTS } from './src/domain/warmup';
import { pictureOf, floorPoint, sidePoint, lerpPose, MARKED_PARTS, drillMotion, frameAt, motionDuration, BALL_R } from './src/domain/scene3d';
import { DRILLS, DRILL_BY_ID, drillNumbers as drillNums, drillText } from './src/domain/drills';
import { GYM_BY_ID, GYM_LIBRARY, GYM_MAX_MINUTES, exerciseMinutes, gymSession, gymSessionMinutes, gymWhy, prescription } from './src/domain/gym';
import { GYM_CARD_IDS, gymEn, gymHu } from './src/i18n/gym';
import { drillMoreEn, drillMoreHu } from './src/i18n/drillsMore';
import { greenSectionsWithData, summarizeGir, summarizeGreens, summarizeTee } from './src/domain/greens';
import { parseDelimited, toTable } from './src/domain/importer';
import { buildCarryTable, suggestClub } from './src/domain/clubSuggest';
import { clubNumbers, parseDateInput, toDateInput } from './src/domain/clubNumbers';
import { courseFromGrid, courseTemplateCsv, parseRow } from './src/domain/courseImport';
import { courseRequestUrl } from './src/domain/contact';
import { validateCourse } from './src/domain/courses';
import { roundToCsv, csvText } from './src/domain/roundExport';
import { scoreKind } from './src/domain/scoreKind';
import { drillEffects } from './src/domain/progress';
import { clubGaps, compareGroups, detectRangeMapping, detectRangeUnits, parsePath, parseSide, rangeReport, rangeShotsFromTable, rangeTrends, weekStartOf } from './src/domain/range';
import { findSignals, rankDrills } from './src/domain/signals';
import { expectedStrokes, shotStrokesGained } from './src/domain/strokesGained';
import { BODY_AREAS, DEFAULT_PROFILE, FAULTS, GYM_WISHES, SHOT_TYPES } from './src/domain/types';
import { weaknessBoard } from './src/domain/weakness';
import { BASICS_DRILL, DEFAULT_TARGET, drillAreaTrend, levelOf, PROGRESS_RULES, raisedTarget, roundTrend, trendOf } from './src/domain/drillProgress';
import { parseRoundDate, todayText } from './src/domain/dateInput';
import { netResult, scoreStats, strokesPerHole } from './src/domain/scoreStats';
import { roundsFromGrid, roundTemplateCsv } from './src/domain/roundImport';
import { isGolfigoUrl, parseGolfigoPaste, sameCourseName } from './src/domain/golfigoPaste';
import { FORM_CUES, joints, poseFor } from './src/domain/formCues';
import { en } from './src/i18n/en';
import { hu } from './src/i18n/hu';
import { makeT } from './src/i18n/core';

let n = 0;
const check = (name: string, fn: () => void) => { fn(); n++; console.log('ok', name); };
const S = (o: object): any => ({ id: 0, roundId: 1, hole: 1, par: 4, shotNo: 1, club: 'D', startLie: 'tee', startDist: 380, endLie: 'fairway', endDist: 140, penalty: 0, missDir: null, offline: null, kind: null, ...o });

check('backup validation', () => {
  const empty: any = {}; for (const t of BACKUP_TABLES) empty[t] = [];
  const good = JSON.stringify({ app: 'golf-coach', version: 1, createdAt: 'x', tables: { ...empty, rounds: [{ id: 1, course: 'A' }] } });
  const r = (s: string) => { const c = checkBackup(s); return c.ok ? 'ok' : c.reason; };
  assert.equal(r(good), 'ok');
  assert.equal(r('nope'), 'notJson');
  assert.equal(r('{}'), 'notBackup');
  assert.equal(r(good.replace('"version":1', '"version":9')), 'newer');
  assert.equal(r(JSON.stringify({ app: 'golf-coach', version: 1, tables: { rounds: [{ 'a;drop': 1 }] } })), 'broken');
  assert.equal(r(JSON.stringify({ app: 'golf-coach', version: 1, tables: { rounds: [{ a: {} }] } })), 'broken');
  assert.equal(r(JSON.stringify({ app: 'golf-coach', version: 1, tables: {} })), 'ok');
});

check('greens in regulation and tee misses', () => {
  const shots = [
    S({ hole: 1, shotNo: 1 }), S({ hole: 1, shotNo: 2, startLie: 'fairway', endLie: 'green', endDist: 6 }), S({ hole: 1, shotNo: 3, startLie: 'green', endLie: 'holed', endDist: 0 }),
    S({ hole: 2, shotNo: 1 }), S({ hole: 2, shotNo: 2, startLie: 'fairway', endLie: 'fringe', endDist: 5, missDir: 'right' }), S({ hole: 2, shotNo: 3, startLie: 'fringe', endLie: 'holed', endDist: 0 }),
    S({ hole: 3, par: 3, shotNo: 1, endLie: 'rough', missDir: 'short' }),
    S({ hole: 4, shotNo: 1, endLie: 'penalty', penalty: 1 }), S({ hole: 4, shotNo: 2, startLie: 'penalty', endLie: 'green' }),
    S({ hole: 5, par: 5, shotNo: 1 }),
  ];
  assert.deepEqual(summarizeGir(shots), { holes: 4, hit: 1, missed: { left: 0, right: 1, short: 1, long: 0, total: 2 } });
  const t = summarizeTee([S({ endLie: 'rough', missDir: 'short' }), S({ hole: 2, endLie: 'rough', missDir: 'long' }), S({ hole: 3 })]);
  assert.deepEqual([t.attempts, t.missShort, t.missLong, t.fairways], [3, 1, 1, 1]);
});

check('weakness ranking and trend rule', () => {
  const r = () => ({ shots: [S({ endLie: 'holed', endDist: 0, startDist: 100 })] });
  const b = weaknessBoard([r(), r(), r(), r(), { shots: [] }], 5);
  assert.equal(b.rounds, 4);
  assert.equal(b.ranked.length, 4);
  assert.equal(b.ranked[0].change, 0);
  assert.equal(weaknessBoard([r(), r(), r()], 5).ranked[0].change, null);
  assert.equal(weaknessBoard([], 5).rounds, 0);
});

const csv = `Full Swing export
Club,Carry (yds),Total (yds),Offline (ft),Club Speed (mph),Ball Speed (mph),Smash Factor,Club Path,Face Angle,Back Spin,Side Spin,Launch Angle,Group
,yds,yds,ft,mph,mph,,deg,deg,rpm,rpm,deg,
7 Iron,150,158,6 R,82,110,1.34,3.2 IO,1.0 O,6200,300 F,17,normal
7 Iron,146,154,12 L,81,108,,2.0 OI,2.5 C,6100,200 D,16,normal
7 Iron,160,168,,84,115,1.37,,,,,,hips
7 Iron,162,170,3 R,85,117,,1,0.5,5900,,,hips
Putter,10,10,,,,,,,,,,
PW,x,,,,,,,,,,,
6 Iron,170,178,2 R,,,,,,,,,normal`;

check('range import, units, letters, missing values', () => {
  const t = toTable(parseDelimited(csv));
  const m = detectRangeMapping(t.headers);
  assert.deepEqual(detectRangeUnits(t, m), { side: 'feet', dist: 'yards', speed: 'mph' });
  const r = rangeShotsFromTable(t, m, 'yards', 'mph', '', 'feet');
  assert.deepEqual([r.rowsRead, r.shots.length, r.skipped, r.suspicious], [7, 5, 2, 0]);
  const [a, b, c] = r.shots;
  assert.equal(a.carryM.toFixed(2), '137.16');
  assert.equal(a.sideM?.toFixed(2), '1.83');
  assert.equal(b.sideM?.toFixed(2), '-3.66');
  assert.deepEqual([a.pathDeg, b.pathDeg, a.faceDeg, b.faceDeg, b.sidespin, a.sidespin], [3.2, -2, 1, -2.5, -200, 300]);
  assert.equal(a.clubSpeedKmh?.toFixed(1), '132.0');
  assert.equal(c.sideM, null);          // missing is not zero
  assert.equal(c.pathDeg, null);
  assert.equal(c.group, 'hips');
  assert.equal(parsePath('2 OI'), -2);
  assert.equal(parseSide('L 5'), -5);
  const rep = rangeReport(r.shots);
  const i7 = rep.find((x) => x.club === '7i')!;
  assert.equal(i7.n, 4);
  assert.equal(i7.sideN, 3);
  assert.equal(i7.smash?.toFixed(3), '1.355');
  assert.equal(clubGaps(rep).length, 1);
  const cmp = compareGroups(r.shots, '7i', 'normal', 'hips');
  assert.deepEqual([cmp.countA, cmp.countB, cmp.small], [2, 2, true]);
  r.shots[2].excluded = true;
  assert.equal(rangeReport(r.shots).find((x) => x.club === '7i')!.n, 3);
});

check('range trends by week', () => {
  const shot = (club: string, path: number | null, carry = 150, excluded = false): any =>
    ({ club, group: '', carryM: carry, totalM: null, sideM: null, clubSpeedKmh: null, ballSpeedKmh: null, smash: null, pathDeg: path, faceDeg: null, backspin: null, sidespin: null, launchDeg: null, excluded });
  assert.equal(weekStartOf('2026-12-09T12:00:00'), '2026-12-07');   // Wednesday -> Monday
  assert.equal(weekStartOf('2026-12-13T12:00:00'), '2026-12-07');   // Sunday belongs to the week before
  const w1 = { date: '2026-12-01T12:00:00', shots: [shot('7i', -4), shot('7i', -4), shot('7i', -4), shot('7i', 9, 150, true), shot('7i', null), shot('PW', 1)] };
  const w1b = { date: '2026-12-03T12:00:00', shots: [shot('7i', -2), shot('7i', -2), shot('7i', -2)] };
  const w2 = { date: '2026-12-10T12:00:00', shots: [shot('7i', 0), shot('7i', 0), shot('7i', 0), shot('7i', 0)] };
  const tr = rangeTrends([w1, w1b, w2]);
  assert.deepEqual(tr.map((x) => x.club), ['7i']);                  // PW has one week only
  const t7 = tr[0];
  assert.equal(t7.weeks.length, 2);
  assert.equal(t7.weeks[0].sessions, 2);
  assert.equal(t7.weeks[0].shots, 7);                               // mishit left out
  assert.equal(t7.weeks[0].n.path, 6);                              // missing path is not counted as zero
  assert.equal(t7.weeks[0].values.path, -3);
  assert.equal(t7.change.path, 3);
  assert.equal(t7.weeks[0].values.face, null);                      // no face data: no value, not zero
  assert.equal(t7.change.face, null);
  const few = rangeTrends([{ date: '2026-12-01T12:00:00', shots: [shot('7i', -4), shot('7i', -4)] }, w2]);
  assert.equal(few.length, 0);                                      // under 3 shots in a week: week not shown
});

check('score kinds for scorecard colours', () => {
  assert.equal(scoreKind(2, 4), 'eagle');
  assert.equal(scoreKind(1, 4), 'eagle');
  assert.equal(scoreKind(3, 4), 'birdie');
  assert.equal(scoreKind(4, 4), 'par');
  assert.equal(scoreKind(5, 4), 'bogey');
  assert.equal(scoreKind(6, 4), 'double');
  assert.equal(scoreKind(9, 4), 'double');
  assert.equal(scoreKind(4, null), null);       // unknown par: no colour guessed
  assert.equal(scoreKind(4, undefined), null);
});

check('round export as CSV', () => {
  const round: any = { id: 1, course: 'Test, "Club"', playedAt: '2026-12-13T10:00:00Z', holes: 3, parTotal: 12, kind: 'practice' };
  const shots = [
    S({ hole: 1, shotNo: 1, club: 'Driver', startDist: 380, endDist: 120.456, missDir: 'left' }),
    S({ hole: 1, shotNo: 2, club: '9i', startLie: 'fairway', startDist: 120.456, endLie: 'holed', endDist: 0 }),
  ];
  const csv = roundToCsv({ round, shots, scores: { 1: 2, 2: 5 } });
  const lines = csv.replace('﻿', '').trim().split('\r\n');
  assert.equal(lines.length, 4);                                  // header, two shots, hole 2 score only; hole 3 has nothing
  assert.ok(lines[0].startsWith('course,date,hole,par,hole_strokes'));
  assert.ok(lines[1].startsWith('"Test, ""Club""",2026-12-13,1,4,2,1,Driver,tee,380,fairway,120.46'));
  assert.ok(lines[1].includes(',left,'));
  assert.ok(lines[3].endsWith(',,,,,,,,'));                       // no shots: empty cells, not zeros
  assert.equal(lines[3].split(',').length, 15);
  assert.equal(csvText('=SUM(A1)'), "'=SUM(A1)");                 // spreadsheet formulas are defused
});

check('club suggestion from own carry numbers', () => {
  const rep: any = [{ club: '7i', n: 8, carryMedian: 140 }, { club: '9i', n: 6, carryMedian: 118 }, { club: 'PW', n: 3, carryMedian: 100 }];
  const dist: any = [{ id: 1, club: 'PW', carry: 105, recordedAt: '2026-01-01' }, { id: 2, club: 'PW', carry: 100, recordedAt: '2026-02-01' }, { id: 3, club: '5i', carry: 165, recordedAt: '2026-01-01' }];
  const table = buildCarryTable(rep, dist);
  assert.equal(table.find((x) => x.club === 'PW')!.source, 'distances');       // 3 range shots are too few
  assert.equal(table.find((x) => x.club === 'PW')!.carryM, 100);                // latest saved distance
  assert.equal(table.find((x) => x.club === '7i')!.source, 'range');
  assert.equal(suggestClub(138, table, { lie: 'fairway', par: 4 })!.club, '7i');
  assert.equal(suggestClub(120, table, { lie: 'rough', par: 4 })!.club, '9i');
  assert.equal(suggestClub(250, table, { lie: 'fairway', par: 5 }), null);      // nothing close: no guess
  assert.equal(suggestClub(25, table, { lie: 'fringe', par: 4 }), null);        // a chip is not on the range list
  assert.equal(suggestClub(140, table, { lie: 'green', par: 4 }), null);        // putter is chosen elsewhere
  assert.equal(suggestClub(140, table, { lie: 'tee', par: 4 }), null);          // driver stays the default off a par 4 tee
  assert.equal(suggestClub(140, table, { lie: 'tee', par: 3 })!.club, '7i');
  assert.equal(suggestClub(140, [], { lie: 'fairway' }), null);
});

check('course import from a table, rows of numbers, request link', () => {
  const grid = parseDelimited(courseTemplateCsv());
  const r = courseFromGrid(grid);
  assert.ok('course' in r);
  if ('course' in r) {
    assert.equal(r.course.holes.length, 18);
    assert.deepEqual(r.course.tees.map((x) => x.color), ['white', 'yellow', 'red']);
    assert.equal(r.course.tees[0].men.cr, 72.1);
    assert.equal(r.course.tees[2].women.sr, 128);
    assert.equal(r.course.tees[0].women.cr, null);                              // missing is not zero
    assert.equal(r.course.tees[0].lengths.length, 18);
    const course: any = {
      id: 'x', name: 'Example', country: 'HU',
      holes: r.course.holes,
      tees: r.course.tees.map((t, i) => ({ id: String(i), color: t.color, lengths: t.lengths, ratings: [{ gender: 'men', cr: t.men.cr ?? 0, sr: t.men.sr ?? 0 }] })),
    };
    assert.deepEqual(validateCourse(course).filter((m: any) => /par|si|lengths/.test(m.k)), []);
  }
  assert.deepEqual(courseFromGrid([['a', 'b']]), { error: 'noHeader' });
  assert.deepEqual(courseFromGrid([['hole', 'par', 'white'], ['1', '4', '300']]), { error: 'columns' });
  assert.deepEqual(courseFromGrid([['Hole', 'Par', 'SI', 'Fehér (m)'], ['1', '4', '1', '300']]), { error: 'holeCount' });
  const nine = [['Hole', 'Par', 'SI', 'Fehér (m)'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), '4', String(i * 2 + 1), '300,5'])];
  const n9 = courseFromGrid(nine);
  assert.ok('course' in n9 && n9.course.tees[0].color === 'white' && n9.course.tees[0].lengths[0] === 300.5);   // Hungarian names and decimal comma
  assert.deepEqual(parseRow('4 4 3 5', 4), [4, 4, 3, 5]);
  assert.deepEqual(parseRow('4435', 4), [4, 4, 3, 5]);
  assert.equal(parseRow('4 4 3', 4), null);
  assert.equal(parseRow('', 4), null);
  const url = courseRequestUrl('Test & Club', 'HU');
  assert.ok(url.startsWith('mailto:info@playbyplay.hu?subject='));
  assert.ok(url.includes(encodeURIComponent('Course name: Test & Club')));
});

check('club numbers and session dates', () => {
  const rep: any = [{ club: '7i', n: 8, carryMedian: 140, carrySd: 5, smash: 1.4 }, { club: '9i', n: 3, carryMedian: 118, carrySd: 4, smash: null }, { club: 'SW', n: 2, carryMedian: 70, carrySd: null, smash: null }];
  const dist: any = [{ id: 1, club: '9i', carry: 120, recordedAt: '2026-02-01' }, { id: 2, club: '5i', carry: 165, recordedAt: '2026-01-01' }];
  const rows = clubNumbers(rep, dist);
  assert.deepEqual(rows.map((r) => r.club), ['5i', '7i', '9i', 'SW']);        // fixed club order, only clubs with data
  const by = (c: string) => rows.find((r) => r.club === c)!;
  assert.deepEqual([by('7i').source, by('7i').carryM], ['range', 140]);
  assert.deepEqual([by('9i').source, by('9i').carryM, by('9i').n], ['distances', 120, 3]);   // 3 range shots are too few: saved distance shown
  assert.deepEqual([by('5i').source, by('5i').n, by('5i').carrySd], ['distances', 0, null]);
  assert.deepEqual([by('SW').source, by('SW').carryM], ['few', 70]);          // only a couple of range shots and nothing saved: marked as few
  assert.equal(by('9i').savedCarryM, 120);
  assert.equal(parseDateInput('2026-02-30'), null);                           // not a real date
  assert.equal(parseDateInput('nope'), null);
  assert.equal(toDateInput(parseDateInput('2026-12-13')!), '2026-12-13');
  assert.equal(toDateInput(parseDateInput('13.12.2026')!), '2026-12-13');
  assert.equal(toDateInput(parseDateInput('2026.12.13.')!), '2026-12-13');
});

check('signals rank drills and give reasons', () => {
  const tee: any = { attempts: 12, fairways: 4, missLeft: 1, missRight: 7, missShort: 0, missLong: 0 };
  const gir: any = { holes: 10, hit: 3, missed: { left: 1, right: 1, short: 3, long: 0, total: 5 } };
  const greens: any = { holes: 10, threePuttHoles: 3, bands: [{ loM: 0, hiM: 1, putts: 6, made: 6 }, { loM: 1, hiM: 2, putts: 10, made: 5 }] };
  const range: any = [{ club: '7i', n: 6, faceToPath: 4, path: -5 }, { club: 'Driver', n: 3, faceToPath: 9, path: -9 }];
  const sigs = findSignals({ profile: { ...DEFAULT_PROFILE, faults: ['earlyExt'] }, tee, gir, greens, range });
  assert.deepEqual(sigs.map((s) => s.tag), ['missRight', 'outToIn', 'missShort', 'threePutt', 'openFace', 'earlyExt', 'shortPutts']);
  const tee1 = rankDrills(DRILLS.filter((d) => d.category === 'tee'), 'tee', sigs);
  assert.ok(tee1[0].why && tee1[0].drill.tags.includes('missRight'));
  assert.equal(tee1[tee1.length - 1].why, null);
  const few = findSignals({ profile: DEFAULT_PROFILE, tee: { ...tee, missRight: 2, missLeft: 1 }, gir: { holes: 0, hit: 0, missed: { left: 0, right: 0, short: 0, long: 0, total: 0 } }, greens: { holes: 2, threePuttHoles: 2, bands: [] } as any });
  assert.equal(few.length, 0);       // too little data: no pattern claimed
  const plan = buildWeeklyPlan({ ...DEFAULT_PROFILE, faults: ['earlyExt'] }, diagnose([]), [], { signals: sigs });
  assert.ok(plan.sessions.some((s) => Object.keys(s.drillWhy ?? {}).length > 0));
});

check('before and after a drill', () => {
  const R = (day: string, fw: number) => ({ round: { id: 1, playedAt: day + 'T10:00:00Z', holes: 18, parTotal: 72, course: '', kind: 'practice' as const }, shots: Array.from({ length: 10 }, (_, i) => S({ hole: i + 1, endLie: i < fw ? 'fairway' : 'rough' })) });
  const rounds = [R('2026-12-20', 7), R('2026-12-18', 7), R('2026-12-15', 7), R('2026-11-03', 3), R('2026-11-01', 4), R('2026-10-20', 2), R('2026-11-20', 9)];
  const log: any = { category: 'tee', loggedAt: '2026-11-10T09:00:00Z' };
  const e = drillEffects(rounds, [log])[0];
  assert.deepEqual([e.enough, e.roundsBefore, e.roundsAfter, e.before, e.after], [true, 3, 4, 0.3, 0.75]);
  assert.equal(drillEffects(rounds, [{ ...log, loggedAt: '2026-12-19T09:00:00Z' }])[0].enough, false);
});

check('every drill and gym card has its text in both languages', () => {
  const dicts: any[] = [{ ...en, ...drillMoreEn }, { ...hu, ...drillMoreHu }];
  for (const d of DRILLS) {
    const keys = ['name', 'goal', 'rule', 'setup', ...Array.from({ length: d.steps }, (_, i) => `step.${i + 1}`)];
    for (const k of keys) for (const dict of dicts) assert.ok(dict[`drill.${d.id}.${k}`], `drill.${d.id}.${k}`);
  }
  const ex = (id: string) => GYM_BY_ID[id];
  for (const e of GYM_LIBRARY) {
    for (const k of ['', '.setup', '.how', '.success']) for (const dict of [gymEn, gymHu]) assert.ok(dict[`gym.ex.${e.id}${k}`], `${e.id}${k}`);
  }
  assert.equal(drillText(DRILLS.find((x) => x.id === 'app-distance-ladder')!, makeT('en'), 'imperial').dose, 'Dose: 3 × 5 balls, about 15 min');
  assert.equal(prescription(ex('side-plank'), makeT('en')), '3 × 30 s each side');
  const p: any = { faults: ['earlyExt'], gymWishes: ['backCare'], injuries: [] };
  assert.equal(gymWhy(ex('hip-thrust'), p)?.k, 'gymwhy.fault');
  assert.equal(gymWhy(ex('dead-bug'), p)?.k, 'gymwhy.backCare');
  assert.equal(gymWhy(ex('mb-throw'), p), null);          // no reason invented
  assert.equal(gymWhy(ex('mb-throw'), { ...p, gymWishes: ['power'] })?.k, 'gymwhy.wish');
});

check('gym library: tags are valid and every exercise has a card', () => {
  const ids = GYM_LIBRARY.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'unique ids');
  assert.ok(ids.length >= 60 && ids.length <= 100, `library size ${ids.length}`);
  assert.deepEqual([...GYM_CARD_IDS].sort(), [...ids].sort(), 'card text for exactly the library');
  for (const e of GYM_LIBRARY) {
    assert.ok(e.muscles.length > 0 && e.goals.length > 0, `${e.id} tags`);
    for (const f of e.faults) assert.ok((FAULTS as readonly string[]).includes(f), `${e.id} fault ${f}`);
    for (const a of e.avoid) assert.ok((BODY_AREAS as readonly string[]).includes(a), `${e.id} avoid ${a}`);
    for (const g of e.goals) assert.ok((GYM_WISHES as readonly string[]).includes(g), `${e.id} goal ${g}`);
    assert.ok(e.kind !== 'weight' || e.step > 0, `${e.id} needs a kg step`);
    assert.ok(e.repsLow <= e.repsHigh && e.sets >= 2, `${e.id} dose`);
  }
  for (const w of GYM_WISHES) assert.ok(GYM_LIBRARY.some((e) => e.goals.includes(w)), `goal ${w} has exercises`);
  // Never a literal distance unit in card text; kg is fine
  for (const [k, v] of Object.entries({ ...gymEn, ...gymHu })) assert.ok(!/\d\s?(m|yd|ft|cm)(?!\p{L})/u.test(v), `${k}: ${v}`);
});

check('gym planner filters by profile', () => {
  const ids = (xs: { ex: { id: string } }[]) => xs.map((x) => x.ex.id);
  // Nothing told: the original workouts, so logged history carries on
  assert.deepEqual(ids(gymSession('strength', null)), ['squat', 'deadlift', 'bench-press', 'barbell-row', 'split-squat', 'pallof']);
  // Classic barbell lifts exist, need the gym kit, and drop out for the areas they load
  for (const id of ['deadlift', 'bench-press', 'overhead-press', 'barbell-row', 'pull-up']) assert.equal(GYM_BY_ID[id].equip, 'gym', id);
  assert.deepEqual(ids(gymSession('power', null)), ['mb-throw', 'box-jump', 'woodchop', 'landmine']);
  assert.deepEqual(ids(gymSession('mobility', null)), ['thoracic', 'hip-9090', 'shoulder-car', 'ankle-rocks', 'dead-bug', 'side-plank']);
  const base: any = { ...DEFAULT_PROFILE, gymDaysPerWeek: 2 };
  assert.ok(!gymSession('strength', { ...base, injuries: ['back'] }).some((x) => x.ex.id === 'deadlift'));
  assert.ok(!gymSession('strength', { ...base, injuries: ['shoulder'] }).some((x) => x.ex.id === 'bench-press'));
  // Bodyweight only
  for (const tpl of ['strength', 'power', 'mobility'] as const) {
    const s = gymSession(tpl, { ...base, equipment: [] });
    assert.ok(s.length >= 4, `${tpl} bodyweight has enough`);
    assert.ok(s.every((x) => x.ex.equip === 'none'), `${tpl} bodyweight only`);
  }
  assert.ok(gymSession('strength', { ...base, hasGym: false }).every((x) => x.ex.equip === 'none'));
  // Bands only: band or bodyweight
  assert.ok(gymSession('power', { ...base, equipment: ['band'] }).every((x) => x.ex.equip === 'none' || x.ex.equip === 'band'));
  // Sore knee: nothing that loads the knee
  for (const tpl of ['strength', 'power', 'mobility'] as const) {
    assert.ok(gymSession(tpl, { ...base, injuries: ['knee'] }).every((x) => !x.ex.avoid.includes('knee')), `${tpl} knee`);
  }
  // Beginner: nothing harder
  assert.ok(gymSession('strength', { ...base, gymLevel: 1 }).every((x) => x.ex.level === 1));
  // A wish adds a matching exercise; a named fault ranks its exercises first
  assert.ok(gymSession('strength', { ...base, gymWishes: ['shoulders'] }).some((x) => x.ex.pattern === 'shoulder'));
  assert.ok(gymSession('mobility', { ...base, gymWishes: ['balance'] }).some((x) => x.ex.pattern === 'balance'));
  assert.ok(gymSession('strength', { ...base, faults: ['slide'] }).filter((x) => x.ex.faults.includes('slide')).length >= 3);
  // One gym day a week: a mobility exercise is added, with its reason
  const one = gymSession('strength', { ...base, gymDaysPerWeek: 1 });
  assert.equal(one[one.length - 1].ex.cat, 'mobility');
  assert.equal(one[one.length - 1].extra?.k, 'gymwhy.oneDay');
  // Same profile, same list (so weights can progress)
  assert.deepEqual(ids(gymSession('power', base)), ids(gymSession('power', base)));
});

check('strokes gained baseline tables', () => {
  const yd = 0.9144;
  assert.equal(expectedStrokes('green', 3 * 0.3048).toFixed(2), '1.04');
  assert.equal(expectedStrokes('fairway', 150 * yd).toFixed(2), '2.94');
  assert.equal(expectedStrokes('holed', 0), 0);
  assert.equal(expectedStrokes('fairway', 700).toFixed(2), '4.94');           // clamped at the end of the table
  const hole = [
    S({ startLie: 'tee', startDist: 380 * yd, endLie: 'fairway', endDist: 150 * yd }),
    S({ shotNo: 2, startLie: 'fairway', startDist: 150 * yd, endLie: 'green', endDist: 3.048 }),
    S({ shotNo: 3, startLie: 'green', startDist: 3.048, endLie: 'green', endDist: 0.3 }),
    S({ shotNo: 4, startLie: 'green', startDist: 0.3, endLie: 'holed', endDist: 0 }),
  ];
  const sum = hole.map((s) => shotStrokesGained(s).sg).reduce((a, b) => a + b);
  assert.ok(Math.abs(sum - (expectedStrokes('tee', 380 * yd) - 4)) < 1e-9);   // gains add up to expected minus score
});

check('drill setup diagrams', () => {
  const noLayout = ['tee-hip-wall', 'tee-slow-tempo', 'app-stable-base'];
  const ids = DRILLS.map((d) => d.id);
  for (const id of Object.keys(DIAGRAMS)) assert.ok(ids.includes(id), `unknown drill ${id}`);
  for (const d of DRILLS.slice(0, 17)) assert.equal(!!DIAGRAMS[d.id], !noLayout.includes(d.id), `diagram presence for ${d.id}`);   // the first 17; the generated ones have no picture yet
  const keys = new Set(Object.keys(en));
  for (const [id, shapes] of Object.entries(DIAGRAMS)) {
    for (const s of shapes) {
      assert.ok(SHAPE_KINDS.includes(s.k), `${id} kind ${s.k}`);
      for (const v of [s.x, s.y, s.x2, s.y2]) assert.ok(v === undefined || (v >= 0 && v <= 100), `${id} coordinate`);
      if (NEEDS_END.includes(s.k)) assert.ok(s.x2 !== undefined && s.y2 !== undefined, `${id} end point`);
      if (s.label) { assert.ok(keys.has(s.label), `${id} label key ${s.label}`); assert.ok(s.label in hu, `${id} hu ${s.label}`); }
    }
  }
  // A labelled distance must come from a number the drill really has
  const t = makeT('en');
  for (const d of DRILLS) for (const s of DIAGRAMS[d.id] ?? []) {
    if (s.p) assert.ok(drillText(d, t, 'metric').setup.length > 0 && JSON.stringify(drillNums(d)).includes(`"${s.p}"`), `${d.id} number ${s.p}`);
  }
});

check('My Game sections show data only when recorded', () => {
  const none = greenSectionsWithData(summarizeGreens([]), summarizeTee([]), summarizeGir([]));
  assert.deepEqual(none, { tee: false, approach: false, around: false, putting: false });
  const tee = greenSectionsWithData(summarizeGreens([]), summarizeTee([S({ endLie: 'rough', missDir: 'short' })]), summarizeGir([]));
  assert.equal(tee.tee, true);
  assert.equal(tee.putting, false);
});

check('round board, hole history and tee colours', () => {
  const par = (h: number) => (h === 3 ? null : 4);
  const b = roundBoard({ 1: 5, 2: 4 }, par, [], 18);
  assert.deepEqual([b.thru, b.strokes, b.toPar], [2, 9, 1]);
  assert.equal(b.fairways, null);          // nothing recorded is not zero
  assert.equal(b.puttsPerHole, null);
  assert.equal(roundBoard({ 3: 4 }, par, [], 18).toPar, null);   // unknown par: no to-par
  assert.equal(roundBoard({}, par, [], 18).toPar, null);
  // Hole history needs 2+ supporting rounds
  const r = (score: number, miss?: 'left') => ({ scores: { 7: score }, shots: [S({ hole: 7, startLie: 'tee', missDir: miss ?? null })] });
  assert.equal(holeHistory([], 7, 4).played, 0);
  assert.equal(holeHistory([r(6, 'left')], 7, 4).notes.length, 0);          // one round: anecdote
  const h = holeHistory([r(6, 'left'), r(5, 'left'), r(4)], 7, 4);
  assert.equal(h.played, 3);
  assert.equal(h.best, 4);
  assert.ok(h.notes.some((m) => m.k === 'hole.overPar'));
  assert.ok(h.notes.some((m) => m.k === 'hole.teeSide'));
  assert.equal(holeHistory([r(4), r(4)], 8, 4).played, 0);                  // another hole
  // Tee colours: every colour mapped; black on a dark card and white on a light card get an outline
  for (const c of Object.keys(TEE_HEX)) assert.ok(TEE_HEX[c as keyof typeof TEE_HEX]);
  assert.ok(teeStyle('black', '#101820').outline);
  assert.ok(teeStyle('white', '#E9EFED').outline);
  assert.equal(teeStyle('red', '#101820').outline, null);
});

check('MuscleWiki link holds only the exercise name', () => {
  const u = muscleWikiUrl(gymEn['gym.ex.side-plank']);
  assert.ok(u.startsWith('https://www.google.com/search?q='));
  assert.ok(decodeURIComponent(u).includes('site:musclewiki.com Side plank'));
  assert.ok(!/@|profile|handicap/i.test(u));
  for (const id of GYM_CARD_IDS) assert.ok(gymEn[`gym.ex.${id}`], `English name for ${id}`);
});

check('MuscleWiki exact page only for confirmed ids, search otherwise', () => {
  assert.equal(muscleWikiLink('x', 'Side plank', { x: 'barbell-deadlift' }), 'https://musclewiki.com/exercise/barbell-deadlift?model=m');
  assert.ok(muscleWikiLink('y', 'Side plank', { x: 'a' }).includes('site%3Amusclewiki.com'));
  for (const id of Object.keys(MUSCLEWIKI_SLUGS)) assert.ok(gymEn[`gym.ex.${id}`], `confirmed slug for unknown exercise ${id}`);
});

check('typed numbers: .7 and ,7 mean 0.7', () => {
  assert.equal(parseDecimal('.7'), 0.7);
  assert.equal(parseDecimal(',7'), 0.7);
  assert.equal(parseDecimal('1,5'), 1.5);
  assert.equal(parseDecimal('152'), 152);
  assert.equal(parseDecimal('5.'), 5);
  assert.equal(parseDecimal(' -.5 '), -0.5);
  assert.ok(Number.isNaN(parseDecimal('')));
  assert.ok(Number.isNaN(parseDecimal('abc')));
  assert.ok(Number.isNaN(parseDecimal('1.2.3')));
  assert.ok(Number.isNaN(parseDecimal('.')));
});


check('gym workouts fit the time limit', () => {
  const base: any = { ...DEFAULT_PROFILE, gymDaysPerWeek: 2 };
  const lines: string[] = [];
  for (const tpl of ['strength', 'power', 'mobility'] as const) {
    for (const [name, prof] of Object.entries({ none: null, base, one: { ...base, gymDaysPerWeek: 1 }, wishes: { ...base, gymWishes: ['shoulders', 'power', 'core'], faults: ['slide'] } })) {
      const picks = gymSession(tpl, prof as any);
      const m = gymSessionMinutes(picks);
      lines.push(`${tpl}/${name}: ${picks.length} exercises, ${m} min`);
      assert.ok(m <= GYM_MAX_MINUTES, `${tpl}/${name} is ${m} min`);
      assert.ok(picks.length >= 3, `${tpl}/${name} keeps at least three exercises`);
    }
  }
  console.log(lines.join('\n'));
  for (const e of GYM_LIBRARY) assert.ok(exerciseMinutes(e) >= 2 && exerciseMinutes(e) <= 30, `${e.id} minutes`);
});

check('drill library: 20 drills for every shot type', () => {
  assert.equal(DRILLS.length, 140);
  for (const shot of ['driver', 'woods', 'irons', 'pitching', 'chipping', 'sand', 'putting']) {
    assert.equal(DRILLS.filter((d) => d.shot === shot).length, 20, `${shot} has 20 drills`);
  }
  assert.equal(new Set(DRILLS.map((d) => d.id)).size, DRILLS.length, 'unique ids');
  const dicts: any[] = [{ ...en, ...drillMoreEn }, { ...hu, ...drillMoreHu }];
  for (const d of DRILLS) {
    // every placeholder in the text has a number in both unit systems
    for (const sys of ['metric', 'imperial'] as const) {
      const nums = drillNums(d, sys);
      for (const dict of dicts) {
        for (const k of Object.keys(dict).filter((k) => k.startsWith(`drill.${d.id}.`))) {
          for (const m of String(dict[k]).matchAll(/\{(\w+)\}/g)) assert.ok(m[1] in nums, `${k} needs {${m[1]}} (${sys})`);
        }
      }
    }
    assert.ok(d.minutes >= 5 && d.minutes <= 30, `${d.id} minutes`);
    // Hungarian uses a decimal comma in numbers like 1,5, never 1.5
    for (const k of Object.keys(drillMoreHu).filter((k) => k.startsWith(`drill.${d.id}.`))) assert.ok(!/\d\.\d/.test(drillMoreHu[k]), `${k} decimal point in Hungarian`);
  }
});

// form pictures: every cue has wrong/right text in both languages, a wrong pose that differs, and finite joints inside the panel
for (const [exId, set] of Object.entries(FORM_CUES)) {
  assert.ok(gymEn[`gym.ex.${exId}`], `form cues for unknown exercise ${exId}`);
  for (const cue of set.cues) {
    for (const part of ['name', 'wrong', 'right']) {
      const k = `form.${exId}.${cue.id}.${part}`;
      assert.ok((en as Record<string, string>)[k] && (hu as Record<string, string>)[k], `missing form text ${k}`);
    }
    assert.ok(Object.keys(cue.wrong).length > 0, `cue ${cue.id} has no wrong pose`);
    for (const wrong of [true, false]) {
      for (const pt of Object.values(joints(poseFor(set, cue, wrong)))) {
        assert.ok((pt as number[]).every((v: number) => Number.isFinite(v) && v > -5 && v < 105), `joint outside panel in ${exId}/${cue.id}`);
      }
    }
  }
}
console.log('ok form pictures');

// progress: direction from the last three sessions against the three before, honest about too little data
{
  const S = (a: number, k: number) => ({ attempts: a, successes: k });
  assert.equal(trendOf([]).arrow, null);
  assert.equal(trendOf([S(10, 5)]).arrow, null, 'one session shows no direction');
  const up = trendOf([S(10, 4), S(10, 4), S(10, 4), S(10, 7), S(10, 7), S(10, 7)]);
  assert.equal(up.arrow, 'up'); assert.equal(up.delta, 30); assert.equal(up.pct, 70);
  assert.equal(trendOf([S(10, 7), S(10, 7), S(10, 7), S(10, 4), S(10, 4), S(10, 4)]).arrow, 'down');
  assert.equal(trendOf([S(10, 5), S(10, 5), S(10, 5), S(10, 5), S(10, 6), S(10, 5)]).arrow, 'flat');
  assert.equal(trendOf([S(2, 1), S(10, 7)]).arrow, null, 'too few attempts in a window');
  // level: two sessions at or above the target = level up; heading down and under target = basics
  const t60 = trendOf([S(10, 6), S(10, 6)]);
  assert.equal(levelOf([S(10, 6), S(10, 7)], 60, t60), 'levelUp');
  assert.equal(levelOf([S(10, 6), S(10, 5)], 60, t60), 'keep');
  assert.equal(levelOf([], 60, trendOf([])), 'none');
  const dn = trendOf([S(10, 8), S(10, 8), S(10, 8), S(10, 4), S(10, 4), S(10, 3)]);
  assert.equal(levelOf([S(10, 8), S(10, 8), S(10, 8), S(10, 4), S(10, 4), S(10, 3)], 70, dn), 'basics');
  assert.equal(raisedTarget(90), PROGRESS_RULES.targetMax);
  // every shot type has a suggested target and a basics drill of the same shot type
  for (const shot of SHOT_TYPES) {
    assert.ok(DEFAULT_TARGET[shot] >= 30 && DEFAULT_TARGET[shot] <= 80, `target ${shot}`);
    assert.equal(DRILL_BY_ID[BASICS_DRILL[shot]]?.shot, shot, `basics drill for ${shot}`);
  }
  // a drill log counts in its shot type's area; unknown drills are ignored
  const log = (drillId: string, id: number, ok: number) => ({ id, drillId, category: 'putting' as const, loggedAt: `2026-12-0${id}T10:00:00Z`, attempts: 10, successes: ok, feeling: 3 as const, note: '' });
  assert.equal(drillAreaTrend([log('putt-gate-3ft', 1, 5), log('gone-drill', 2, 10)], 'putting').sessions, 1);
  assert.equal(drillAreaTrend([log('putt-gate-3ft', 1, 5)], 'driver').sessions, 0);
  // rounds: fewer putts per hole is an up arrow; a missing metric is never zero
  const noShots = { round: { id: 1, course: 'x', playedAt: '2026-12-01', holes: 18, parTotal: 72, kind: 'practice' as const }, shots: [] };
  assert.equal(roundTrend('putting', [noShots]).value, null);
  assert.equal(roundTrend('sand', [noShots]).value, null);
}
console.log('ok progress arrows, targets and levels');

// typed round date: federation style, day-month-year, real dates only, never the future
{
  const now = new Date(2026, 11, 23, 9, 0, 0);
  const day = (iso: string | null) => (iso ? new Date(iso).getDate() + '.' + (new Date(iso).getMonth() + 1) + '.' + new Date(iso).getFullYear() : null);
  assert.equal(day(parseRoundDate('2026-10-18', now)), '18.10.2026');
  assert.equal(day(parseRoundDate('2026.10.18.', now)), '18.10.2026');
  assert.equal(day(parseRoundDate('18.10.2026', now)), '18.10.2026');
  assert.equal(parseRoundDate('2026-02-31', now), null);
  assert.equal(parseRoundDate('2027-01-01', now), null);
  assert.equal(parseRoundDate('hello', now), null);
  assert.ok(parseRoundDate(todayText(now), now), 'today is allowed');
}
console.log('ok round date input');

// score stats from the Botaniq card the owner sent (R2, 2026-10-18): gross 74 on par 72
{
  const holes = [[4, 11], [4, 13], [3, 17], [4, 7], [5, 15], [4, 5], [4, 3], [3, 9], [5, 1], [4, 6], [3, 10], [4, 8], [4, 18], [5, 4], [4, 12], [5, 16], [3, 14], [4, 2]].map(([par, si]) => ({ par, si }));
  const g = [5, 5, 4, 3, 4, 5, 5, 3, 4, 4, 4, 4, 3, 4, 4, 5, 4, 4];
  const sc: Record<number, number> = Object.fromEntries(g.map((s, i) => [i + 1, s]));
  const st = scoreStats(sc, holes, 18);
  assert.equal(st.gross, 74); assert.equal(st.toPar, 2); assert.equal(st.front, 38); assert.equal(st.back, 36);
  assert.deepEqual(st.counts, { eagleOrBetter: 0, birdie: 5, par: 6, bogey: 7, doubleOrWorse: 0 });
  // the page shows Netto 70 for the owner's playing handicap of 4 on that day: 4 strokes on the 4 hardest holes
  const recv = strokesPerHole(4, holes) as number[];
  assert.equal(recv.reduce((a, b) => a + b, 0), 4); assert.deepEqual([8, 6, 17, 13, 2].map((i) => recv[i]), [1, 1, 1, 1, 0]);
  assert.equal(netResult(sc, holes, 4)?.net, 70);
  assert.equal(netResult({ 1: 5 }, holes, 4), null, 'net needs every hole');
  assert.equal(netResult(sc, holes, -1), null, 'plus handicap is not estimated');
  // missing par never counts as zero
  assert.equal(scoreStats({ 1: 5 }, null, 18).toPar, null);
  assert.equal(scoreStats({ 1: 5 }, null, 18).counts, null);
}
console.log('ok score stats and net');

// Golfigo paste: the owner's R2 card (2026-10-18, Botaniq) in three possible copy layouts, plus a made-up second round
{
  const par1 = [4, 4, 3, 4, 5, 4, 4, 3, 5], si1 = [11, 13, 17, 7, 15, 5, 3, 9, 1], g1 = [5, 5, 4, 3, 4, 5, 5, 3, 4];
  const par2 = [4, 3, 4, 4, 5, 4, 5, 3, 4], si2 = [6, 10, 8, 18, 4, 12, 16, 14, 2], g2 = [4, 4, 4, 3, 4, 4, 5, 4, 4];
  const H = 'R2 (2026.10.18.) Botaniq Máriavölgyi Golf Klub';
  const rowsA = (cells: string) => cells; void rowsA;
  const lines = [
    '#', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(String), 'Out',
    'PAR', ...par1.map(String), '36', 'SI', ...si1.map(String), '/', '/',
    'Nettó', '5', '5', '4', '3', '4', '5', '4', '3', '3', '36',
    'Bruttó', ...g1.map(String), '38', 'Score', ...g1.map(String), '38',
    '#', ...[10, 11, 12, 13, 14, 15, 16, 17, 18].map(String), 'In', 'Σ',
    'PAR', ...par2.map(String), '36', '72', 'SI', ...si2.map(String), '/', '/',
    'Nettó', '4', '4', '4', '3', '3', '4', '5', '4', '3', '34', '70',
    'Bruttó', ...g2.map(String), '36', '74', 'Score', ...g2.map(String), '36', '74',
  ];
  const layouts: Record<string, string> = {
    oneCellPerLine: `${H}\n${lines.join('\n')}`,
    spaces: `${H}\n${lines.join(' ')}`,
    wholeLine: `${H} ${lines.join(' ')}`,
    tabRows: `${H}\n` + lines.join('\t').replace(/\t(#|PAR|SI|Nettó|Bruttó|Score)(?=\t)/g, '\n$1'),
  };
  for (const [name, text] of Object.entries(layouts)) {
    const r = parseGolfigoPaste(`Verseny\n2026.10.17.\nBotaniq MidAm Masters\n${text}`);
    assert.equal(r.length, 1, name);
    assert.equal(r[0].date, '2026-10-18', name); assert.equal(r[0].courseName, 'Botaniq Máriavölgyi Golf Klub', name);
    assert.equal(r[0].holes, 18, name);
    assert.deepEqual(r[0].gross, [...g1, ...g2], name); assert.deepEqual(r[0].pars, [...par1, ...par2], name); assert.deepEqual(r[0].si, [...si1, ...si2], name);
    assert.deepEqual(r[0].warnings, [], name);
  }
  // a dash is "no score", never zero; a wrong printed total is flagged; two rounds are both found
  const bad = layouts.oneCellPerLine.replace('Bruttó\n5\n5\n4', 'Bruttó\n-\n5\n4').replace('Score\n5\n5\n4', 'Score\n-\n5\n4').replace(/\n74\n/g, '\n75\n');
  const rb = parseGolfigoPaste(bad)[0];
  assert.equal(rb.gross[0], null); assert.ok(rb.warnings.includes('missing')); assert.ok(rb.warnings.includes('sums'));
  const two = parseGolfigoPaste(`R2 (2026.10.18.) Botaniq\n${lines.join('\n')}\nR1 (2026.10.17.) Botaniq\n${lines.join('\n')}`);
  assert.deepEqual(two.map((x) => x.date), ['2026-10-18', '2026-10-17']);
  assert.deepEqual(parseGolfigoPaste('nothing useful here'), []);
  assert.ok(sameCourseName('Botaniq Máriavölgyi Golf Klub', 'botaniq mariavolgyi golf klub'));
  assert.ok(!sameCourseName('Old Lake Golf Club', 'Botaniq Máriavölgyi Golf Klub'));
}
assert.ok(isGolfigoUrl('https://mastergoodmgsz.golfigo.com/hu/'));
assert.ok(isGolfigoUrl('https://challenges.cloudflare.com/cdn-cgi/x'));
assert.ok(!isGolfigoUrl('https://golfigo.com.evil.example/hu/'));
assert.ok(!isGolfigoUrl('http://mastergoodmgsz.golfigo.com/'));
assert.ok(!isGolfigoUrl('https://example.com/'));
{
  // card seen on the owner's phone 2026-12-24: title without R number, Bruttó = Stableford points, Score = strokes
  const row = (label: string, v: (number | string)[]) => [label, ...v].join('\t');
  const card = [
    'R1 (2026.08.28.) Zala Springs Golf Resort',
    '2026.09.24. Botaniq Máriavölgyi Golf Klub',
    ['#', 1, 2, 3, 4, 5, 6, 7, 8, 9, 'Out'].join('\t'),
    row('PAR', [4, 4, 3, 4, 5, 4, 4, 3, 5, 36]), row('SI', [11, 13, 17, 7, 15, 5, 3, 9, 1]), ['', '', '', '', '', '/', '/', '', '/'].join('\t'),
    row('Nettó', [1, 2, 0, 2, 3, 2, 3, 2, 2, 17]), row('Bruttó', [1, 2, 0, 2, 3, 1, 2, 2, 1, 14]), row('Score', [5, 4, 5, 4, 4, 5, 4, 3, 6, 40]),
    ['#', 10, 11, 12, 13, 14, 15, 16, 17, 18, 'In', 'Σ'].join('\t'),
    row('PAR', [4, 3, 4, 4, 5, 4, 5, 3, 4, 36, 72]), row('SI', [6, 10, 8, 18, 4, 12, 16, 14, 2]), ['', '', '', '', '/', '', '', '', '/'].join('\t'),
    row('Nettó', [2, 1, 2, 1, 2, 1, 1, 2, 3, 15, 32]), row('Bruttó', [2, 1, 2, 1, 1, 1, 1, 2, 2, 13, 27]), row('Score', [4, 4, 4, 5, 6, 5, 6, 3, 4, 41, 81]),
  ].join('\n');
  const rs = parseGolfigoPaste(card);
  assert.equal(rs.length, 1);
  assert.equal(rs[0].date, '2026-09-24');
  assert.equal(rs[0].gross.reduce<number>((a, v) => a + (v ?? 0), 0), 81);
  assert.equal(rs[0].pars.reduce<number>((a, v) => a + (v ?? 0), 0), 72);
  assert.deepEqual(rs[0].warnings, []);
    // real copy from the owner's phone: Nettó and Bruttó rows on one tab-separated line, the Score row one number per line
  const real = [
    '2026.09.24. Botaniq Máriavölgyi Golf Klub', '#\t1\t2\t3\t4\t5\t6\t7\t8\t9\tOut',
    'PAR\t4\t4\t3\t4\t5\t4\t4\t3\t5\t36', 'SI\t11\t13\t17\t7\t15\t5\t3\t9\t1', '\t\t\t\t\t\t/\t/\t\t/',
    'Nettó\t1\t2\t0\t2\t3\t2\t3\t2\t2\t17', 'Bruttó\t1\t2\t0\t2\t3\t1\t2\t2\t1\t14', 'Score', ...['5', '4', '5', '4', '4', '5', '4', '3', '6', '40'],
  ].join('\n');
  const rr = parseGolfigoPaste(real);
  assert.equal(rr.length, 1);
  assert.deepEqual(rr[0].gross, [5, 4, 5, 4, 4, 5, 4, 3, 6]);
  assert.equal(rr[0].holes, 9);
  assert.deepEqual(rr[0].warnings, []);
  // real copy from the owner's phone (2026-12-25): the second nine has no row names, only a header '10 ... 18 In Σ' and bare rows
  const both = [
    '2026.09.24. Botaniq Máriavölgyi Golf Klub',
    '#\t1\t2\t3\t4\t5\t6\t7\t8\t9 \tOut', 'PAR \t4\t4\t3\t4\t5\t4\t4\t3\t5 \t36', 'SI \t11\t13\t17\t7\t15\t5\t3\t9\t1',
    '\t\t\t\t\t\t/\t/\t  \t/', 'Nettó \t1\t2\t0\t2\t3\t2\t3\t2\t2 \t17', 'Bruttó \t1\t2\t0\t2\t3\t1\t2\t2\t1 \t14',
    'Score\t5\t4\t5\t4\t4\t5\t4\t3\t6\t40',
    '10\t11\t12\t13\t14\t15\t16\t17\t18 \tIn \tΣ', '4\t3\t4\t4\t5\t4\t5\t3\t4 \t36 \t72', '6\t10\t8\t18\t4\t12\t16\t14\t2',
    '\t\t\t\t/\t  \t  \t  \t/', '2\t1\t2\t1\t2\t1\t1\t2\t3 \t15 \t32', '2\t1\t2\t1\t1\t1\t1\t2\t2 \t13 \t27',
    '4\t4\t4\t5\t6\t5\t6\t3\t4\t41 \t81', 'Eagle', 'Birdie', 'Par', 'Bogey', 'Dupla bogey', 'Dupla bogey+',
  ].join('\n');
  const b18 = parseGolfigoPaste(both);
  assert.equal(b18.length, 1);
  assert.equal(b18[0].holes, 18, 'unlabeled second nine is read');
  assert.deepEqual(b18[0].gross, [5, 4, 5, 4, 4, 5, 4, 3, 6, 4, 4, 4, 5, 6, 5, 6, 3, 4]);
  assert.deepEqual(b18[0].pars, [4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 3, 4, 4, 5, 4, 5, 3, 4]);
  assert.deepEqual(b18[0].si, [11, 13, 17, 7, 15, 5, 3, 9, 1, 6, 10, 8, 18, 4, 12, 16, 14, 2]);
  assert.deepEqual(b18[0].warnings, [], 'Out 40, In 41 and total 81 match the scores');
  // real text from the login window (2026-12-25): a whole results page; below the card the statistics repeat 'Score' and 'PAR' as row names
  const page = 'RK\n\nVERSENYEREDMÉNYEK\nRádonyi Kristóf | HCP 3.5\nBudapest Highland Golf Club\nFelnőtt | MidAm | Férfi\nAktuális ranglista helyezés\nRanglista\tHelyezés\tPont\nÖsszesített férfi\t33.\t6150\nFelnőtt férfi\t14.\t6150\nMidAm férfi\t9.\t6150\n\nVERSENYEREDMÉNYEK\nDÍJAK\nRANGLISTA PONTOK\nVERSENYSOROZAT PONTOK\nSTATISZTIKÁK\nÉv\n2026\nVerseny\t\nMárton-napi Páros Scramble\n2026.11.14.\nZala Springs Golf Resort\n\nBOTANIQ Szezonzáró Scramble\n2026.11.08.\nBotaniq Máriavölgyi Golf Klub\n\nBotaniq MidAm Masters\n2026.10.17.\nBotaniq Máriavölgyi Golf Klub\n\nZala Springs First Final Masters 2026\n2026.10.02.\nZala Springs Golf Resort\n\n26. MASTER GOOD Magyar Klubcsapat Bajnokság\n2026.09.26.\nOld Lake Golf Club\n\nTurkish Airlines World Golf Cup 2026\n2026.09.24.\nBotaniq Máriavölgyi Golf Klub\n\n2026.09.24. Botaniq Máriavölgyi Golf Klub\n#\t1\t2\t3\t4\t5\t6\t7\t8\t9\tOut\nPAR\t4\t4\t3\t4\t5\t4\t4\t3\t5\t36\nSI\t11\t13\t17\t7\t15\t5\t3\t9\t1\t\t\n \t \t \t \t \t/\t/\t \t/\t\nNettó\t1\t2\t0\t2\t3\t2\t3\t2\t2\t17\nBruttó\t1\t2\t0\t2\t3\t1\t2\t2\t1\t14\nScore\t\n5\n4\n5\n4\n4\n5\n4\n3\n6\n40\n#\t10\t11\t12\t13\t14\t15\t16\t17\t18\tIn\tΣ\nPAR\t4\t3\t4\t4\t5\t4\t5\t3\t4\t36\t72\nSI\t6\t10\t8\t18\t4\t12\t16\t14\t2\t\t\n \t \t \t \t/\t \t \t \t/\t\nNettó\t2\t1\t2\t1\t2\t1\t1\t2\t3\t15\t32\nBruttó\t2\t1\t2\t1\t1\t1\t1\t2\t2\t13\t27\nScore\t\n4\n4\n4\n5\n6\n5\n6\n3\n4\n41\t81\nEagle  Birdie  Par  Bogey Dupla bogey  Dupla bogey+\nStatisztikáid\nScore\n+0.5 / szakasz\n+9 / 18 szakasz\nMin\t-1\nMax\t+2\nPAR 3\t+0.8\t(4)\nPAR 4\t+0.4\t(10)\nPAR 5\t+0.5\t(4)\nBirdie\n5.6%\t(1)\nPar\n44.4%\t(8)\nBogey\n44.4%\t(8)\nDouble Bogey\n5.6%\t(1)\n\n\nRaiffeisen Private Banking - MidAm Liga III.\n2026.09.20.\nHencse National Golf & Country Club\n\n14. MASTER GOOD Hungarian Mid-Amateur Open Championship powered by MET\n2026.08.28.\nZala Springs Golf Resort\n';
  const pg = parseGolfigoPaste(page);
  assert.equal(pg.length, 1, 'one expanded card in the page');
  assert.equal(pg[0].holes, 18, 'statistics rows below the card do not replace the second nine');
  assert.deepEqual(pg[0].gross, [5, 4, 5, 4, 4, 5, 4, 3, 6, 4, 4, 4, 5, 6, 5, 6, 3, 4]);
  assert.deepEqual(pg[0].pars, [4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 3, 4, 4, 5, 4, 5, 3, 4]);
  assert.deepEqual(pg[0].warnings, []);
  // team formats named in the competition are flagged so they never count as the player's own rounds
  const asTeam = (name: string) => `${name}\n2026.09.24.\nBotaniq Máriavölgyi Golf Klub\n\n` + page.slice(page.indexOf('2026.09.24. Botaniq'));
  assert.equal(parseGolfigoPaste(asTeam('Márton-napi Páros Scramble'))[0].teamFormat, 'Scramble');
  assert.equal(parseGolfigoPaste(asTeam('Bentley Budapest Kupa (Páros Best Ball)'))[0].teamFormat, 'Best Ball');
  assert.equal(parseGolfigoPaste(asTeam('Zala Four-Ball Open'))[0].teamFormat, 'Four-Ball');
  assert.equal(parseGolfigoPaste(asTeam('Turkish Airlines World Golf Cup 2026'))[0].teamFormat, undefined, 'an individual competition is not flagged');
  assert.equal(pg[0].teamFormat, undefined, 'the real card of the individual competition is not flagged');
  // two expanded cards on one page, each far below its own header: the scramble is flagged, the individual round is not
  const cardOf = (head: string) => page.slice(page.indexOf('2026.09.24. Botaniq'), page.indexOf('Raiffeisen')).replace('2026.09.24.', head);
  const list = 'Verseny\nBOTANIQ Szezonzáró Scramble\n2026.11.08.\nBotaniq Máriavölgyi Golf Klub\n\nTurkish Airlines World Golf Cup 2026\n2026.09.24.\nBotaniq Máriavölgyi Golf Klub\n\n';
  const filler = Array.from({ length: 40 }, (_, k) => `Egyéb sor ${k}`).join('\n');
  const two = parseGolfigoPaste(list + filler + '\n' + cardOf('2026.11.08.') + '\n' + cardOf('2026.09.24.'));
  assert.equal(two.length, 2);
  assert.equal(two.find((r) => r.date === '2026-11-08')?.competition, 'BOTANIQ Szezonzáró Scramble', 'the competition name is kept for the preview');
  assert.equal(two.find((r) => r.date === '2026-11-08')?.teamFormat, 'Scramble', 'scramble far below its header is flagged');
  assert.equal(two.find((r) => r.date === '2026-09-24')?.teamFormat, undefined, 'the individual round is not');
  // the same card as the in-app page reader may give it: every cell of the second nine on its own line, or the Score row only
  const front9 = both.slice(0, both.indexOf('10\t11'));
  const backCells = ['10', '11', '12', '13', '14', '15', '16', '17', '18', 'In', 'Σ',
    '4', '3', '4', '4', '5', '4', '5', '3', '4', '36', '72', '6', '10', '8', '18', '4', '12', '16', '14', '2', '/', '/',
    '2', '1', '2', '1', '2', '1', '1', '2', '3', '15', '32', '2', '1', '2', '1', '1', '1', '1', '2', '2', '13', '27',
    '4', '4', '4', '5', '6', '5', '6', '3', '4', '41', '81', 'Eagle', 'Birdie'];
  for (const sep of ['\n', ' ', '\t']) {
    const r = parseGolfigoPaste(front9 + backCells.join(sep));
    assert.equal(r[0].holes, 18, `second nine read with cells separated by ${JSON.stringify(sep)}`);
    assert.deepEqual(r[0].gross.slice(9), [4, 4, 4, 5, 6, 5, 6, 3, 4]);
    assert.deepEqual(r[0].warnings, []);
  }
  // a second nine whose numbers do not fit the fixed layout is not guessed: the round stays at 9 holes
  assert.equal(parseGolfigoPaste(front9 + backCells.slice(0, 40).join('\n') + '\nEagle')[0].holes, 9);
  // the rest of the page after the card (colour legend) must not be read as holes
  assert.equal(parseGolfigoPaste(both + '\nStatisztikáid\n1\n2\n3\n4\n5').length, 1);
console.log('ok golfigo card without R number');
}
console.log('ok golfigo paste reader');
{
  // round files: wide and long layouts, German/Hungarian headers, dashes stay missing
  const wide = roundsFromGrid(parseDelimited(roundTemplateCsv()));
  assert.ok('rounds' in wide && wide.rounds.length === 1);
  if ('rounds' in wide) {
    const r = wide.rounds[0];
    assert.equal(r.holes, 18); assert.equal(r.date, '2026-05-10'); assert.equal(r.courseName, 'Example Golf Club');
    assert.equal(r.gross.reduce<number>((a, v) => a + (v ?? 0), 0), 83);
    assert.equal(r.pars.reduce<number>((a, v) => a + (v ?? 0), 0), 72);
  }
  const long = ['Datum;Platz;Loch;Schläge;Par', ...Array.from({ length: 9 }, (_, i) => `18.10.2026;Test GC;${i + 1};${i === 3 ? '-' : 5};4`)].join('\n');
  const lr = roundsFromGrid(parseDelimited(long));
  assert.ok('rounds' in lr && lr.rounds.length === 1);
  if ('rounds' in lr) { assert.equal(lr.rounds[0].holes, 9); assert.equal(lr.rounds[0].gross[3], null); assert.ok(lr.rounds[0].warnings.includes('missing')); assert.equal(lr.rounds[0].date, '2026-10-18'); }
  assert.ok('error' in roundsFromGrid([['a', 'b'], ['1', '2']]));
  console.log('ok round file import');
}


console.log(`${n} checks passed`);

// 3D views: pure geometry only (the drawing itself needs a device)
{
  assert.deepEqual(floorPoint(50, 50), { x: 0, z: 0 });
  { const f = floorPoint(31, 74), b = pictureOf(f.x, f.z); assert.ok(Math.abs(b.x - 31) < 1e-9 && Math.abs(b.y - 74) < 1e-9, 'picture and floor coordinates convert both ways'); }
  assert.ok(floorPoint(50, 90).z > floorPoint(50, 10).z, 'player (bottom of the picture) is nearer the camera than the target');
  assert.ok(floorPoint(80, 50).x > floorPoint(20, 50).x, 'right stays right');
  const rdl = FORM_CUES.rdl;
  const j = joints(rdl.right);
  assert.ok(Math.abs(sidePoint(j.toe[0], j.toe[1]).y) < 1e-9, 'toe is on the floor');
  assert.ok(sidePoint(j.head[0], j.head[1]).y > sidePoint(j.hip[0], j.hip[1]).y - 5, 'head point is finite and above floor scale');
  const wrong = poseFor(rdl, rdl.cues[0], true);
  assert.deepEqual(lerpPose(rdl.right, wrong, 0), rdl.right);
  assert.deepEqual(lerpPose(rdl.right, wrong, 1), wrong);
  assert.equal(lerpPose(rdl.right, wrong, 0.5).bend, 16);
  for (const c of rdl.cues) assert.ok(MARKED_PARTS[c.mark].length > 0, `cue ${c.id} marks a body part`);
  for (const [id, shapes] of Object.entries(DIAGRAMS)) for (const s of shapes) {
    const p = floorPoint(s.x, s.y);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), `${id} shape maps to the floor`);
  }
}

// 3D drill motion: pure path logic
{
  const gate = drillMotion('putt-gate-3ft', DIAGRAMS['putt-gate-3ft']);
  assert.ok(gate && gate.mode === 'roll' && gate.putter && gate.legs.length === 1, 'gate drill: one rolled putt with a putter');
  assert.ok(gate!.legs[0].holed, 'gate drill ends in the hole');
  assert.ok(gate!.legs[0].from.z > gate!.legs[0].to.z, 'ball travels away from the player');
  const lag = drillMotion('putt-lag-ladder', DIAGRAMS['putt-lag-ladder']);
  assert.equal(lag!.legs.length, 3, 'lag ladder: three balls to the hole');
  const ladder = drillMotion('app-distance-ladder', DIAGRAMS['app-distance-ladder']);
  assert.equal(ladder!.legs.length, 3, 'distance ladder: one ball to each of three targets');
  assert.equal(ladder!.mode, 'fly');
  assert.equal(drillMotion('app-strike-spot', DIAGRAMS['app-strike-spot']), null, 'no ball path, no animation');
  const inside = drillMotion('app-inside-path', DIAGRAMS['app-inside-path']);
  assert.ok(inside && inside.legs[0].from.z > inside.legs[0].to.z, 'inside path: uses the ball arrow, not the swing-path arrow');
  for (const [id, shapes] of Object.entries(DIAGRAMS)) {
    const m = drillMotion(id, shapes);
    if (!m) continue;
    const total = motionDuration(m);
    for (let t = 0; t <= total * 2; t += 0.05) {
      const f = frameAt(m, t);
      assert.ok([f.ball.x, f.ball.y, f.ball.z].every(Number.isFinite), `${id} frame at ${t} is finite`);
      assert.ok(f.ball.y >= BALL_R - 1e-9, `${id} ball never below the ground`);
    }
    const first = frameAt(m, 0);
    assert.ok(Math.abs(first.ball.x - m.legs[0].from.x) < 1e-9, `${id} starts at its first ball`);
    const last = frameAt(m, total - 0.01);
    assert.equal(last.leg, m.legs.length - 1, `${id} reaches its last leg`);
  }
  // every drill number a diagram label uses exists in the drill's numbers (so no label prints an empty value)
  const g = drillNums(DRILL_BY_ID['putt-gate-3ft'], 'metric');
  assert.ok(g.c === '30 cm' && g.g === 4.3 && g.gu === 'cm', 'gate distance and ball size are in the drill numbers');
}

// weekly plan with more than one round day
{
  const prof = { ...DEFAULT_PROFILE, hasGym: true, gymDaysPerWeek: 3, practiceDaysPerWeek: 3 };
  const one = buildWeeklyPlan(prof, diagnose([]), [], { roundDay: 5 });
  assert.deepEqual(one.sessions.filter((s) => s.kind === 'round').map((s) => s.day), [5], 'a single roundDay still works');
  const two = buildWeeklyPlan(prof, diagnose([]), [], { roundDays: [2, 5] });
  assert.deepEqual(two.sessions.filter((s) => s.kind === 'round').map((s) => s.day), [2, 5], 'two round days give two rounds');
  const roundDaysSet = new Set([2, 5]);
  assert.ok(two.sessions.every((s) => s.kind === 'round' || !roundDaysSet.has(s.day)), 'nothing else is planned on a round day');
  assert.ok(two.sessions.filter((s) => s.kind === 'recovery').every((r) => two.sessions.filter((s) => s.day === r.day).length === 1), 'a recovery day holds nothing else');
  assert.ok(!two.sessions.some((s) => s.kind === 'gym' && (s.day === 1 || s.day === 4)), 'no gym the day before a round');
  assert.ok(two.sessions.filter((s) => s.kind === 'recovery').every((s) => s.day === 1 || s.day === 4), 'recovery sits only on a day before a round');
  const back2back = buildWeeklyPlan(prof, diagnose([]), [], { roundDays: [5, 6] });
  assert.deepEqual(back2back.sessions.filter((s) => s.kind === 'round').map((s) => s.day), [5, 6]);
  assert.ok(!back2back.sessions.some((s) => s.kind === 'recovery' && s.day === 5), 'a round day is never turned into a recovery day');
  assert.deepEqual(buildWeeklyPlan(prof, diagnose([]), [], { roundDays: [] }).sessions.filter((s) => s.kind === 'round').map((s) => s.day), [5], 'empty selection falls back to Saturday');
  const all = buildWeeklyPlan(prof, diagnose([]), [], { roundDays: [0, 1, 2, 3, 4, 5, 6] });
  assert.equal(all.sessions.filter((s) => s.kind === 'round').length, 7, 'seven round days do not crash the plan');
}

// warm-up plans
{
  // every length and every choice of kept parts adds up exactly, with at least one minute for each kept part
  for (const len of WARMUP_LENGTHS) {
    for (let mask = 0; mask < 1 << WARMUP_PARTS.length; mask++) {
      const skip = WARMUP_PARTS.filter((_, i) => mask & (1 << i));
      const w = buildWarmup(len, { skip });
      assert.equal(w.steps.reduce((a, s) => a + s.minutes, 0), len, `warm-up ${len} min with ${skip.length} parts off adds up`);
      assert.ok(w.steps.every((s) => s.minutes >= 1), 'each kept part gets a minute');
      assert.ok(w.steps.every((s) => !skip.includes(s.part) || skip.length === WARMUP_PARTS.length), 'switched-off parts are left out');
    }
  }
  assert.equal(buildWarmup(15, { skip: [...WARMUP_PARTS] }).steps.length, WARMUP_PARTS.length, 'switching everything off never leaves an empty plan');
  assert.deepEqual(shareMinutes([1, 1, 1], 10).reduce((a, b) => a + b, 0), 10);
  // with no data and nothing named, no part is favoured and no reason is shown
  const plain = buildWarmup(30, {});
  assert.equal(plain.focus, null); assert.equal(plain.why, null);
  // named weakness counts only while there are no analysed rounds, and says so
  const named = buildWarmup(30, { profile: { ...DEFAULT_PROFILE, weaknesses: ['putting'] }, diag: diagnose([]) });
  assert.equal(named.focus, 'putting'); assert.equal(named.why?.k, 'warmup.why.self');
  assert.ok(named.steps.find((s) => s.part === 'putting')!.minutes > plain.steps.find((s) => s.part === 'putting')!.minutes, 'the named area gets more time');
  // a part the player switched off is not favoured and gives no reason
  const off = buildWarmup(30, { skip: ['putting'], profile: { ...DEFAULT_PROFILE, weaknesses: ['putting'] } });
  assert.equal(off.focus, null); assert.equal(off.why, null);
  // enough analysed rounds: the data's weakest area wins over the named one
  const fake = { roundsAnalyzed: 3, avgPerRound: { tee: 0, approach: -1, short: 0, putting: 0, total: -1 }, weakest: 'approach', messages: [], hasEnoughData: true } as ReturnType<typeof diagnose>;
  const byData = buildWarmup(45, { profile: { ...DEFAULT_PROFILE, weaknesses: ['putting'] }, diag: fake });
  assert.equal(byData.focus, 'irons'); assert.equal(byData.why?.k, 'warmup.why.data');
  // thin data (fewer rounds than the coach needs) is not used
  const thin = buildWarmup(45, { diag: { ...fake, hasEnoughData: false } });
  assert.equal(thin.focus, null);
}

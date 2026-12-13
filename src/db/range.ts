import type { RangeSession, RangeShot } from '../domain/range';
import { getDb } from './index';

let ready: Promise<void> | null = null;

export async function ensureRangeTables(): Promise<void> {
  if (!ready) {
    ready = getDb().then((db) =>
      db.execAsync(`
        CREATE TABLE IF NOT EXISTS range_sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL, goal TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS range_shots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL, club TEXT NOT NULL, grp TEXT NOT NULL DEFAULT '',
          carry REAL NOT NULL, total REAL, side REAL, club_speed REAL, ball_speed REAL, smash REAL,
          path REAL, face REAL, backspin REAL, sidespin REAL, launch REAL, excluded INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_range_shots_session ON range_shots(session_id);
      `),
    );
  }
  await ready;
}

type ShotRow = {
  id: number; session_id: number; club: string; grp: string; carry: number; total: number | null; side: number | null;
  club_speed: number | null; ball_speed: number | null; smash: number | null; path: number | null; face: number | null;
  backspin: number | null; sidespin: number | null; launch: number | null; excluded: number;
};
const toShot = (r: ShotRow): RangeShot => ({
  id: r.id, sessionId: r.session_id, club: r.club, group: r.grp, carryM: r.carry, totalM: r.total, sideM: r.side,
  clubSpeedKmh: r.club_speed, ballSpeedKmh: r.ball_speed, smash: r.smash, pathDeg: r.path, faceDeg: r.face,
  backspin: r.backspin, sidespin: r.sidespin, launchDeg: r.launch, excluded: r.excluded === 1,
});

export async function createRangeSession(s: Omit<RangeSession, 'id'>): Promise<number> {
  await ensureRangeTables();
  const db = await getDb();
  const res = await db.runAsync('INSERT INTO range_sessions (date, goal, notes) VALUES (?, ?, ?)', s.date, s.goal, s.notes);
  return res.lastInsertRowId;
}

export async function updateRangeSession(id: number, goal: string, notes: string, date?: string): Promise<void> {
  await ensureRangeTables();
  const db = await getDb();
  if (date) await db.runAsync('UPDATE range_sessions SET goal = ?, notes = ?, date = ? WHERE id = ?', goal, notes, date, id);
  else await db.runAsync('UPDATE range_sessions SET goal = ?, notes = ? WHERE id = ?', goal, notes, id);
}

export async function getRangeSession(id: number): Promise<RangeSession | null> {
  await ensureRangeTables();
  const db = await getDb();
  return db.getFirstAsync<RangeSession>('SELECT id, date, goal, notes FROM range_sessions WHERE id = ?', id);
}

export async function listRangeSessions(): Promise<(RangeSession & { shots: number; clubs: string[] })[]> {
  await ensureRangeTables();
  const db = await getDb();
  const rows = await db.getAllAsync<RangeSession>('SELECT id, date, goal, notes FROM range_sessions ORDER BY date DESC, id DESC');
  return Promise.all(rows.map(async (r) => {
    const cl = await db.getAllAsync<{ club: string; n: number }>('SELECT club, COUNT(*) AS n FROM range_shots WHERE session_id = ? GROUP BY club', r.id);
    return { ...r, shots: cl.reduce((a, c) => a + c.n, 0), clubs: cl.map((c) => c.club) };
  }));
}

export async function deleteRangeSession(id: number): Promise<void> {
  await ensureRangeTables();
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM range_shots WHERE session_id = ?', id);
    await db.runAsync('DELETE FROM range_sessions WHERE id = ?', id);
  });
}

export async function rangeShotsFor(sessionId: number): Promise<RangeShot[]> {
  await ensureRangeTables();
  const db = await getDb();
  return (await db.getAllAsync<ShotRow>('SELECT * FROM range_shots WHERE session_id = ? ORDER BY id', sessionId)).map(toShot);
}

/** Every range shot from every session, for trends across sessions. */
export async function allRangeShots(): Promise<RangeShot[]> {
  await ensureRangeTables();
  const db = await getDb();
  return (await db.getAllAsync<ShotRow>('SELECT * FROM range_shots ORDER BY id')).map(toShot);
}

/** Every session with its shots, oldest first, for trends across sessions. */
export async function rangeSessionsWithShots(): Promise<{ date: string; shots: RangeShot[] }[]> {
  await ensureRangeTables();
  const db = await getDb();
  const sessions = await db.getAllAsync<{ id: number; date: string }>('SELECT id, date FROM range_sessions ORDER BY date, id');
  const shots = await allRangeShots();
  const by = new Map<number, RangeShot[]>();
  for (const s of shots) by.set(s.sessionId as number, [...(by.get(s.sessionId as number) ?? []), s]);
  return sessions.map((s) => ({ date: s.date, shots: by.get(s.id) ?? [] }));
}

export async function addRangeShots(sessionId: number, shots: RangeShot[]): Promise<void> {
  await ensureRangeTables();
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const s of shots) {
      await db.runAsync(
        `INSERT INTO range_shots (session_id, club, grp, carry, total, side, club_speed, ball_speed, smash, path, face, backspin, sidespin, launch, excluded)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        sessionId, s.club, s.group, s.carryM, s.totalM, s.sideM, s.clubSpeedKmh, s.ballSpeedKmh, s.smash, s.pathDeg, s.faceDeg,
        s.backspin, s.sidespin, s.launchDeg, s.excluded ? 1 : 0,
      );
    }
  });
}

export async function setRangeShotExcluded(id: number, excluded: boolean): Promise<void> {
  await ensureRangeTables();
  const db = await getDb();
  await db.runAsync('UPDATE range_shots SET excluded = ? WHERE id = ?', excluded ? 1 : 0, id);
}

export async function deleteRangeShot(id: number): Promise<void> {
  await ensureRangeTables();
  const db = await getDb();
  await db.runAsync('DELETE FROM range_shots WHERE id = ?', id);
}

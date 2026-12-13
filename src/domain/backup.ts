/** Backup file format. Pure logic: no database, no React. */
export const BACKUP_APP = 'golf-coach';
export const BACKUP_VERSION = 1;

/** Tables in restore order (parents before children). `courses` holds only the player's own courses. */
export const BACKUP_TABLES = [
  'kv', 'rounds', 'shots', 'hole_scores', 'drill_logs', 'courses', 'club_distances', 'monitor_shots', 'gym_sets', 'range_sessions', 'range_shots',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export type BackupValue = string | number | null;
export type BackupRow = Record<string, BackupValue>;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  createdAt: string;
  tables: Record<BackupTable, BackupRow[]>;
}

export type BackupCheck =
  | { ok: true; file: BackupFile }
  | { ok: false; reason: 'notJson' | 'notBackup' | 'newer' | 'broken' };

const COLUMN = /^[a-z_][a-z0-9_]*$/;

/** Read and check a backup text. Nothing is written until this says ok. */
export function checkBackup(text: string): BackupCheck {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'notJson' };
  }
  if (!data || typeof data !== 'object') return { ok: false, reason: 'notBackup' };
  const f = data as Partial<BackupFile>;
  if (f.app !== BACKUP_APP || typeof f.version !== 'number' || !f.tables || typeof f.tables !== 'object') return { ok: false, reason: 'notBackup' };
  if (f.version > BACKUP_VERSION) return { ok: false, reason: 'newer' };
  const tables = {} as Record<BackupTable, BackupRow[]>;
  for (const name of BACKUP_TABLES) {
    // A table missing from an older file is simply empty.
    const rows = (f.tables as Record<string, unknown>)[name] ?? [];
    if (!Array.isArray(rows)) return { ok: false, reason: 'broken' };
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return { ok: false, reason: 'broken' };
      for (const [k, v] of Object.entries(row)) {
        if (!COLUMN.test(k)) return { ok: false, reason: 'broken' };
        if (v !== null && typeof v !== 'string' && typeof v !== 'number') return { ok: false, reason: 'broken' };
      }
    }
    tables[name] = rows as BackupRow[];
  }
  return { ok: true, file: { app: BACKUP_APP, version: f.version, createdAt: String(f.createdAt ?? ''), tables } };
}

export function backupCounts(file: BackupFile): { rounds: number; shots: number; courses: number; sessions: number } {
  const t = file.tables;
  return { rounds: t.rounds.length, shots: t.shots.length, courses: t.courses.length, sessions: t.gym_sets.length + t.drill_logs.length + t.range_sessions.length };
}

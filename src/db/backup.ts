import { BUILTIN_COURSES } from '../domain/courses';
import { BACKUP_APP, BACKUP_TABLES, BACKUP_VERSION, BackupFile, BackupRow, BackupTable } from '../domain/backup';
import { ensureClubTables } from './clubs';
import { ensureCourseTable } from './courses';
import { ensureGymTables } from './gym';
import { ensureRangeTables } from './range';
import { getDb } from './index';

const BUILTIN_IDS = BUILTIN_COURSES.map((c) => c.id);

async function prepare() {
  const db = await getDb();
  await Promise.all([ensureClubTables(), ensureCourseTable(), ensureGymTables(), ensureRangeTables()]);
  return db;
}

/** Everything the player saved, as one object. Built-in courses are not included; they ship with the app. */
export async function buildBackup(): Promise<BackupFile> {
  const db = await prepare();
  const tables = {} as Record<BackupTable, BackupRow[]>;
  for (const name of BACKUP_TABLES) {
    tables[name] = await db.getAllAsync<BackupRow>(`SELECT * FROM ${name}`);
  }
  tables.courses = tables.courses.filter((r) => !BUILTIN_IDS.includes(String(r.id)));
  return { app: BACKUP_APP, version: BACKUP_VERSION, createdAt: new Date().toISOString(), tables };
}

/**
 * Replace the saved data with the backup's. One transaction: if anything fails, nothing changes.
 * Columns the file has but this app does not are dropped, never guessed.
 */
export async function restoreBackup(file: BackupFile): Promise<void> {
  const db = await prepare();
  await db.withTransactionAsync(async () => {
    for (const name of [...BACKUP_TABLES].reverse()) {
      if (name === 'courses') await db.runAsync(`DELETE FROM courses WHERE id NOT IN (${BUILTIN_IDS.map(() => '?').join(',')})`, ...BUILTIN_IDS);
      else await db.runAsync(`DELETE FROM ${name}`);
    }
    for (const name of BACKUP_TABLES) {
      const known = new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${name})`)).map((c) => c.name));
      for (const row of file.tables[name]) {
        if (name === 'courses' && BUILTIN_IDS.includes(String(row.id))) continue;
        const cols = Object.keys(row).filter((k) => known.has(k));
        if (!cols.length) continue;
        await db.runAsync(
          `INSERT OR REPLACE INTO ${name} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
          ...cols.map((k) => row[k]),
        );
      }
    }
  });
}

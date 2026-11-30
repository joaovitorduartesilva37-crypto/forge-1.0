import { db } from '../database/db';
import { FORGE_DB_NAME, FORGE_DB_VERSION } from '../database/migrations';

export interface StorageStats {
  dbName: string;
  schemaVersion: number;
  isConnected: boolean;
  routinesCount: number;
  workoutsCount: number;
  setLogsCount: number;
  catalogCount: number;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export async function openDatabase(): Promise<void> {
  if (!db.isOpen()) {
    await db.open();
  }
}

export async function getStorageStats(): Promise<StorageStats> {
  await openDatabase();

  const [routinesCount, workoutsCount, setLogsCount, catalogCount] =
    await db.transaction(
      'r',
      [db.routines, db.workouts, db.setLogs, db.exerciseCatalog],
      () =>
        Promise.all([
          db.routines.count(),
          db.workouts.count(),
          db.setLogs.count(),
          db.exerciseCatalog.count(),
        ])
    );

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  if (navigator.storage && typeof navigator.storage.estimate === 'function') {
    const estimate = await navigator.storage.estimate();
    usageBytes = estimate.usage ?? null;
    quotaBytes = estimate.quota ?? null;
  }

  return {
    dbName: FORGE_DB_NAME,
    schemaVersion: db.verno || FORGE_DB_VERSION,
    isConnected: db.isOpen(),
    routinesCount,
    workoutsCount,
    setLogsCount,
    catalogCount,
    usageBytes,
    quotaBytes,
  };
}

import { db } from '../database/db';
import { FORGE_DB_VERSION } from '../database/migrations';
import {
  BACKUP_FORMAT_VERSION,
  type ForgeBackupPayload,
} from '../utils/backupValidation';
import { countValidSets, countWorkoutValidSets } from '../utils/volume';
import { DEFAULT_SETTINGS } from './settingsService';

export type BackupImportMode = 'replace' | 'merge';

export async function exportBackupPayload(): Promise<ForgeBackupPayload> {
  return db.transaction(
    'r',
    [
      db.settings,
      db.routines,
      db.workouts,
      db.workoutExercises,
      db.setLogs,
      db.exerciseCatalog,
    ],
    async () => {
      const [
        settings,
        routines,
        workouts,
        workoutExercises,
        setLogs,
        exerciseCatalog,
      ] = await Promise.all([
        db.settings.get('user_settings'),
        db.routines.toArray(),
        db.workouts.toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
        db.exerciseCatalog.toArray(),
      ]);

      return {
        app: 'FORGE',
        formatVersion: BACKUP_FORMAT_VERSION,
        schemaVersion: db.verno || FORGE_DB_VERSION,
        exportedAt: new Date().toISOString(),
        data: {
          settings: settings ?? null,
          routines,
          workouts,
          workoutExercises,
          setLogs,
          exerciseCatalog,
        },
      };
    }
  );
}

export async function downloadBackupJson(): Promise<string> {
  const payload = await exportBackupPayload();
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `forge-backup-${datePart}.json`;

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return filename;
}

/**
 * Importa um backup validado de forma 100% transacional.
 * Em seguida recalcula os contadores de séries válidas a partir dos SetLogs
 * usando utils/volume.ts para garantir consistência absoluta.
 */
export async function importBackupPayload(
  payload: ForgeBackupPayload,
  mode: BackupImportMode
): Promise<void> {
  const {
    settings,
    routines,
    workouts,
    workoutExercises,
    setLogs,
    exerciseCatalog,
  } = payload.data;

  await db.transaction(
    'rw',
    [
      db.settings,
      db.routines,
      db.workouts,
      db.workoutExercises,
      db.setLogs,
      db.exerciseCatalog,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.routines.clear(),
          db.workouts.clear(),
          db.workoutExercises.clear(),
          db.setLogs.clear(),
          db.exerciseCatalog.clear(),
        ]);
      }

      if (settings) {
        await db.settings.put(settings);
      }
      if (routines.length > 0) {
        await db.routines.bulkPut(routines);
      }
      if (workouts.length > 0) {
        await db.workouts.bulkPut(workouts);
      }
      if (workoutExercises.length > 0) {
        await db.workoutExercises.bulkPut(workoutExercises);
      }
      if (setLogs.length > 0) {
        await db.setLogs.bulkPut(setLogs);
      }
      if (exerciseCatalog.length > 0) {
        await db.exerciseCatalog.bulkPut(exerciseCatalog);
      }

      // Recalcula validSetsCount e totalValidSets a partir dos SetLogs reais
      const [allWorkouts, allExercises, allSets] = await Promise.all([
        db.workouts.toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
      ]);

      const setsByExercise = new Map<string, typeof allSets>();
      for (const s of allSets) {
        const list = setsByExercise.get(s.workoutExerciseId);
        if (list) list.push(s);
        else setsByExercise.set(s.workoutExerciseId, [s]);
      }

      const syncedExercises = allExercises.map((ex) => ({
        ...ex,
        validSetsCount: countValidSets(setsByExercise.get(ex.id) ?? []),
      }));

      if (syncedExercises.length > 0) {
        await db.workoutExercises.bulkPut(syncedExercises);
      }

      const exByWorkout = new Map<string, typeof syncedExercises>();
      for (const ex of syncedExercises) {
        const list = exByWorkout.get(ex.workoutId);
        if (list) list.push(ex);
        else exByWorkout.set(ex.workoutId, [ex]);
      }

      const syncedWorkouts = allWorkouts.map((w) => ({
        ...w,
        totalValidSets: countWorkoutValidSets(exByWorkout.get(w.id) ?? []),
      }));

      if (syncedWorkouts.length > 0) {
        await db.workouts.bulkPut(syncedWorkouts);
      }
    }
  );
}

/**
 * Remove todos os treinos, rotinas, séries e catálogo local,
 * restaurando as configurações padrão.
 */
export async function clearAllLocalData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.settings,
      db.routines,
      db.workouts,
      db.workoutExercises,
      db.setLogs,
      db.exerciseCatalog,
    ],
    async () => {
      await Promise.all([
        db.routines.clear(),
        db.workouts.clear(),
        db.workoutExercises.clear(),
        db.setLogs.clear(),
        db.exerciseCatalog.clear(),
      ]);

      await db.settings.put({
        ...DEFAULT_SETTINGS,
        updatedAt: new Date().toISOString(),
      });
    }
  );
}

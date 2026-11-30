import type Dexie from 'dexie';
import type { WeightUnit } from '../types/entities';
import { normalizeExerciseName } from '../utils/exerciseName';

export const FORGE_DB_NAME = 'forge_local_db';
export const FORGE_DB_VERSION = 3;

interface WorkoutExerciseV1 {
  id: string;
  workoutId: string;
  name: string;
  normalizedName?: string;
  order: number;
  notes?: string;
  validSetsCount: number;
}

interface SetLogV2 {
  id: string;
  workoutId: string;
  workoutExerciseId: string;
  order: number;
  weight: number | null;
  weightUnit?: WeightUnit;
  reps: number | null;
  isValidSet: boolean;
  isCompleted?: boolean;
  restSeconds?: number | null;
  completedAt?: string | null;
  notes?: string;
}

interface SettingsRecord {
  id: string;
  weightUnit?: WeightUnit;
}

/**
 * Versionamento explícito do schema IndexedDB.
 * As versões 1 e 2 são preservadas integralmente para garantir migração
 * incremental e segura dos dados locais.
 */
export function applySchemaMigrations(db: Dexie): void {
  db.version(1).stores({
    settings: 'id',
    routines: 'id, name, createdAt, updatedAt',
    workouts: 'id, routineId, startedAt, finishedAt, status',
    workoutExercises: 'id, workoutId, order, name',
    setLogs: 'id, workoutId, workoutExerciseId, order, isValidSet, completedAt',
  });

  db.version(2)
    .stores({
      settings: 'id',
      routines: 'id, name, createdAt, updatedAt',
      workouts: 'id, routineId, startedAt, finishedAt, status',
      workoutExercises: 'id, workoutId, order, name, normalizedName',
      setLogs: 'id, workoutId, workoutExerciseId, order, isValidSet, completedAt',
      exerciseCatalog: 'id, normalizedName, lastUsedAt, useCount',
    })
    .upgrade(async (tx) => {
      await tx
        .table<WorkoutExerciseV1, string>('workoutExercises')
        .toCollection()
        .modify((exercise) => {
          exercise.normalizedName = normalizeExerciseName(exercise.name ?? '');
        });
    });

  db.version(3)
    .stores({
      settings: 'id',
      routines: 'id, name, createdAt, updatedAt',
      workouts: 'id, routineId, startedAt, finishedAt, status',
      workoutExercises: 'id, workoutId, [workoutId+order], name, normalizedName',
      setLogs: 'id, workoutId, workoutExerciseId, [workoutExerciseId+order], completedAt',
      exerciseCatalog: 'id, normalizedName, lastUsedAt, useCount',
    })
    .upgrade(async (tx) => {
      const settings = await tx
        .table<SettingsRecord, string>('settings')
        .get('user_settings');
      const fallbackUnit: WeightUnit =
        settings?.weightUnit === 'lb' ? 'lb' : 'kg';

      await tx
        .table<SetLogV2, string>('setLogs')
        .toCollection()
        .modify((setLog) => {
          if (setLog.weightUnit !== 'kg' && setLog.weightUnit !== 'lb') {
            setLog.weightUnit = fallbackUnit;
          }
          if (typeof setLog.isCompleted !== 'boolean') {
            setLog.isCompleted = Boolean(setLog.completedAt);
          }
          if (setLog.completedAt === undefined) {
            setLog.completedAt = null;
          }
        });
    });
}

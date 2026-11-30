import { db } from '../database/db';
import type { SetLog, WeightUnit } from '../types/entities';
import { generateId } from '../utils/id';
import { countValidSets, countWorkoutValidSets } from '../utils/volume';

/**
 * Recalcula validSetsCount do exercício e totalValidSets do treino
 * sempre usando utils/volume.ts dentro de uma transação já aberta.
 */
async function syncVolumeCountsInTx(
  workoutId: string,
  workoutExerciseId: string
): Promise<void> {
  const [exerciseSets, workoutExercises, workout] = await Promise.all([
    db.setLogs.where('workoutExerciseId').equals(workoutExerciseId).toArray(),
    db.workoutExercises.where('workoutId').equals(workoutId).toArray(),
    db.workouts.get(workoutId),
  ]);

  const exerciseValidSets = countValidSets(exerciseSets);

  const updatedExercises = workoutExercises.map((item) =>
    item.id === workoutExerciseId
      ? { ...item, validSetsCount: exerciseValidSets }
      : item
  );

  const targetExercise = updatedExercises.find(
    (item) => item.id === workoutExerciseId
  );
  if (targetExercise) {
    await db.workoutExercises.put(targetExercise);
  }

  if (workout) {
    await db.workouts.put({
      ...workout,
      totalValidSets: countWorkoutValidSets(updatedExercises),
    });
  }
}

export async function addSetLog(
  workoutId: string,
  workoutExerciseId: string,
  weightUnit: WeightUnit
): Promise<SetLog> {
  return db.transaction(
    'rw',
    [db.setLogs, db.workoutExercises, db.workouts],
    async () => {
      const existing = await db.setLogs
        .where('workoutExerciseId')
        .equals(workoutExerciseId)
        .toArray();

      existing.sort((a, b) => a.order - b.order);
      const previous = existing[existing.length - 1];
      const nextOrder =
        existing.length === 0
          ? 0
          : Math.max(...existing.map((s) => s.order)) + 1;

      const newSet: SetLog = {
        id: generateId(),
        workoutId,
        workoutExerciseId,
        order: nextOrder,
        weight: previous ? previous.weight : null,
        weightUnit: previous ? previous.weightUnit : weightUnit,
        reps: previous ? previous.reps : null,
        isValidSet: true,
        isCompleted: false,
        restSeconds: null,
        completedAt: null,
        notes: '',
      };

      await db.setLogs.add(newSet);
      await syncVolumeCountsInTx(workoutId, workoutExerciseId);
      return newSet;
    }
  );
}

export interface SetLogPatch {
  weight?: number | null;
  reps?: number | null;
  isValidSet?: boolean;
  isCompleted?: boolean;
  restSeconds?: number | null;
  notes?: string;
}

export async function updateSetLog(
  setId: string,
  patch: SetLogPatch
): Promise<SetLog | null> {
  return db.transaction(
    'rw',
    [db.setLogs, db.workoutExercises, db.workouts],
    async () => {
      const existing = await db.setLogs.get(setId);
      if (!existing) return null;

      const nextCompleted =
        patch.isCompleted !== undefined
          ? patch.isCompleted
          : existing.isCompleted;

      let nextCompletedAt = existing.completedAt;
      if (patch.isCompleted !== undefined) {
        nextCompletedAt = patch.isCompleted ? new Date().toISOString() : null;
      }

      const updated: SetLog = {
        ...existing,
        weight: patch.weight !== undefined ? patch.weight : existing.weight,
        reps: patch.reps !== undefined ? patch.reps : existing.reps,
        isValidSet:
          patch.isValidSet !== undefined
            ? patch.isValidSet
            : existing.isValidSet,
        isCompleted: nextCompleted,
        completedAt: nextCompletedAt,
        restSeconds:
          patch.restSeconds !== undefined
            ? patch.restSeconds
            : existing.restSeconds,
        notes: patch.notes !== undefined ? patch.notes : existing.notes,
      };

      await db.setLogs.put(updated);
      await syncVolumeCountsInTx(existing.workoutId, existing.workoutExerciseId);
      return updated;
    }
  );
}

export async function toggleSetCompleted(
  setId: string,
  defaultRestSeconds?: number
): Promise<SetLog | null> {
  return db.transaction(
    'rw',
    [db.setLogs, db.workoutExercises, db.workouts],
    async () => {
      const existing = await db.setLogs.get(setId);
      if (!existing) return null;

      const nextCompleted = !existing.isCompleted;
      const updated: SetLog = {
        ...existing,
        isCompleted: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : null,
        restSeconds:
          nextCompleted && existing.restSeconds == null
            ? (defaultRestSeconds ?? null)
            : existing.restSeconds,
      };

      await db.setLogs.put(updated);
      await syncVolumeCountsInTx(existing.workoutId, existing.workoutExerciseId);
      return updated;
    }
  );
}

export async function toggleSetValid(setId: string): Promise<SetLog | null> {
  return db.transaction(
    'rw',
    [db.setLogs, db.workoutExercises, db.workouts],
    async () => {
      const existing = await db.setLogs.get(setId);
      if (!existing) return null;

      const updated: SetLog = {
        ...existing,
        isValidSet: !existing.isValidSet,
      };

      await db.setLogs.put(updated);
      await syncVolumeCountsInTx(existing.workoutId, existing.workoutExerciseId);
      return updated;
    }
  );
}

export async function deleteSetLog(
  workoutId: string,
  workoutExerciseId: string,
  setId: string
): Promise<void> {
  await db.transaction(
    'rw',
    [db.setLogs, db.workoutExercises, db.workouts],
    async () => {
      await db.setLogs.delete(setId);

      const remaining = await db.setLogs
        .where('workoutExerciseId')
        .equals(workoutExerciseId)
        .toArray();

      remaining.sort((a, b) => a.order - b.order);

      const reindexed = remaining.map((item, idx) => ({
        ...item,
        order: idx,
      }));

      if (reindexed.length > 0) {
        await db.setLogs.bulkPut(reindexed);
      }

      await syncVolumeCountsInTx(workoutId, workoutExerciseId);
    }
  );
}

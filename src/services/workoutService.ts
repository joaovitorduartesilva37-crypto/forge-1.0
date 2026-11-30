import { db } from '../database/db';
import type {
  CompletedWorkoutSummary,
  SetLog,
  Workout,
  WorkoutExercise,
} from '../types/entities';
import { computeCurrentWeekStreak, getCurrentWeekCompletedDays } from '../utils/analytics';
import { getCurrentWeekRange, getDefaultWorkoutTitle } from '../utils/date';
import {
  cleanExerciseName,
  normalizeExerciseName,
} from '../utils/exerciseName';
import { generateId } from '../utils/id';
import {
  countTotalValidSetsAcrossWorkouts,
  countValidSets,
  countWorkoutValidSets,
} from '../utils/volume';
import { upsertCatalogNamesInTx } from './exerciseCatalogService';

export interface ActiveWorkoutData {
  workout: Workout;
  exercises: WorkoutExercise[];
  setLogsByExercise: Record<string, SetLog[]>;
  allSetLogs: SetLog[];
}

export interface HomeDashboardData {
  activeWorkout: Workout | null;
  lastCompletedWorkout: CompletedWorkoutSummary | null;
  weeklyCompletedCount: number;
  weeklyValidSets: number;
  weeklyDaysCompleted: boolean[];
  currentWeekStreak: number;
}

export async function getActiveWorkout(): Promise<Workout | null> {
  const found = await db.workouts
    .where('status')
    .equals('in_progress')
    .first();
  return found ?? null;
}

export async function getWorkoutExercises(
  workoutId: string
): Promise<WorkoutExercise[]> {
  const items = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .toArray();
  return items.sort((a, b) => a.order - b.order);
}

export async function getActiveWorkoutWithExercises(): Promise<ActiveWorkoutData | null> {
  return db.transaction(
    'r',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const workout = await db.workouts
        .where('status')
        .equals('in_progress')
        .first();
      if (!workout) return null;

      const [exercises, allSetLogs] = await Promise.all([
        db.workoutExercises.where('workoutId').equals(workout.id).toArray(),
        db.setLogs.where('workoutId').equals(workout.id).toArray(),
      ]);

      exercises.sort((a, b) => a.order - b.order);

      const setLogsByExercise: Record<string, SetLog[]> = {};
      for (const ex of exercises) {
        setLogsByExercise[ex.id] = [];
      }
      for (const log of allSetLogs) {
        if (!setLogsByExercise[log.workoutExerciseId]) {
          setLogsByExercise[log.workoutExerciseId] = [];
        }
        setLogsByExercise[log.workoutExerciseId].push(log);
      }
      for (const key of Object.keys(setLogsByExercise)) {
        setLogsByExercise[key].sort((a, b) => a.order - b.order);
      }

      return { workout, exercises, setLogsByExercise, allSetLogs };
    }
  );
}

/**
 * Garante apenas um treino in_progress por vez.
 * Se já existir um treino ativo, retorna-o em vez de criar duplicata.
 */
export async function startEmptyWorkout(): Promise<Workout> {
  return db.transaction('rw', db.workouts, async () => {
    const existing = await db.workouts
      .where('status')
      .equals('in_progress')
      .first();
    if (existing) {
      return existing;
    }

    const now = new Date();
    const workout: Workout = {
      id: generateId(),
      routineId: null,
      title: getDefaultWorkoutTitle(now),
      startedAt: now.toISOString(),
      finishedAt: null,
      notes: '',
      status: 'in_progress',
      totalValidSets: 0,
    };

    await db.workouts.add(workout);
    return workout;
  });
}

/**
 * Cria um treino ativo copiando os nomes da rotina como snapshot.
 * Editar ou excluir a rotina posteriormente não altera este treino.
 */
export async function startWorkoutFromRoutine(
  routineId: string
): Promise<Workout> {
  return db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.routines, db.exerciseCatalog],
    async () => {
      const existing = await db.workouts
        .where('status')
        .equals('in_progress')
        .first();
      if (existing) {
        return existing;
      }

      const routine = await db.routines.get(routineId);
      if (!routine) {
        throw new Error('Rotina não encontrada.');
      }

      const now = new Date().toISOString();
      const workoutId = generateId();

      const workout: Workout = {
        id: workoutId,
        routineId: routine.id,
        title: routine.name,
        startedAt: now,
        finishedAt: null,
        notes: routine.notes ?? '',
        status: 'in_progress',
        totalValidSets: 0,
      };

      const exercises: WorkoutExercise[] = routine.exerciseNames.map(
        (rawName, index) => {
          const cleaned = cleanExerciseName(rawName);
          return {
            id: generateId(),
            workoutId,
            name: cleaned,
            normalizedName: normalizeExerciseName(cleaned),
            order: index,
            validSetsCount: 0,
          };
        }
      );

      await db.workouts.add(workout);
      if (exercises.length > 0) {
        await db.workoutExercises.bulkAdd(exercises);
        await upsertCatalogNamesInTx(
          db.exerciseCatalog,
          exercises.map((e) => e.name),
          now
        );
      }

      return workout;
    }
  );
}

export async function updateWorkoutDetails(
  workoutId: string,
  patch: { title?: string; notes?: string }
): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const existing = await db.workouts.get(workoutId);
    if (!existing) return;

    const nextTitle =
      patch.title !== undefined
        ? patch.title.trim() || existing.title
        : existing.title;

    await db.workouts.put({
      ...existing,
      title: nextTitle,
      notes: patch.notes !== undefined ? patch.notes : existing.notes,
    });
  });
}

export async function addExerciseToWorkout(
  workoutId: string,
  rawName: string
): Promise<WorkoutExercise> {
  const cleaned = cleanExerciseName(rawName);
  const normalized = normalizeExerciseName(cleaned);
  if (!normalized) {
    throw new Error('Informe o nome do exercício.');
  }

  const now = new Date().toISOString();

  return db.transaction(
    'rw',
    [db.workoutExercises, db.exerciseCatalog],
    async () => {
      const existing = await db.workoutExercises
        .where('workoutId')
        .equals(workoutId)
        .toArray();

      const nextOrder =
        existing.length === 0
          ? 0
          : Math.max(...existing.map((e) => e.order)) + 1;

      const exercise: WorkoutExercise = {
        id: generateId(),
        workoutId,
        name: cleaned,
        normalizedName: normalized,
        order: nextOrder,
        validSetsCount: 0,
      };

      await db.workoutExercises.add(exercise);
      await upsertCatalogNamesInTx(db.exerciseCatalog, [cleaned], now);

      return exercise;
    }
  );
}

export async function renameWorkoutExercise(
  exerciseId: string,
  rawName: string
): Promise<void> {
  const cleaned = cleanExerciseName(rawName);
  const normalized = normalizeExerciseName(cleaned);
  if (!normalized) {
    throw new Error('Informe um nome válido para o exercício.');
  }

  const now = new Date().toISOString();

  await db.transaction(
    'rw',
    [db.workoutExercises, db.exerciseCatalog],
    async () => {
      const existing = await db.workoutExercises.get(exerciseId);
      if (!existing) return;

      await db.workoutExercises.put({
        ...existing,
        name: cleaned,
        normalizedName: normalized,
      });

      await upsertCatalogNamesInTx(db.exerciseCatalog, [cleaned], now);
    }
  );
}

export async function updateWorkoutExerciseNotes(
  exerciseId: string,
  notes: string
): Promise<void> {
  await db.transaction('rw', db.workoutExercises, async () => {
    const existing = await db.workoutExercises.get(exerciseId);
    if (!existing) return;

    await db.workoutExercises.put({
      ...existing,
      notes,
    });
  });
}

export async function removeWorkoutExercise(
  workoutId: string,
  exerciseId: string
): Promise<void> {
  await db.transaction(
    'rw',
    [db.workoutExercises, db.setLogs, db.workouts],
    async () => {
      await db.setLogs
        .where('workoutExerciseId')
        .equals(exerciseId)
        .delete();
      await db.workoutExercises.delete(exerciseId);

      const remaining = await db.workoutExercises
        .where('workoutId')
        .equals(workoutId)
        .toArray();

      remaining.sort((a, b) => a.order - b.order);

      const reindexed = remaining.map((item, idx) => ({
        ...item,
        order: idx,
      }));

      if (reindexed.length > 0) {
        await db.workoutExercises.bulkPut(reindexed);
      }

      const workout = await db.workouts.get(workoutId);
      if (workout) {
        await db.workouts.put({
          ...workout,
          totalValidSets: countWorkoutValidSets(reindexed),
        });
      }
    }
  );
}

export async function reorderWorkoutExercise(
  workoutId: string,
  exerciseId: string,
  direction: 'up' | 'down'
): Promise<void> {
  await db.transaction('rw', db.workoutExercises, async () => {
    const items = await db.workoutExercises
      .where('workoutId')
      .equals(workoutId)
      .toArray();

    items.sort((a, b) => a.order - b.order);

    const currentIndex = items.findIndex((item) => item.id === exerciseId);
    if (currentIndex === -1) return;

    const targetIndex =
      direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const swapped = [...items];
    const [moved] = swapped.splice(currentIndex, 1);
    swapped.splice(targetIndex, 0, moved);

    const reindexed = swapped.map((item, idx) => ({
      ...item,
      order: idx,
    }));

    await db.workoutExercises.bulkPut(reindexed);
  });
}

export async function discardWorkout(workoutId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      await db.setLogs.where('workoutId').equals(workoutId).delete();
      await db.workoutExercises.where('workoutId').equals(workoutId).delete();
      await db.workouts.delete(workoutId);
    }
  );
}

export async function finishWorkout(workoutId: string): Promise<Workout> {
  return db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const workout = await db.workouts.get(workoutId);
      if (!workout) {
        throw new Error('Treino não encontrado.');
      }

      const [exercises, allSetLogs] = await Promise.all([
        db.workoutExercises.where('workoutId').equals(workoutId).toArray(),
        db.setLogs.where('workoutId').equals(workoutId).toArray(),
      ]);

      if (exercises.length === 0) {
        throw new Error(
          'Adicione pelo menos 1 exercício antes de finalizar o treino.'
        );
      }

      const updatedExercises = exercises.map((ex) => {
        const exSets = allSetLogs.filter(
          (log) => log.workoutExerciseId === ex.id
        );
        return {
          ...ex,
          validSetsCount: countValidSets(exSets),
        };
      });

      await db.workoutExercises.bulkPut(updatedExercises);

      const completed: Workout = {
        ...workout,
        title: workout.title.trim() || getDefaultWorkoutTitle(),
        status: 'completed',
        finishedAt: new Date().toISOString(),
        totalValidSets: countWorkoutValidSets(updatedExercises),
      };

      await db.workouts.put(completed);
      return completed;
    }
  );
}

export async function listCompletedWorkoutsWithSummary(): Promise<
  CompletedWorkoutSummary[]
> {
  return db.transaction('r', [db.workouts, db.workoutExercises], async () => {
    const completed = await db.workouts
      .where('status')
      .equals('completed')
      .toArray();

    completed.sort((a, b) => {
      const dateA = a.finishedAt ?? a.startedAt;
      const dateB = b.finishedAt ?? b.startedAt;
      return dateB.localeCompare(dateA);
    });

    const allExercises = await db.workoutExercises.toArray();
    const countByWorkout = new Map<string, number>();

    for (const ex of allExercises) {
      countByWorkout.set(
        ex.workoutId,
        (countByWorkout.get(ex.workoutId) ?? 0) + 1
      );
    }

    return completed.map((workout) => ({
      workout,
      exerciseCount: countByWorkout.get(workout.id) ?? 0,
    }));
  });
}

export async function getHomeDashboardData(): Promise<HomeDashboardData> {
  return db.transaction('r', [db.workouts, db.workoutExercises], async () => {
    const [active, completedSummaries] = await Promise.all([
      db.workouts.where('status').equals('in_progress').first(),
      listCompletedWorkoutsWithSummary(),
    ]);

    const { start, end } = getCurrentWeekRange();
    const startMs = start.getTime();
    const endMs = end.getTime();

    const weeklyWorkouts = completedSummaries
      .map((item) => item.workout)
      .filter((workout) => {
        const refIso = workout.finishedAt ?? workout.startedAt;
        const ts = new Date(refIso).getTime();
        return !Number.isNaN(ts) && ts >= startMs && ts <= endMs;
      });

    const allCompleted = completedSummaries.map((item) => item.workout);

    return {
      activeWorkout: active ?? null,
      lastCompletedWorkout: completedSummaries[0] ?? null,
      weeklyCompletedCount: weeklyWorkouts.length,
      weeklyValidSets: countTotalValidSetsAcrossWorkouts(weeklyWorkouts),
      weeklyDaysCompleted: getCurrentWeekCompletedDays(allCompleted),
      currentWeekStreak: computeCurrentWeekStreak(allCompleted),
    };
  });
}

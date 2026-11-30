import { db } from '../database/db';
import type { SetLog, Workout, WorkoutExercise } from '../types/entities';
import {
  cleanExerciseName,
  normalizeExerciseName,
} from '../utils/exerciseName';
import { generateId } from '../utils/id';
import {
  computeChronologicalPrSetIds,
  computeExerciseRecords,
  type ExerciseRecordSummary,
} from '../utils/records';
import { countValidSets, countWarmupCompletedSets } from '../utils/volume';
import { upsertCatalogNamesInTx } from './exerciseCatalogService';

export interface HistoryWorkoutListItem {
  workout: Workout;
  exerciseCount: number;
  exerciseNames: string[];
  validSets: number;
  warmupSets: number;
  prCount: number;
}

export interface WorkoutDetailExercise {
  exercise: WorkoutExercise;
  sets: SetLog[];
  validSetsCount: number;
  warmupSetsCount: number;
  hasPr: boolean;
}

export interface WorkoutDetailData {
  workout: Workout;
  exercises: WorkoutDetailExercise[];
  totalValidSets: number;
  totalWarmupSets: number;
  prSetIds: string[];
}

export interface ExerciseSessionHistoryItem {
  workout: Workout;
  exercise: WorkoutExercise;
  sets: SetLog[];
  validSetsCount: number;
  hasPr: boolean;
}

export interface ExerciseHistoryDetail {
  summary: ExerciseRecordSummary;
  sessions: ExerciseSessionHistoryItem[];
  prSetIds: string[];
}

export async function listDetailedHistoryWorkouts(): Promise<
  HistoryWorkoutListItem[]
> {
  return db.transaction(
    'r',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const [allWorkouts, allExercises, allSetLogs] = await Promise.all([
        db.workouts.where('status').equals('completed').toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
      ]);

      const prSetIds = computeChronologicalPrSetIds({
        workouts: allWorkouts,
        exercises: allExercises,
        setLogs: allSetLogs,
      });

      allWorkouts.sort((a, b) => {
        const dateA = a.finishedAt ?? a.startedAt;
        const dateB = b.finishedAt ?? b.startedAt;
        return dateB.localeCompare(dateA);
      });

      const exercisesByWorkout = new Map<string, WorkoutExercise[]>();
      for (const ex of allExercises) {
        const list = exercisesByWorkout.get(ex.workoutId);
        if (list) list.push(ex);
        else exercisesByWorkout.set(ex.workoutId, [ex]);
      }

      const setsByWorkout = new Map<string, SetLog[]>();
      for (const log of allSetLogs) {
        const list = setsByWorkout.get(log.workoutId);
        if (list) list.push(log);
        else setsByWorkout.set(log.workoutId, [log]);
      }

      return allWorkouts.map((workout) => {
        const wExercises = (exercisesByWorkout.get(workout.id) ?? [])
          .slice()
          .sort((a, b) => a.order - b.order);
        const wSets = setsByWorkout.get(workout.id) ?? [];

        const prCount = wSets.reduce(
          (acc, s) => acc + (prSetIds.has(s.id) ? 1 : 0),
          0
        );

        return {
          workout,
          exerciseCount: wExercises.length,
          exerciseNames: wExercises.map((e) => e.name),
          validSets: countValidSets(wSets),
          warmupSets: countWarmupCompletedSets(wSets),
          prCount,
        };
      });
    }
  );
}

export async function getWorkoutDetail(
  workoutId: string
): Promise<WorkoutDetailData | null> {
  return db.transaction(
    'r',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const workout = await db.workouts.get(workoutId);
      if (!workout) return null;

      const [allCompletedWorkouts, allExercises, allSetLogs] = await Promise.all([
        db.workouts.where('status').equals('completed').toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
      ]);

      const prSetIdSet = computeChronologicalPrSetIds({
        workouts: allCompletedWorkouts,
        exercises: allExercises,
        setLogs: allSetLogs,
      });

      const workoutExercises = allExercises
        .filter((ex) => ex.workoutId === workoutId)
        .sort((a, b) => a.order - b.order);

      const workoutSets = allSetLogs.filter((s) => s.workoutId === workoutId);

      const detailedExercises: WorkoutDetailExercise[] = workoutExercises.map(
        (exercise) => {
          const sets = workoutSets
            .filter((s) => s.workoutExerciseId === exercise.id)
            .sort((a, b) => a.order - b.order);

          return {
            exercise,
            sets,
            validSetsCount: countValidSets(sets),
            warmupSetsCount: countWarmupCompletedSets(sets),
            hasPr: sets.some((s) => prSetIdSet.has(s.id)),
          };
        }
      );

      const prSetIds = workoutSets
        .filter((s) => prSetIdSet.has(s.id))
        .map((s) => s.id);

      return {
        workout,
        exercises: detailedExercises,
        totalValidSets: countValidSets(workoutSets),
        totalWarmupSets: countWarmupCompletedSets(workoutSets),
        prSetIds,
      };
    }
  );
}

export async function listExerciseRecords(): Promise<ExerciseRecordSummary[]> {
  return db.transaction(
    'r',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const [workouts, exercises, setLogs] = await Promise.all([
        db.workouts.where('status').equals('completed').toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
      ]);

      return computeExerciseRecords({ workouts, exercises, setLogs });
    }
  );
}

export async function getExerciseHistoryDetail(
  normalizedName: string
): Promise<ExerciseHistoryDetail | null> {
  return db.transaction(
    'r',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const [workouts, exercises, setLogs] = await Promise.all([
        db.workouts.where('status').equals('completed').toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
      ]);

      const allRecords = computeExerciseRecords({
        workouts,
        exercises,
        setLogs,
      });
      const summary = allRecords.find(
        (item) => item.normalizedName === normalizedName
      );
      if (!summary) return null;

      const prSetIdSet = computeChronologicalPrSetIds({
        workouts,
        exercises,
        setLogs,
      });

      const workoutMap = new Map(workouts.map((w) => [w.id, w]));

      const matchingExercises = exercises.filter(
        (ex) =>
          ex.normalizedName === normalizedName && workoutMap.has(ex.workoutId)
      );

      const sessions: ExerciseSessionHistoryItem[] = matchingExercises
        .map((exercise) => {
          const workout = workoutMap.get(exercise.workoutId)!;
          const sets = setLogs
            .filter((s) => s.workoutExerciseId === exercise.id)
            .sort((a, b) => a.order - b.order);

          return {
            workout,
            exercise,
            sets,
            validSetsCount: countValidSets(sets),
            hasPr: sets.some((s) => prSetIdSet.has(s.id)),
          };
        })
        .sort((a, b) => {
          const dateA = a.workout.finishedAt ?? a.workout.startedAt;
          const dateB = b.workout.finishedAt ?? b.workout.startedAt;
          return dateB.localeCompare(dateA);
        });

      const relevantPrIds = sessions
        .flatMap((s) => s.sets)
        .filter((s) => prSetIdSet.has(s.id))
        .map((s) => s.id);

      return {
        summary,
        sessions,
        prSetIds: relevantPrIds,
      };
    }
  );
}

export async function deleteCompletedWorkout(workoutId: string): Promise<void> {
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

export async function repeatWorkoutFromHistory(
  sourceWorkoutId: string
): Promise<Workout> {
  return db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.exerciseCatalog],
    async () => {
      const existingActive = await db.workouts
        .where('status')
        .equals('in_progress')
        .first();
      if (existingActive) {
        return existingActive;
      }

      const source = await db.workouts.get(sourceWorkoutId);
      if (!source) {
        throw new Error('Treino de origem não encontrado.');
      }

      const sourceExercises = await db.workoutExercises
        .where('workoutId')
        .equals(sourceWorkoutId)
        .toArray();
      sourceExercises.sort((a, b) => a.order - b.order);

      const now = new Date().toISOString();
      const newWorkoutId = generateId();

      const nextWorkout: Workout = {
        id: newWorkoutId,
        routineId: source.routineId ?? null,
        title: source.title,
        startedAt: now,
        finishedAt: null,
        notes: source.notes ?? '',
        status: 'in_progress',
        totalValidSets: 0,
      };

      const nextExercises: WorkoutExercise[] = sourceExercises.map(
        (ex, index) => {
          const cleaned = cleanExerciseName(ex.name);
          return {
            id: generateId(),
            workoutId: newWorkoutId,
            name: cleaned,
            normalizedName: normalizeExerciseName(cleaned),
            order: index,
            notes: ex.notes,
            validSetsCount: 0,
          };
        }
      );

      await db.workouts.add(nextWorkout);
      if (nextExercises.length > 0) {
        await db.workoutExercises.bulkAdd(nextExercises);
        await upsertCatalogNamesInTx(
          db.exerciseCatalog,
          nextExercises.map((e) => e.name),
          now
        );
      }

      return nextWorkout;
    }
  );
}

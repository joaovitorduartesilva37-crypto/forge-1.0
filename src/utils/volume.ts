import type { SetLog, Workout, WorkoutExercise } from '../types/entities';

/**
 * Fonte única de verdade da regra de volume do FORGE:
 * apenas séries marcadas como válidas E concluídas contam para o volume.
 * Séries de aquecimento (isValidSet === false) ou não concluídas nunca somam.
 */
export function isEffectiveValidSet(
  set: Pick<SetLog, 'isCompleted' | 'isValidSet'>
): boolean {
  return set.isCompleted === true && set.isValidSet === true;
}

export function countValidSets(
  sets: readonly Pick<SetLog, 'isCompleted' | 'isValidSet'>[]
): number {
  return sets.reduce((total, set) => total + (isEffectiveValidSet(set) ? 1 : 0), 0);
}

export function countWarmupCompletedSets(
  sets: readonly Pick<SetLog, 'isCompleted' | 'isValidSet'>[]
): number {
  return sets.reduce(
    (total, set) => total + (set.isCompleted && !set.isValidSet ? 1 : 0),
    0
  );
}

export function countCompletedSets(
  sets: readonly Pick<SetLog, 'isCompleted'>[]
): number {
  return sets.reduce((total, set) => total + (set.isCompleted ? 1 : 0), 0);
}

export function countWorkoutValidSets(
  exercises: readonly Pick<WorkoutExercise, 'validSetsCount'>[]
): number {
  return exercises.reduce((total, item) => total + item.validSetsCount, 0);
}

export function countTotalValidSetsAcrossWorkouts(
  workouts: readonly Pick<Workout, 'totalValidSets'>[]
): number {
  return workouts.reduce((total, workout) => total + workout.totalValidSets, 0);
}

export interface ExerciseVolumeSummary {
  normalizedName: string;
  displayName: string;
  validSets: number;
}

/**
 * Agrupa o volume (séries válidas concluídas) por exercício normalizado.
 */
export function groupVolumeByExercise(
  exercises: readonly WorkoutExercise[],
  setLogs: readonly SetLog[]
): ExerciseVolumeSummary[] {
  const exerciseById = new Map<string, WorkoutExercise>();
  for (const ex of exercises) {
    exerciseById.set(ex.id, ex);
  }

  const grouped = new Map<string, ExerciseVolumeSummary>();

  for (const ex of exercises) {
    if (!grouped.has(ex.normalizedName)) {
      grouped.set(ex.normalizedName, {
        normalizedName: ex.normalizedName,
        displayName: ex.name,
        validSets: 0,
      });
    }
  }

  for (const log of setLogs) {
    if (!isEffectiveValidSet(log)) continue;
    const ex = exerciseById.get(log.workoutExerciseId);
    if (!ex) continue;

    const entry = grouped.get(ex.normalizedName);
    if (entry) {
      entry.validSets += 1;
      entry.displayName = ex.name;
    }
  }

  return Array.from(grouped.values()).sort((a, b) => b.validSets - a.validSets);
}

export function formatValidSetsLabel(count: number): string {
  return count === 1 ? '1 série válida' : `${count} séries válidas`;
}

export function formatExercisesCountLabel(count: number): string {
  return count === 1 ? '1 exercício' : `${count} exercícios`;
}

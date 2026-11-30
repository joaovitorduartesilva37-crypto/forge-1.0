import type {
  SetLog,
  WeightUnit,
  Workout,
  WorkoutExercise,
} from '../types/entities';
import { isEffectiveValidSet } from './volume';

export interface WeightRecord {
  weight: number;
  weightUnit: WeightUnit;
  reps: number | null;
  date: string;
  workoutId: string;
  setId: string;
}

export interface RepsRecord {
  reps: number;
  weight: number | null;
  weightUnit: WeightUnit;
  date: string;
  workoutId: string;
  setId: string;
}

export interface Estimated1RMRecord {
  value: number;
  weight: number;
  weightUnit: WeightUnit;
  reps: number;
  date: string;
  workoutId: string;
  setId: string;
}

export interface ExerciseRecordSummary {
  normalizedName: string;
  displayName: string;
  sessionsCount: number;
  totalValidSets: number;
  lastPerformedAt: string;
  bestWeight: WeightRecord | null;
  bestReps: RepsRecord | null;
  bestEstimated1RM: Estimated1RMRecord | null;
}

/**
 * Converte peso para kg apenas para comparação justa entre registros
 * caso o usuário tenha alternado entre kg e lb ao longo do tempo.
 * A exibição sempre usa a carga e a unidade originais registradas na série.
 */
function toComparableKg(weight: number, unit: WeightUnit): number {
  return unit === 'lb' ? weight * 0.45359237 : weight;
}

/**
 * Estimativa de 1RM pela fórmula de Epley (apenas para séries válidas
 * com carga positiva e 1 ou mais repetições).
 */
export function estimateEpley1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  const raw = weight * (1 + reps / 30);
  return Math.round(raw * 10) / 10;
}

export function formatWeightValue(weight: number | null, unit: WeightUnit): string {
  if (weight === null) return '—';
  const formatted = Number.isInteger(weight)
    ? String(weight)
    : weight.toFixed(1).replace('.', ',');
  return `${formatted} ${unit}`;
}

interface CompletedContext {
  workouts: readonly Workout[];
  exercises: readonly WorkoutExercise[];
  setLogs: readonly SetLog[];
}

/**
 * Calcula o resumo de recordes pessoais e volume acumulado para todos
 * os exercícios presentes em treinos concluídos.
 */
export function computeExerciseRecords({
  workouts,
  exercises,
  setLogs,
}: CompletedContext): ExerciseRecordSummary[] {
  const completedWorkouts = workouts.filter((w) => w.status === 'completed');
  const workoutMap = new Map<string, Workout>();
  for (const w of completedWorkouts) {
    workoutMap.set(w.id, w);
  }

  const exerciseMap = new Map<string, WorkoutExercise>();
  const validExercises: WorkoutExercise[] = [];
  for (const ex of exercises) {
    if (!workoutMap.has(ex.workoutId)) continue;
    exerciseMap.set(ex.id, ex);
    validExercises.push(ex);
  }

  const byNormalized = new Map<
    string,
    {
      normalizedName: string;
      displayName: string;
      lastPerformedAt: string;
      workoutIds: Set<string>;
      totalValidSets: number;
      bestWeight: WeightRecord | null;
      bestWeightKg: number;
      bestReps: RepsRecord | null;
      bestRepsWeightKg: number;
      bestE1RM: Estimated1RMRecord | null;
      bestE1RMKg: number;
    }
  >();

  // 1. Registra sessões e nome de exibição mais recente
  for (const ex of validExercises) {
    const workout = workoutMap.get(ex.workoutId)!;
    const refDate = workout.finishedAt ?? workout.startedAt;
    const existing = byNormalized.get(ex.normalizedName);

    if (!existing) {
      byNormalized.set(ex.normalizedName, {
        normalizedName: ex.normalizedName,
        displayName: ex.name,
        lastPerformedAt: refDate,
        workoutIds: new Set([workout.id]),
        totalValidSets: 0,
        bestWeight: null,
        bestWeightKg: -1,
        bestReps: null,
        bestRepsWeightKg: -1,
        bestE1RM: null,
        bestE1RMKg: -1,
      });
    } else {
      existing.workoutIds.add(workout.id);
      if (refDate > existing.lastPerformedAt) {
        existing.lastPerformedAt = refDate;
        existing.displayName = ex.name;
      }
    }
  }

  // 2. Avalia exclusivamente séries válidas concluídas
  for (const log of setLogs) {
    if (!isEffectiveValidSet(log)) continue;
    const ex = exerciseMap.get(log.workoutExerciseId);
    if (!ex) continue;
    const workout = workoutMap.get(ex.workoutId);
    if (!workout) continue;

    const bucket = byNormalized.get(ex.normalizedName);
    if (!bucket) continue;

    const refDate = log.completedAt ?? workout.finishedAt ?? workout.startedAt;
    bucket.totalValidSets += 1;

    // PR de Carga
    if (log.weight !== null && log.weight > 0) {
      const compKg = toComparableKg(log.weight, log.weightUnit);
      const isBetterWeight =
        compKg > bucket.bestWeightKg ||
        (compKg === bucket.bestWeightKg &&
          (log.reps ?? 0) > (bucket.bestWeight?.reps ?? 0));

      if (isBetterWeight) {
        bucket.bestWeightKg = compKg;
        bucket.bestWeight = {
          weight: log.weight,
          weightUnit: log.weightUnit,
          reps: log.reps,
          date: refDate,
          workoutId: workout.id,
          setId: log.id,
        };
      }
    }

    // PR de Repetições
    if (log.reps !== null && log.reps > 0) {
      const compKg =
        log.weight !== null && log.weight > 0
          ? toComparableKg(log.weight, log.weightUnit)
          : 0;
      const prevReps = bucket.bestReps?.reps ?? 0;
      const isBetterReps =
        log.reps > prevReps ||
        (log.reps === prevReps && compKg > bucket.bestRepsWeightKg);

      if (isBetterReps) {
        bucket.bestRepsWeightKg = compKg;
        bucket.bestReps = {
          reps: log.reps,
          weight: log.weight,
          weightUnit: log.weightUnit,
          date: refDate,
          workoutId: workout.id,
          setId: log.id,
        };
      }
    }

    // Melhor e1RM (Epley)
    if (log.weight !== null && log.weight > 0 && log.reps !== null && log.reps > 0) {
      const e1rm = estimateEpley1RM(log.weight, log.reps);
      const e1rmKg = toComparableKg(e1rm, log.weightUnit);
      if (e1rmKg > bucket.bestE1RMKg) {
        bucket.bestE1RMKg = e1rmKg;
        bucket.bestE1RM = {
          value: e1rm,
          weight: log.weight,
          weightUnit: log.weightUnit,
          reps: log.reps,
          date: refDate,
          workoutId: workout.id,
          setId: log.id,
        };
      }
    }
  }

  return Array.from(byNormalized.values()).map((item) => ({
    normalizedName: item.normalizedName,
    displayName: item.displayName,
    sessionsCount: item.workoutIds.size,
    totalValidSets: item.totalValidSets,
    lastPerformedAt: item.lastPerformedAt,
    bestWeight: item.bestWeight,
    bestReps: item.bestReps,
    bestEstimated1RM: item.bestE1RM,
  }));
}

/**
 * Retorna os IDs das séries que estabeleceram um novo PR cronológico
 * (de carga ou de repetições) ao percorrer todos os treinos concluídos
 * em ordem cronológica.
 */
export function computeChronologicalPrSetIds({
  workouts,
  exercises,
  setLogs,
}: CompletedContext): Set<string> {
  const completedWorkouts = workouts
    .filter((w) => w.status === 'completed')
    .slice()
    .sort((a, b) => {
      const dateA = a.finishedAt ?? a.startedAt;
      const dateB = b.finishedAt ?? b.startedAt;
      return dateA.localeCompare(dateB);
    });

  const exercisesByWorkout = new Map<string, WorkoutExercise[]>();
  for (const ex of exercises) {
    const list = exercisesByWorkout.get(ex.workoutId);
    if (list) list.push(ex);
    else exercisesByWorkout.set(ex.workoutId, [ex]);
  }

  const setsByExercise = new Map<string, SetLog[]>();
  for (const log of setLogs) {
    const list = setsByExercise.get(log.workoutExerciseId);
    if (list) list.push(log);
    else setsByExercise.set(log.workoutExerciseId, [log]);
  }

  const prSetIds = new Set<string>();
  const bestWeightKgByEx = new Map<string, number>();
  const bestRepsByEx = new Map<string, number>();

  for (const workout of completedWorkouts) {
    const wExercises = (exercisesByWorkout.get(workout.id) ?? [])
      .slice()
      .sort((a, b) => a.order - b.order);

    for (const ex of wExercises) {
      const logs = (setsByExercise.get(ex.id) ?? [])
        .slice()
        .sort((a, b) => a.order - b.order);

      for (const log of logs) {
        if (!isEffectiveValidSet(log)) continue;

        let brokePr = false;

        if (log.weight !== null && log.weight > 0) {
          const compKg = toComparableKg(log.weight, log.weightUnit);
          const prev = bestWeightKgByEx.get(ex.normalizedName);
          if (prev === undefined || compKg > prev) {
            bestWeightKgByEx.set(ex.normalizedName, compKg);
            brokePr = true;
          }
        }

        if (log.reps !== null && log.reps > 0) {
          const prevReps = bestRepsByEx.get(ex.normalizedName);
          if (prevReps === undefined || log.reps > prevReps) {
            bestRepsByEx.set(ex.normalizedName, log.reps);
            brokePr = true;
          }
        }

        if (brokePr) {
          prSetIds.add(log.id);
        }
      }
    }
  }

  return prSetIds;
}

import type {
  SetLog,
  WeightUnit,
  Workout,
  WorkoutExercise,
} from '../types/entities';
import { formatShortDatePtBr, getCurrentWeekRange } from './date';
import { estimateEpley1RM } from './records';
import {
  countValidSets,
  groupVolumeByExercise,
  isEffectiveValidSet,
  type ExerciseVolumeSummary,
} from './volume';

export type AnalyticsPeriod = '4w' | '8w' | '12w' | 'all';

export interface AnalyticsRawDataset {
  workouts: Workout[];
  exercises: WorkoutExercise[];
  setLogs: SetLog[];
}

export interface WeeklyBucket {
  weekKey: string;
  label: string;
  validSets: number;
  workoutsCount: number;
  totalMinutes: number;
}

export interface WeekdayDistributionItem {
  dayIndex: number; // 0 = Seg .. 6 = Dom
  label: string;
  workoutsCount: number;
}

export interface DashboardKPIs {
  workoutsCount: number;
  totalValidSets: number;
  avgValidSetsPerWeek: number;
  avgWorkoutsPerWeek: number;
  avgDurationMinutes: number | null;
  currentWeekStreak: number;
}

export interface ExerciseAnalyticsOption {
  normalizedName: string;
  displayName: string;
  sessionsCount: number;
  totalValidSets: number;
  lastPerformedAt: string;
}

export interface ExerciseProgressionPoint {
  dateIso: string;
  dateLabel: string;
  workoutId: string;
  workoutTitle: string;
  validSets: number;
  maxWeight: number | null;
  weightUnit: WeightUnit;
  bestE1RM: number | null;
}

export interface AnalyticsSummary {
  kpis: DashboardKPIs;
  weeklySeries: WeeklyBucket[];
  weekdayDistribution: WeekdayDistributionItem[];
  topExercises: ExerciseVolumeSummary[];
  exerciseOptions: ExerciseAnalyticsOption[];
}

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;

export function getMondayOfWeek(date: Date): Date {
  const day = date.getDay(); // 0 (Dom) .. 6 (Sáb)
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + diffToMonday,
    0,
    0,
    0,
    0
  );
}

export function getWeekKey(monday: Date): string {
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const d = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatWeekLabel(monday: Date): string {
  const d = String(monday.getDate()).padStart(2, '0');
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

function getWorkoutDurationMinutes(workout: Workout): number | null {
  if (!workout.finishedAt) return null;
  const start = new Date(workout.startedAt).getTime();
  const end = new Date(workout.finishedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 60000);
}

/**
 * Calcula a sequência de semanas consecutivas (seg–dom, fuso local)
 * com pelo menos 1 treino concluído. Se a semana atual ainda não tem treino,
 * verifica se a semana imediatamente anterior mantém a sequência ativa.
 */
export function computeCurrentWeekStreak(
  completedWorkouts: readonly Workout[],
  now: Date = new Date()
): number {
  if (completedWorkouts.length === 0) return 0;

  const weeksWithWorkouts = new Set<string>();
  for (const w of completedWorkouts) {
    const ref = new Date(w.finishedAt ?? w.startedAt);
    if (Number.isNaN(ref.getTime())) continue;
    weeksWithWorkouts.add(getWeekKey(getMondayOfWeek(ref)));
  }

  let cursor = getMondayOfWeek(now);
  if (!weeksWithWorkouts.has(getWeekKey(cursor))) {
    cursor = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() - 7,
      0,
      0,
      0,
      0
    );
    if (!weeksWithWorkouts.has(getWeekKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (weeksWithWorkouts.has(getWeekKey(cursor))) {
    streak += 1;
    cursor = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() - 7,
      0,
      0,
      0,
      0
    );
  }

  return streak;
}

/**
 * Retorna um vetor de 7 booleanos (Seg = 0 .. Dom = 6) indicando em quais dias
 * da semana atual houve pelo menos 1 treino concluído.
 */
export function getCurrentWeekCompletedDays(
  completedWorkouts: readonly Workout[],
  now: Date = new Date()
): boolean[] {
  const days = [false, false, false, false, false, false, false];
  const { start, end } = getCurrentWeekRange(now);
  const startMs = start.getTime();
  const endMs = end.getTime();

  for (const w of completedWorkouts) {
    const ref = new Date(w.finishedAt ?? w.startedAt);
    const ts = ref.getTime();
    if (Number.isNaN(ts) || ts < startMs || ts > endMs) continue;
    const jsDay = ref.getDay(); // 0=Dom .. 6=Sab
    const mondayIdx = jsDay === 0 ? 6 : jsDay - 1;
    days[mondayIdx] = true;
  }

  return days;
}

function getPeriodWeeksCount(period: AnalyticsPeriod): number | null {
  switch (period) {
    case '4w':
      return 4;
    case '8w':
      return 8;
    case '12w':
      return 12;
    case 'all':
      return null;
  }
}

export function computeAnalyticsSummary(
  dataset: AnalyticsRawDataset,
  period: AnalyticsPeriod,
  now: Date = new Date()
): AnalyticsSummary {
  const completedWorkouts = dataset.workouts
    .filter((w) => w.status === 'completed')
    .slice()
    .sort((a, b) =>
      (a.finishedAt ?? a.startedAt).localeCompare(b.finishedAt ?? b.startedAt)
    );

  const currentMonday = getMondayOfWeek(now);
  const fixedWeeks = getPeriodWeeksCount(period);

  let rangeStartMonday: Date;
  if (fixedWeeks !== null) {
    rangeStartMonday = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() - (fixedWeeks - 1) * 7,
      0,
      0,
      0,
      0
    );
  } else if (completedWorkouts.length > 0) {
    const firstDate = new Date(
      completedWorkouts[0].finishedAt ?? completedWorkouts[0].startedAt
    );
    rangeStartMonday = Number.isNaN(firstDate.getTime())
      ? currentMonday
      : getMondayOfWeek(firstDate);
  } else {
    rangeStartMonday = currentMonday;
  }

  const rangeStartMs = rangeStartMonday.getTime();

  const periodWorkouts = completedWorkouts.filter((w) => {
    const ts = new Date(w.finishedAt ?? w.startedAt).getTime();
    return !Number.isNaN(ts) && ts >= rangeStartMs;
  });

  const periodWorkoutIds = new Set(periodWorkouts.map((w) => w.id));
  const periodExercises = dataset.exercises.filter((ex) =>
    periodWorkoutIds.has(ex.workoutId)
  );
  const periodSetLogs = dataset.setLogs.filter((s) =>
    periodWorkoutIds.has(s.workoutId)
  );

  // Build continuous weekly buckets from rangeStartMonday to currentMonday
  const weeklyMap = new Map<string, WeeklyBucket>();
  const weeklySeries: WeeklyBucket[] = [];

  if (completedWorkouts.length > 0) {
    let cursor = new Date(rangeStartMonday.getTime());
    let guard = 0;
    while (cursor.getTime() <= currentMonday.getTime() && guard < 104) {
      const key = getWeekKey(cursor);
      const bucket: WeeklyBucket = {
        weekKey: key,
        label: formatWeekLabel(cursor),
        validSets: 0,
        workoutsCount: 0,
        totalMinutes: 0,
      };
      weeklyMap.set(key, bucket);
      weeklySeries.push(bucket);

      cursor = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + 7,
        0,
        0,
        0,
        0
      );
      guard += 1;
    }
  }

  // Group setLogs by workoutId for authoritative valid set counts
  const setsByWorkout = new Map<string, SetLog[]>();
  for (const log of periodSetLogs) {
    const list = setsByWorkout.get(log.workoutId);
    if (list) list.push(log);
    else setsByWorkout.set(log.workoutId, [log]);
  }

  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  let totalValidSets = 0;
  let durationSum = 0;
  let durationCount = 0;

  for (const workout of periodWorkouts) {
    const refDate = new Date(workout.finishedAt ?? workout.startedAt);
    if (Number.isNaN(refDate.getTime())) continue;

    const wSets = setsByWorkout.get(workout.id) ?? [];
    const validSets = countValidSets(wSets);
    totalValidSets += validSets;

    const durationMin = getWorkoutDurationMinutes(workout);
    if (durationMin !== null) {
      durationSum += durationMin;
      durationCount += 1;
    }

    const weekKey = getWeekKey(getMondayOfWeek(refDate));
    const bucket = weeklyMap.get(weekKey);
    if (bucket) {
      bucket.workoutsCount += 1;
      bucket.validSets += validSets;
      if (durationMin !== null) {
        bucket.totalMinutes += durationMin;
      }
    }

    const jsDay = refDate.getDay();
    const mondayIdx = jsDay === 0 ? 6 : jsDay - 1;
    weekdayCounts[mondayIdx] += 1;
  }

  const weeksDivisor = Math.max(1, weeklySeries.length);

  const kpis: DashboardKPIs = {
    workoutsCount: periodWorkouts.length,
    totalValidSets,
    avgValidSetsPerWeek: Math.round((totalValidSets / weeksDivisor) * 10) / 10,
    avgWorkoutsPerWeek:
      Math.round((periodWorkouts.length / weeksDivisor) * 10) / 10,
    avgDurationMinutes:
      durationCount > 0 ? Math.round(durationSum / durationCount) : null,
    currentWeekStreak: computeCurrentWeekStreak(completedWorkouts, now),
  };

  const weekdayDistribution: WeekdayDistributionItem[] = WEEKDAY_LABELS.map(
    (label, dayIndex) => ({
      dayIndex,
      label,
      workoutsCount: weekdayCounts[dayIndex],
    })
  );

  const topExercises = groupVolumeByExercise(periodExercises, periodSetLogs).slice(
    0,
    8
  );

  // Build selectable exercises list across all completed workouts
  const completedWorkoutMap = new Map(completedWorkouts.map((w) => [w.id, w]));
  const allCompletedExercises = dataset.exercises.filter((ex) =>
    completedWorkoutMap.has(ex.workoutId)
  );
  const exerciseById = new Map(allCompletedExercises.map((ex) => [ex.id, ex]));

  const optionMap = new Map<
    string,
    {
      normalizedName: string;
      displayName: string;
      workoutIds: Set<string>;
      totalValidSets: number;
      lastPerformedAt: string;
    }
  >();

  for (const ex of allCompletedExercises) {
    const workout = completedWorkoutMap.get(ex.workoutId)!;
    const refIso = workout.finishedAt ?? workout.startedAt;
    const existing = optionMap.get(ex.normalizedName);
    if (!existing) {
      optionMap.set(ex.normalizedName, {
        normalizedName: ex.normalizedName,
        displayName: ex.name,
        workoutIds: new Set([workout.id]),
        totalValidSets: 0,
        lastPerformedAt: refIso,
      });
    } else {
      existing.workoutIds.add(workout.id);
      if (refIso > existing.lastPerformedAt) {
        existing.lastPerformedAt = refIso;
        existing.displayName = ex.name;
      }
    }
  }

  for (const log of dataset.setLogs) {
    if (!isEffectiveValidSet(log)) continue;
    const ex = exerciseById.get(log.workoutExerciseId);
    if (!ex) continue;
    const entry = optionMap.get(ex.normalizedName);
    if (entry) {
      entry.totalValidSets += 1;
    }
  }

  const exerciseOptions: ExerciseAnalyticsOption[] = Array.from(
    optionMap.values()
  )
    .map((item) => ({
      normalizedName: item.normalizedName,
      displayName: item.displayName,
      sessionsCount: item.workoutIds.size,
      totalValidSets: item.totalValidSets,
      lastPerformedAt: item.lastPerformedAt,
    }))
    .sort((a, b) => {
      if (b.totalValidSets !== a.totalValidSets) {
        return b.totalValidSets - a.totalValidSets;
      }
      return b.lastPerformedAt.localeCompare(a.lastPerformedAt);
    });

  return {
    kpis,
    weeklySeries,
    weekdayDistribution,
    topExercises,
    exerciseOptions,
  };
}

/**
 * Gera a série temporal de progressão de um exercício específico
 * (carga máxima, melhor e1RM e séries válidas por sessão).
 */
export function computeExerciseProgression(
  dataset: AnalyticsRawDataset,
  normalizedName: string,
  fallbackUnit: WeightUnit = 'kg'
): ExerciseProgressionPoint[] {
  if (!normalizedName) return [];

  const completedWorkoutMap = new Map(
    dataset.workouts
      .filter((w) => w.status === 'completed')
      .map((w) => [w.id, w])
  );

  const matchingExercises = dataset.exercises.filter(
    (ex) =>
      ex.normalizedName === normalizedName &&
      completedWorkoutMap.has(ex.workoutId)
  );

  const setsByExercise = new Map<string, SetLog[]>();
  for (const log of dataset.setLogs) {
    const list = setsByExercise.get(log.workoutExerciseId);
    if (list) list.push(log);
    else setsByExercise.set(log.workoutExerciseId, [log]);
  }

  const points: ExerciseProgressionPoint[] = matchingExercises
    .map((ex) => {
      const workout = completedWorkoutMap.get(ex.workoutId)!;
      const dateIso = workout.finishedAt ?? workout.startedAt;
      const logs = setsByExercise.get(ex.id) ?? [];

      const effectiveSets = logs.filter(isEffectiveValidSet);
      let maxWeight: number | null = null;
      let weightUnit: WeightUnit = fallbackUnit;
      let bestE1RM: number | null = null;

      for (const s of effectiveSets) {
        if (s.weight !== null && s.weight > 0) {
          if (maxWeight === null || s.weight > maxWeight) {
            maxWeight = s.weight;
            weightUnit = s.weightUnit;
          }
          if (s.reps !== null && s.reps > 0) {
            const e1rm = estimateEpley1RM(s.weight, s.reps);
            if (bestE1RM === null || e1rm > bestE1RM) {
              bestE1RM = e1rm;
              weightUnit = s.weightUnit;
            }
          }
        }
      }

      return {
        dateIso,
        dateLabel: formatShortDatePtBr(dateIso),
        workoutId: workout.id,
        workoutTitle: workout.title,
        validSets: effectiveSets.length,
        maxWeight,
        weightUnit,
        bestE1RM,
      };
    })
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  return points;
}

import { describe, expect, it } from 'vitest';
import type { SetLog, Workout, WorkoutExercise } from '../../types/entities';
import {
  computeAnalyticsSummary,
  computeCurrentWeekStreak,
  computeExerciseProgression,
} from '../analytics';

describe('analytics engine', () => {
  const now = new Date(2026, 10, 25, 15, 0, 0); // Quarta, 25 Nov 2026

  const workouts: Workout[] = [
    {
      id: 'w1',
      title: 'Push',
      startedAt: new Date(2026, 10, 16, 10, 0, 0).toISOString(), // Seg semana anterior
      finishedAt: new Date(2026, 10, 16, 11, 0, 0).toISOString(),
      status: 'completed',
      totalValidSets: 2,
    },
    {
      id: 'w2',
      title: 'Push',
      startedAt: new Date(2026, 10, 23, 10, 0, 0).toISOString(), // Seg semana atual
      finishedAt: new Date(2026, 10, 23, 10, 50, 0).toISOString(),
      status: 'completed',
      totalValidSets: 3,
    },
  ];

  const exercises: WorkoutExercise[] = [
    {
      id: 'e1',
      workoutId: 'w1',
      name: 'Supino Reto',
      normalizedName: 'supino reto',
      order: 0,
      validSetsCount: 2,
    },
    {
      id: 'e2',
      workoutId: 'w2',
      name: 'Supino Reto',
      normalizedName: 'supino reto',
      order: 0,
      validSetsCount: 3,
    },
  ];

  const setLogs: SetLog[] = [
    {
      id: 's1',
      workoutId: 'w1',
      workoutExerciseId: 'e1',
      order: 0,
      weight: 80,
      weightUnit: 'kg',
      reps: 8,
      isValidSet: true,
      isCompleted: true,
      completedAt: new Date(2026, 10, 16, 10, 15, 0).toISOString(),
    },
    {
      id: 's2',
      workoutId: 'w1',
      workoutExerciseId: 'e1',
      order: 1,
      weight: 80,
      weightUnit: 'kg',
      reps: 8,
      isValidSet: true,
      isCompleted: true,
      completedAt: new Date(2026, 10, 16, 10, 20, 0).toISOString(),
    },
    {
      id: 's3',
      workoutId: 'w2',
      workoutExerciseId: 'e2',
      order: 0,
      weight: 85,
      weightUnit: 'kg',
      reps: 8,
      isValidSet: true,
      isCompleted: true,
      completedAt: new Date(2026, 10, 23, 10, 15, 0).toISOString(),
    },
    {
      id: 's4',
      workoutId: 'w2',
      workoutExerciseId: 'e2',
      order: 1,
      weight: 85,
      weightUnit: 'kg',
      reps: 7,
      isValidSet: true,
      isCompleted: true,
      completedAt: new Date(2026, 10, 23, 10, 20, 0).toISOString(),
    },
    {
      id: 's5',
      workoutId: 'w2',
      workoutExerciseId: 'e2',
      order: 2,
      weight: 85,
      weightUnit: 'kg',
      reps: 6,
      isValidSet: true,
      isCompleted: true,
      completedAt: new Date(2026, 10, 23, 10, 25, 0).toISOString(),
    },
  ];

  it('computes consecutive weekly streak', () => {
    expect(computeCurrentWeekStreak(workouts, now)).toBe(2);
  });

  it('computes KPIs, weekly buckets and exercise progression', () => {
    const summary = computeAnalyticsSummary(
      { workouts, exercises, setLogs },
      '4w',
      now
    );
    expect(summary.kpis.workoutsCount).toBe(2);
    expect(summary.kpis.totalValidSets).toBe(5);
    expect(summary.kpis.avgDurationMinutes).toBe(55);
    expect(summary.weeklySeries).toHaveLength(4);

    const progression = computeExerciseProgression(
      { workouts, exercises, setLogs },
      'supino reto'
    );
    expect(progression).toHaveLength(2);
    expect(progression[0].maxWeight).toBe(80);
    expect(progression[1].maxWeight).toBe(85);
    expect(progression[1].validSets).toBe(3);
  });
});

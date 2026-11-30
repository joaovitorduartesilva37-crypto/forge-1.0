import { describe, expect, it } from 'vitest';
import type { SetLog, Workout, WorkoutExercise } from '../../types/entities';
import {
  computeChronologicalPrSetIds,
  computeExerciseRecords,
  estimateEpley1RM,
} from '../records';

describe('records engine', () => {
  it('computes Epley 1RM accurately', () => {
    expect(estimateEpley1RM(100, 1)).toBe(100);
    expect(estimateEpley1RM(100, 10)).toBe(133.3);
    expect(estimateEpley1RM(0, 10)).toBe(0);
  });

  it('ignores warmup and incomplete sets when computing PRs', () => {
    const workouts: Workout[] = [
      {
        id: 'w1',
        title: 'Treino A',
        startedAt: '2026-11-10T10:00:00.000Z',
        finishedAt: '2026-11-10T11:00:00.000Z',
        status: 'completed',
        totalValidSets: 2,
      },
      {
        id: 'w2',
        title: 'Treino A',
        startedAt: '2026-11-17T10:00:00.000Z',
        finishedAt: '2026-11-17T11:00:00.000Z',
        status: 'completed',
        totalValidSets: 1,
      },
    ];

    const exercises: WorkoutExercise[] = [
      {
        id: 'e1',
        workoutId: 'w1',
        name: 'Agachamento',
        normalizedName: 'agachamento',
        order: 0,
        validSetsCount: 2,
      },
      {
        id: 'e2',
        workoutId: 'w2',
        name: 'Agachamento',
        normalizedName: 'agachamento',
        order: 0,
        validSetsCount: 1,
      },
    ];

    const setLogs: SetLog[] = [
      {
        id: 's1',
        workoutId: 'w1',
        workoutExerciseId: 'e1',
        order: 0,
        weight: 100,
        weightUnit: 'kg',
        reps: 8,
        isValidSet: true,
        isCompleted: true,
        completedAt: '2026-11-10T10:20:00.000Z',
      },
      {
        id: 's2',
        workoutId: 'w1',
        workoutExerciseId: 'e1',
        order: 1,
        weight: 150,
        weightUnit: 'kg',
        reps: 12,
        isValidSet: false, // aquecimento não conta
        isCompleted: true,
        completedAt: '2026-11-10T10:25:00.000Z',
      },
      {
        id: 's3',
        workoutId: 'w2',
        workoutExerciseId: 'e2',
        order: 0,
        weight: 110,
        weightUnit: 'kg',
        reps: 6,
        isValidSet: true,
        isCompleted: true,
        completedAt: '2026-11-17T10:20:00.000Z',
      },
      {
        id: 's4',
        workoutId: 'w2',
        workoutExerciseId: 'e2',
        order: 1,
        weight: 200,
        weightUnit: 'kg',
        reps: 5,
        isValidSet: true,
        isCompleted: false, // não concluída não conta
        completedAt: null,
      },
    ];

    const records = computeExerciseRecords({ workouts, exercises, setLogs });
    expect(records).toHaveLength(1);
    expect(records[0].bestWeight?.weight).toBe(110);
    expect(records[0].bestReps?.reps).toBe(8);
    expect(records[0].totalValidSets).toBe(2);

    const prIds = computeChronologicalPrSetIds({ workouts, exercises, setLogs });
    expect(prIds.has('s1')).toBe(true);
    expect(prIds.has('s2')).toBe(false);
    expect(prIds.has('s3')).toBe(true);
    expect(prIds.has('s4')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import type { SetLog, WorkoutExercise } from '../../types/entities';
import {
  countCompletedSets,
  countValidSets,
  countWarmupCompletedSets,
  groupVolumeByExercise,
  isEffectiveValidSet,
} from '../volume';

function makeSet(overrides: Partial<SetLog>): SetLog {
  return {
    id: 's1',
    workoutId: 'w1',
    workoutExerciseId: 'e1',
    order: 0,
    weight: 80,
    weightUnit: 'kg',
    reps: 8,
    isValidSet: true,
    isCompleted: true,
    completedAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  };
}

describe('volume rules (séries válidas)', () => {
  it('counts only completed AND valid sets', () => {
    const sets: SetLog[] = [
      makeSet({ id: '1', isValidSet: true, isCompleted: true }),
      makeSet({ id: '2', isValidSet: true, isCompleted: true }),
      makeSet({ id: '3', isValidSet: false, isCompleted: true }), // aquecimento
      makeSet({ id: '4', isValidSet: true, isCompleted: false }), // não concluída
      makeSet({ id: '5', isValidSet: false, isCompleted: false }),
    ];

    expect(isEffectiveValidSet(sets[0])).toBe(true);
    expect(isEffectiveValidSet(sets[2])).toBe(false);
    expect(isEffectiveValidSet(sets[3])).toBe(false);

    expect(countValidSets(sets)).toBe(2);
    expect(countWarmupCompletedSets(sets)).toBe(1);
    expect(countCompletedSets(sets)).toBe(3);
  });

  it('groups valid sets by normalized exercise name', () => {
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
        name: 'Supino reto',
        normalizedName: 'supino reto',
        order: 0,
        validSetsCount: 1,
      },
      {
        id: 'e3',
        workoutId: 'w1',
        name: 'Remada Curvada',
        normalizedName: 'remada curvada',
        order: 1,
        validSetsCount: 1,
      },
    ];

    const sets: SetLog[] = [
      makeSet({ id: 's1', workoutExerciseId: 'e1', isValidSet: true, isCompleted: true }),
      makeSet({ id: 's2', workoutExerciseId: 'e1', isValidSet: true, isCompleted: true }),
      makeSet({ id: 's3', workoutExerciseId: 'e1', isValidSet: false, isCompleted: true }),
      makeSet({ id: 's4', workoutExerciseId: 'e2', isValidSet: true, isCompleted: true }),
      makeSet({ id: 's5', workoutExerciseId: 'e3', isValidSet: true, isCompleted: true }),
    ];

    const grouped = groupVolumeByExercise(exercises, sets);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].normalizedName).toBe('supino reto');
    expect(grouped[0].validSets).toBe(3);
    expect(grouped[1].normalizedName).toBe('remada curvada');
    expect(grouped[1].validSets).toBe(1);
  });
});

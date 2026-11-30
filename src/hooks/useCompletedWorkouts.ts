import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { listCompletedWorkoutsWithSummary } from '../services/workoutService';
import type { CompletedWorkoutSummary } from '../types/entities';

interface UseCompletedWorkoutsResult {
  workouts: CompletedWorkoutSummary[];
  isLoading: boolean;
  error: string | null;
}

export function useCompletedWorkouts(): UseCompletedWorkoutsResult {
  const [error, setError] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    try {
      const items = await listCompletedWorkoutsWithSummary();
      setError(null);
      return items;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar o histórico de treinos.'
      );
      return [] as CompletedWorkoutSummary[];
    }
  }, []);

  return {
    workouts: data ?? [],
    isLoading: data === undefined,
    error,
  };
}

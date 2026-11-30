import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  listDetailedHistoryWorkouts,
  type HistoryWorkoutListItem,
} from '../services/historyService';

interface UseHistoryWorkoutsResult {
  items: HistoryWorkoutListItem[];
  isLoading: boolean;
  error: string | null;
}

export function useHistoryWorkouts(): UseHistoryWorkoutsResult {
  const [error, setError] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    try {
      const list = await listDetailedHistoryWorkouts();
      setError(null);
      return list;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar o histórico de treinos.'
      );
      return [] as HistoryWorkoutListItem[];
    }
  }, []);

  return {
    items: data ?? [],
    isLoading: data === undefined,
    error,
  };
}

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { listRoutines } from '../services/routineService';
import type { Routine } from '../types/entities';

interface UseRoutinesResult {
  routines: Routine[];
  isLoading: boolean;
  error: string | null;
}

export function useRoutines(): UseRoutinesResult {
  const [error, setError] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    try {
      const items = await listRoutines();
      setError(null);
      return items;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar as rotinas.'
      );
      return [] as Routine[];
    }
  }, []);

  return {
    routines: data ?? [],
    isLoading: data === undefined,
    error,
  };
}

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { listExerciseRecords } from '../services/historyService';
import type { ExerciseRecordSummary } from '../utils/records';

export function useExerciseRecords(): {
  records: ExerciseRecordSummary[];
  isLoading: boolean;
  error: string | null;
} {
  const [error, setError] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    try {
      const items = await listExerciseRecords();
      setError(null);
      return items;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível calcular os recordes.'
      );
      return [] as ExerciseRecordSummary[];
    }
  }, []);

  return {
    records: data ?? [],
    isLoading: data === undefined,
    error,
  };
}

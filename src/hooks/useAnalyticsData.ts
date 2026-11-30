import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getAnalyticsDataset } from '../services/analyticsService';
import type { AnalyticsRawDataset } from '../utils/analytics';

const EMPTY_DATASET: AnalyticsRawDataset = {
  workouts: [],
  exercises: [],
  setLogs: [],
};

export function useAnalyticsData(): {
  dataset: AnalyticsRawDataset;
  isLoading: boolean;
  error: string | null;
} {
  const [error, setError] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    try {
      const result = await getAnalyticsDataset();
      setError(null);
      return result;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados para análises.'
      );
      return EMPTY_DATASET;
    }
  }, []);

  return {
    dataset: data ?? EMPTY_DATASET,
    isLoading: data === undefined,
    error,
  };
}

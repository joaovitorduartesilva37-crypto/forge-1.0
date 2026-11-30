import { useLiveQuery } from 'dexie-react-hooks';
import {
  getExerciseHistoryDetail,
  type ExerciseHistoryDetail,
} from '../services/historyService';

export function useExerciseHistory(normalizedName: string | null): {
  data: ExerciseHistoryDetail | null;
  isLoading: boolean;
} {
  const result = useLiveQuery(
    () =>
      normalizedName
        ? getExerciseHistoryDetail(normalizedName)
        : Promise.resolve(null),
    [normalizedName]
  );

  return {
    data: result ?? null,
    isLoading: result === undefined,
  };
}

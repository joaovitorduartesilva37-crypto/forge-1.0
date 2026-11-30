import { useLiveQuery } from 'dexie-react-hooks';
import {
  getWorkoutDetail,
  type WorkoutDetailData,
} from '../services/historyService';

export function useWorkoutDetail(workoutId: string | null): {
  data: WorkoutDetailData | null;
  isLoading: boolean;
} {
  const result = useLiveQuery(
    () => (workoutId ? getWorkoutDetail(workoutId) : Promise.resolve(null)),
    [workoutId]
  );

  return {
    data: result ?? null,
    isLoading: result === undefined,
  };
}

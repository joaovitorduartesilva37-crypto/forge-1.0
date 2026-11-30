import { useLiveQuery } from 'dexie-react-hooks';
import {
  getActiveWorkoutWithExercises,
  type ActiveWorkoutData,
} from '../services/workoutService';

interface UseActiveWorkoutResult {
  data: ActiveWorkoutData | null;
  isLoading: boolean;
}

export function useActiveWorkout(): UseActiveWorkoutResult {
  const result = useLiveQuery(() => getActiveWorkoutWithExercises(), []);

  return {
    data: result ?? null,
    isLoading: result === undefined,
  };
}

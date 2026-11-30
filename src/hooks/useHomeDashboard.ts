import { useLiveQuery } from 'dexie-react-hooks';
import {
  getHomeDashboardData,
  type HomeDashboardData,
} from '../services/workoutService';

interface UseHomeDashboardResult {
  data: HomeDashboardData | null;
  isLoading: boolean;
}

export function useHomeDashboard(): UseHomeDashboardResult {
  const data = useLiveQuery(() => getHomeDashboardData(), []);

  return {
    data: data ?? null,
    isLoading: data === undefined,
  };
}

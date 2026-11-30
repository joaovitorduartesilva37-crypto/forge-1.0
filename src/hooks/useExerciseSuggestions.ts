import { useLiveQuery } from 'dexie-react-hooks';
import { searchExerciseCatalog } from '../services/exerciseCatalogService';
import type { ExerciseCatalogItem } from '../types/entities';

export function useExerciseSuggestions(
  query: string,
  limit: number = 6
): ExerciseCatalogItem[] {
  const items = useLiveQuery(
    () => searchExerciseCatalog(query, limit),
    [query, limit]
  );
  return items ?? [];
}

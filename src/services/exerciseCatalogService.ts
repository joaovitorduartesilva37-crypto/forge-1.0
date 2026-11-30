import type { Table } from 'dexie';
import { db } from '../database/db';
import type { ExerciseCatalogItem } from '../types/entities';
import {
  cleanExerciseName,
  normalizeExerciseName,
} from '../utils/exerciseName';
import { generateId } from '../utils/id';

/**
 * Registra ou atualiza nomes digitados pelo usuário no catálogo pessoal.
 * Projetado para ser chamado dentro de uma transação já aberta.
 */
export async function upsertCatalogNamesInTx(
  catalogTable: Table<ExerciseCatalogItem, string>,
  rawNames: readonly string[],
  timestamp: string = new Date().toISOString()
): Promise<void> {
  const uniqueByNormalized = new Map<string, string>();

  for (const raw of rawNames) {
    const display = cleanExerciseName(raw);
    const normalized = normalizeExerciseName(display);
    if (!normalized) continue;
    if (!uniqueByNormalized.has(normalized)) {
      uniqueByNormalized.set(normalized, display);
    }
  }

  for (const [normalizedName, displayName] of uniqueByNormalized.entries()) {
    const existing = await catalogTable
      .where('normalizedName')
      .equals(normalizedName)
      .first();

    if (existing) {
      await catalogTable.put({
        ...existing,
        name: displayName,
        lastUsedAt: timestamp,
        useCount: existing.useCount + 1,
      });
    } else {
      await catalogTable.add({
        id: generateId(),
        name: displayName,
        normalizedName,
        createdAt: timestamp,
        lastUsedAt: timestamp,
        useCount: 1,
      });
    }
  }
}

export async function recordExerciseNames(
  rawNames: readonly string[]
): Promise<void> {
  await db.transaction('rw', db.exerciseCatalog, async () => {
    await upsertCatalogNamesInTx(db.exerciseCatalog, rawNames);
  });
}

export async function searchExerciseCatalog(
  query: string,
  limit: number = 6
): Promise<ExerciseCatalogItem[]> {
  const normalizedQuery = normalizeExerciseName(query);
  const allItems = await db.exerciseCatalog.toArray();

  const filtered = normalizedQuery
    ? allItems.filter((item) => item.normalizedName.includes(normalizedQuery))
    : allItems;

  return filtered
    .sort((a, b) => {
      if (normalizedQuery) {
        const aStarts = a.normalizedName.startsWith(normalizedQuery) ? 1 : 0;
        const bStarts = b.normalizedName.startsWith(normalizedQuery) ? 1 : 0;
        if (aStarts !== bStarts) return bStarts - aStarts;
      }
      if (b.useCount !== a.useCount) return b.useCount - a.useCount;
      return b.lastUsedAt.localeCompare(a.lastUsedAt);
    })
    .slice(0, limit);
}

export async function listExerciseCatalog(): Promise<ExerciseCatalogItem[]> {
  return db.exerciseCatalog.orderBy('lastUsedAt').reverse().toArray();
}

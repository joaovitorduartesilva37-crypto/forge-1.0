import { db } from '../database/db';
import type { Routine } from '../types/entities';
import {
  cleanExerciseName,
  normalizeExerciseName,
} from '../utils/exerciseName';
import { generateId } from '../utils/id';
import { upsertCatalogNamesInTx } from './exerciseCatalogService';

export interface RoutineInput {
  name: string;
  notes?: string;
  exerciseNames: string[];
}

export const ROUTINE_NAME_MAX_LENGTH = 60;

function sanitizeAndValidateRoutineInput(input: RoutineInput): {
  name: string;
  notes: string | undefined;
  exerciseNames: string[];
} {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Informe um nome para a rotina.');
  }
  if (name.length > ROUTINE_NAME_MAX_LENGTH) {
    throw new Error(
      `O nome da rotina deve ter no máximo ${ROUTINE_NAME_MAX_LENGTH} caracteres.`
    );
  }

  const cleanedExercises: string[] = [];
  const seenNormalized = new Set<string>();

  for (const rawName of input.exerciseNames) {
    const cleaned = cleanExerciseName(rawName);
    const normalized = normalizeExerciseName(cleaned);
    if (!normalized) {
      throw new Error('Todos os exercícios precisam ter um nome válido.');
    }
    if (seenNormalized.has(normalized)) {
      throw new Error(
        `O exercício "${cleaned}" está duplicado nesta rotina.`
      );
    }
    seenNormalized.add(normalized);
    cleanedExercises.push(cleaned);
  }

  if (cleanedExercises.length === 0) {
    throw new Error('Adicione pelo menos 1 exercício para salvar a rotina.');
  }

  const trimmedNotes = input.notes?.trim();

  return {
    name,
    notes: trimmedNotes ? trimmedNotes : undefined,
    exerciseNames: cleanedExercises,
  };
}

export async function listRoutines(): Promise<Routine[]> {
  return db.routines.orderBy('updatedAt').reverse().toArray();
}

export async function getRoutineById(id: string): Promise<Routine | undefined> {
  return db.routines.get(id);
}

export async function createRoutine(input: RoutineInput): Promise<Routine> {
  const validated = sanitizeAndValidateRoutineInput(input);
  const now = new Date().toISOString();

  const routine: Routine = {
    id: generateId(),
    name: validated.name,
    notes: validated.notes,
    exerciseNames: validated.exerciseNames,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.routines, db.exerciseCatalog], async () => {
    await db.routines.add(routine);
    await upsertCatalogNamesInTx(
      db.exerciseCatalog,
      validated.exerciseNames,
      now
    );
  });

  return routine;
}

export async function updateRoutine(
  id: string,
  input: RoutineInput
): Promise<Routine> {
  const validated = sanitizeAndValidateRoutineInput(input);
  const now = new Date().toISOString();

  return db.transaction('rw', [db.routines, db.exerciseCatalog], async () => {
    const existing = await db.routines.get(id);
    if (!existing) {
      throw new Error('Rotina não encontrada.');
    }

    const updated: Routine = {
      ...existing,
      name: validated.name,
      notes: validated.notes,
      exerciseNames: validated.exerciseNames,
      updatedAt: now,
    };

    await db.routines.put(updated);
    await upsertCatalogNamesInTx(
      db.exerciseCatalog,
      validated.exerciseNames,
      now
    );

    return updated;
  });
}

function buildDuplicateName(originalName: string): string {
  const suffix = ' (cópia)';
  const maxBaseLength = ROUTINE_NAME_MAX_LENGTH - suffix.length;
  const base =
    originalName.length > maxBaseLength
      ? originalName.slice(0, maxBaseLength).trimEnd()
      : originalName;
  return `${base}${suffix}`;
}

export async function duplicateRoutine(id: string): Promise<Routine> {
  const now = new Date().toISOString();

  return db.transaction('rw', db.routines, async () => {
    const source = await db.routines.get(id);
    if (!source) {
      throw new Error('Rotina de origem não encontrada.');
    }

    const copy: Routine = {
      id: generateId(),
      name: buildDuplicateName(source.name),
      notes: source.notes,
      exerciseNames: [...source.exerciseNames],
      createdAt: now,
      updatedAt: now,
    };

    await db.routines.add(copy);
    return copy;
  });
}

/**
 * Exclui apenas a rotina. Treinos já criados a partir dela permanecem intactos.
 */
export async function deleteRoutine(id: string): Promise<void> {
  await db.routines.delete(id);
}

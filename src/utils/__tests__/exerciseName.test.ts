import { describe, expect, it } from 'vitest';
import { cleanExerciseName, normalizeExerciseName } from '../exerciseName';

describe('exerciseName utils', () => {
  it('cleans extra whitespace while preserving original casing and accents', () => {
    expect(cleanExerciseName('   Supino   Inclinado   Halteres  ')).toBe(
      'Supino Inclinado Halteres'
    );
    expect(cleanExerciseName('Puxada   Pronada   (Ação)')).toBe(
      'Puxada Pronada (Ação)'
    );
  });

  it('normalizes casing, spacing and diacritics for deduplication', () => {
    expect(normalizeExerciseName('  Rosca   Direta  ')).toBe('rosca direta');
    expect(normalizeExerciseName('Extensão de Tríceps')).toBe(
      'extensao de triceps'
    );
    expect(normalizeExerciseName('EXTENSAO DE TRICEPS')).toBe(
      'extensao de triceps'
    );
  });
});

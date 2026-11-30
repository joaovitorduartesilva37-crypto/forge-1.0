import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT_VERSION,
  parseAndValidateBackup,
} from '../backupValidation';

describe('backupValidation', () => {
  it('accepts a valid FORGE backup payload and builds preview counts', () => {
    const raw = JSON.stringify({
      app: 'FORGE',
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: 3,
      exportedAt: '2026-11-30T12:00:00.000Z',
      data: {
        settings: {
          id: 'user_settings',
          displayName: 'João',
          weightUnit: 'kg',
          defaultRestSeconds: 120,
          preferences: {
            reducedMotion: false,
            keepScreenAwake: true,
            hapticFeedback: true,
          },
          updatedAt: '2026-11-30T12:00:00.000Z',
        },
        routines: [
          {
            id: 'r1',
            name: 'Treino A',
            exerciseNames: ['Supino Reto', 'Remada Curvada'],
            createdAt: '2026-11-01T10:00:00.000Z',
            updatedAt: '2026-11-01T10:00:00.000Z',
          },
        ],
        workouts: [],
        workoutExercises: [],
        setLogs: [],
        exerciseCatalog: [],
      },
    });

    const { payload, preview } = parseAndValidateBackup(raw);
    expect(payload.app).toBe('FORGE');
    expect(preview.routinesCount).toBe(1);
    expect(preview.hasSettings).toBe(true);
  });

  it('rejects non-JSON and foreign JSON files with pt-BR messages', () => {
    expect(() => parseAndValidateBackup('{invalido')).toThrow(/JSON válido/i);
    expect(() => parseAndValidateBackup(JSON.stringify({ app: 'OUTRO' }))).toThrow(
      /backup válido do FORGE/i
    );
  });
});

import type {
  ExerciseCatalogItem,
  Routine,
  SetLog,
  Settings,
  WeightUnit,
  Workout,
  WorkoutExercise,
} from '../types/entities';
import { cleanExerciseName, normalizeExerciseName } from './exerciseName';

export const BACKUP_FORMAT_VERSION = 1;

export interface ForgeBackupData {
  settings: Settings | null;
  routines: Routine[];
  workouts: Workout[];
  workoutExercises: WorkoutExercise[];
  setLogs: SetLog[];
  exerciseCatalog: ExerciseCatalogItem[];
}

export interface ForgeBackupPayload {
  app: 'FORGE';
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  data: ForgeBackupData;
}

export interface BackupPreview {
  exportedAt: string;
  schemaVersion: number;
  hasSettings: boolean;
  routinesCount: number;
  workoutsCount: number;
  workoutExercisesCount: number;
  setLogsCount: number;
  catalogCount: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return fallback;
}

function asWeightUnit(value: unknown, fallback: WeightUnit = 'kg'): WeightUnit {
  return value === 'lb' ? 'lb' : value === 'kg' ? 'kg' : fallback;
}

function parseSettings(raw: unknown): Settings | null {
  if (raw === null || raw === undefined) return null;
  if (!isRecord(raw)) {
    throw new Error('Bloco de configurações inválido no arquivo de backup.');
  }

  const prefs = isRecord(raw.preferences) ? raw.preferences : {};
  const restRaw =
    typeof raw.defaultRestSeconds === 'number' &&
    Number.isFinite(raw.defaultRestSeconds)
      ? Math.max(15, Math.min(600, Math.round(raw.defaultRestSeconds)))
      : 90;

  return {
    id: 'user_settings',
    displayName: asString(raw.displayName).slice(0, 40),
    weightUnit: asWeightUnit(raw.weightUnit, 'kg'),
    defaultRestSeconds: restRaw,
    preferences: {
      reducedMotion: Boolean(prefs.reducedMotion),
      keepScreenAwake:
        typeof prefs.keepScreenAwake === 'boolean'
          ? prefs.keepScreenAwake
          : true,
      hapticFeedback:
        typeof prefs.hapticFeedback === 'boolean' ? prefs.hapticFeedback : true,
    },
    updatedAt: asString(raw.updatedAt, new Date().toISOString()),
  };
}

function parseRoutines(raw: unknown): Routine[] {
  if (!Array.isArray(raw)) {
    throw new Error('Lista de rotinas ausente ou inválida no backup.');
  }

  return raw.map((item, idx) => {
    if (!isRecord(item) || !asString(item.id) || !asString(item.name).trim()) {
      throw new Error(`Rotina inválida na posição ${idx + 1}.`);
    }

    const exerciseNames = Array.isArray(item.exerciseNames)
      ? item.exerciseNames
          .filter((n): n is string => typeof n === 'string')
          .map(cleanExerciseName)
          .filter(Boolean)
      : [];

    const now = new Date().toISOString();
    return {
      id: asString(item.id),
      name: asString(item.name).trim(),
      notes: asOptionalString(item.notes),
      exerciseNames,
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, now),
    };
  });
}

function parseWorkouts(raw: unknown): Workout[] {
  if (!Array.isArray(raw)) {
    throw new Error('Lista de treinos ausente ou inválida no backup.');
  }

  return raw.map((item, idx) => {
    if (!isRecord(item) || !asString(item.id) || !asString(item.startedAt)) {
      throw new Error(`Treino inválido na posição ${idx + 1}.`);
    }

    const status =
      item.status === 'in_progress' || item.status === 'completed'
        ? item.status
        : 'completed';

    return {
      id: asString(item.id),
      routineId: asNullableString(item.routineId),
      title: asString(item.title, 'Treino').trim() || 'Treino',
      startedAt: asString(item.startedAt),
      finishedAt: asNullableString(item.finishedAt),
      notes: asOptionalString(item.notes),
      status,
      totalValidSets: asNonNegativeInt(item.totalValidSets, 0),
    };
  });
}

function parseWorkoutExercises(raw: unknown): WorkoutExercise[] {
  if (!Array.isArray(raw)) {
    throw new Error('Lista de exercícios de treino inválida no backup.');
  }

  return raw.map((item, idx) => {
    if (
      !isRecord(item) ||
      !asString(item.id) ||
      !asString(item.workoutId) ||
      !asString(item.name).trim()
    ) {
      throw new Error(`Exercício de treino inválido na posição ${idx + 1}.`);
    }

    const cleanedName = cleanExerciseName(asString(item.name));
    const normalized =
      asString(item.normalizedName) || normalizeExerciseName(cleanedName);

    return {
      id: asString(item.id),
      workoutId: asString(item.workoutId),
      name: cleanedName,
      normalizedName: normalized,
      order: asNonNegativeInt(item.order, idx),
      notes: asOptionalString(item.notes),
      validSetsCount: asNonNegativeInt(item.validSetsCount, 0),
    };
  });
}

function parseSetLogs(raw: unknown, fallbackUnit: WeightUnit): SetLog[] {
  if (!Array.isArray(raw)) {
    throw new Error('Lista de séries ausente ou inválida no backup.');
  }

  return raw.map((item, idx) => {
    if (
      !isRecord(item) ||
      !asString(item.id) ||
      !asString(item.workoutId) ||
      !asString(item.workoutExerciseId)
    ) {
      throw new Error(`Registro de série inválido na posição ${idx + 1}.`);
    }

    const completedAt = asNullableString(item.completedAt);
    const isCompleted =
      typeof item.isCompleted === 'boolean'
        ? item.isCompleted
        : Boolean(completedAt);

    return {
      id: asString(item.id),
      workoutId: asString(item.workoutId),
      workoutExerciseId: asString(item.workoutExerciseId),
      order: asNonNegativeInt(item.order, idx),
      weight: asNullableNumber(item.weight),
      weightUnit: asWeightUnit(item.weightUnit, fallbackUnit),
      reps: asNullableNumber(item.reps),
      isValidSet:
        typeof item.isValidSet === 'boolean' ? item.isValidSet : true,
      isCompleted,
      restSeconds: asNullableNumber(item.restSeconds),
      completedAt,
      notes: asOptionalString(item.notes),
    };
  });
}

function parseCatalog(raw: unknown): ExerciseCatalogItem[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error('Catálogo de nomes inválido no backup.');
  }

  const now = new Date().toISOString();
  return raw.map((item, idx) => {
    if (!isRecord(item) || !asString(item.id) || !asString(item.name).trim()) {
      throw new Error(`Item de catálogo inválido na posição ${idx + 1}.`);
    }

    const cleanedName = cleanExerciseName(asString(item.name));
    return {
      id: asString(item.id),
      name: cleanedName,
      normalizedName:
        asString(item.normalizedName) || normalizeExerciseName(cleanedName),
      createdAt: asString(item.createdAt, now),
      lastUsedAt: asString(item.lastUsedAt, now),
      useCount: Math.max(1, asNonNegativeInt(item.useCount, 1)),
    };
  });
}

export function parseAndValidateBackup(rawText: string): {
  payload: ForgeBackupPayload;
  preview: BackupPreview;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      'O arquivo selecionado não é um JSON válido. Verifique se escolheu um backup do FORGE.'
    );
  }

  if (!isRecord(parsed) || parsed.app !== 'FORGE') {
    throw new Error(
      'Este arquivo não foi reconhecido como um backup válido do FORGE.'
    );
  }

  if (
    typeof parsed.formatVersion !== 'number' ||
    parsed.formatVersion > BACKUP_FORMAT_VERSION
  ) {
    throw new Error(
      'Versão de backup não suportada por esta versão do aplicativo.'
    );
  }

  if (!isRecord(parsed.data)) {
    throw new Error('Estrutura de dados ausente no arquivo de backup.');
  }

  const settings = parseSettings(parsed.data.settings);
  const fallbackUnit: WeightUnit = settings?.weightUnit ?? 'kg';

  const routines = parseRoutines(parsed.data.routines);
  const workouts = parseWorkouts(parsed.data.workouts);
  const workoutExercises = parseWorkoutExercises(parsed.data.workoutExercises);
  const setLogs = parseSetLogs(parsed.data.setLogs, fallbackUnit);
  const exerciseCatalog = parseCatalog(parsed.data.exerciseCatalog);

  const exportedAt = asString(parsed.exportedAt, new Date().toISOString());
  const schemaVersion = asNonNegativeInt(parsed.schemaVersion, 3);

  const payload: ForgeBackupPayload = {
    app: 'FORGE',
    formatVersion: parsed.formatVersion,
    schemaVersion,
    exportedAt,
    data: {
      settings,
      routines,
      workouts,
      workoutExercises,
      setLogs,
      exerciseCatalog,
    },
  };

  const preview: BackupPreview = {
    exportedAt,
    schemaVersion,
    hasSettings: settings !== null,
    routinesCount: routines.length,
    workoutsCount: workouts.length,
    workoutExercisesCount: workoutExercises.length,
    setLogsCount: setLogs.length,
    catalogCount: exerciseCatalog.length,
  };

  return { payload, preview };
}

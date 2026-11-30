export type WeightUnit = 'kg' | 'lb';

export interface InterfacePreferences {
  reducedMotion: boolean;
  keepScreenAwake: boolean;
  hapticFeedback: boolean;
}

export interface Settings {
  id: 'user_settings';
  displayName: string;
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  preferences: InterfacePreferences;
  updatedAt: string;
}

/**
 * Rotina totalmente livre: armazena os nomes escritos pelo usuário,
 * sem vínculo com biblioteca pré-cadastrada de exercícios.
 */
export interface Routine {
  id: string;
  name: string;
  notes?: string;
  exerciseNames: string[];
  createdAt: string;
  updatedAt: string;
}

export type WorkoutStatus = 'in_progress' | 'completed';

/**
 * Regra central de volume do FORGE:
 * todo cálculo de volume considera exclusivamente a contagem de séries válidas.
 */
export interface Workout {
  id: string;
  routineId?: string | null;
  title: string;
  startedAt: string;
  finishedAt?: string | null;
  notes?: string;
  status: WorkoutStatus;
  totalValidSets: number;
}

export interface WorkoutExercise {
  id: string;
  workoutId: string;
  name: string;
  normalizedName: string;
  order: number;
  notes?: string;
  validSetsCount: number;
}

/**
 * Registro de série individual dentro de um exercício em execução.
 * - isCompleted indica se a série já foi concluída.
 * - isValidSet indica se a série conta para o volume (Válida vs Aquecimento).
 * - weightUnit preserva a unidade usada no momento do registro.
 */
export interface SetLog {
  id: string;
  workoutId: string;
  workoutExerciseId: string;
  order: number;
  weight: number | null;
  weightUnit: WeightUnit;
  reps: number | null;
  isValidSet: boolean;
  isCompleted: boolean;
  restSeconds?: number | null;
  completedAt: string | null;
  notes?: string;
}

/**
 * Catálogo pessoal alimentado exclusivamente pelos nomes que o próprio
 * usuário digita. Começa vazio e serve apenas para sugestões de autocomplete.
 */
export interface ExerciseCatalogItem {
  id: string;
  name: string;
  normalizedName: string;
  createdAt: string;
  lastUsedAt: string;
  useCount: number;
}

export interface CompletedWorkoutSummary {
  workout: Workout;
  exerciseCount: number;
}

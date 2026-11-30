import Dexie, { type Table } from 'dexie';
import type {
  ExerciseCatalogItem,
  Routine,
  SetLog,
  Settings,
  Workout,
  WorkoutExercise,
} from '../types/entities';
import { applySchemaMigrations, FORGE_DB_NAME } from './migrations';

export class ForgeDatabase extends Dexie {
  settings!: Table<Settings, Settings['id']>;
  routines!: Table<Routine, string>;
  workouts!: Table<Workout, string>;
  workoutExercises!: Table<WorkoutExercise, string>;
  setLogs!: Table<SetLog, string>;
  exerciseCatalog!: Table<ExerciseCatalogItem, string>;

  constructor() {
    super(FORGE_DB_NAME);
    applySchemaMigrations(this);
  }
}

export const db = new ForgeDatabase();

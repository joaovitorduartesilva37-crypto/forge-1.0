import { db } from '../database/db';
import type { AnalyticsRawDataset } from '../utils/analytics';

export async function getAnalyticsDataset(): Promise<AnalyticsRawDataset> {
  return db.transaction(
    'r',
    [db.workouts, db.workoutExercises, db.setLogs],
    async () => {
      const [workouts, exercises, setLogs] = await Promise.all([
        db.workouts.where('status').equals('completed').toArray(),
        db.workoutExercises.toArray(),
        db.setLogs.toArray(),
      ]);

      return { workouts, exercises, setLogs };
    }
  );
}

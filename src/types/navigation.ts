export type PrimaryTab =
  | 'home'
  | 'workout'
  | 'routines'
  | 'history'
  | 'analytics';

export type AppRoute =
  | PrimaryTab
  | 'settings'
  | 'active-workout'
  | 'workout-detail'
  | 'exercise-history';

export interface RouteState {
  route: AppRoute;
  workoutId?: string;
  exerciseNormalizedName?: string;
}

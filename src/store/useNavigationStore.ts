import { create } from 'zustand';
import type { AppRoute, PrimaryTab, RouteState } from '../types/navigation';

const STATIC_HASH_MAP: Record<
  Exclude<AppRoute, 'workout-detail' | 'exercise-history'>,
  string
> = {
  home: '#/inicio',
  workout: '#/treino',
  routines: '#/rotinas',
  history: '#/historico',
  analytics: '#/analises',
  settings: '#/configuracoes',
  'active-workout': '#/treino/em-andamento',
};

const PRIMARY_TABS: readonly PrimaryTab[] = [
  'home',
  'workout',
  'routines',
  'history',
  'analytics',
];

function isPrimaryTab(route: AppRoute): route is PrimaryTab {
  return (PRIMARY_TABS as readonly string[]).includes(route);
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseHash(rawHash: string): RouteState {
  const cleaned = (rawHash || '').trim().replace(/\/+$/, '');
  if (!cleaned || cleaned === '#' || cleaned === '#/inicio') {
    return { route: 'home' };
  }
  if (cleaned === '#/treino') return { route: 'workout' };
  if (cleaned === '#/treino/em-andamento') return { route: 'active-workout' };
  if (cleaned === '#/rotinas') return { route: 'routines' };
  if (cleaned === '#/historico') return { route: 'history' };
  if (cleaned === '#/analises') return { route: 'analytics' };
  if (cleaned === '#/configuracoes') return { route: 'settings' };

  const exerciseMatch = cleaned.match(/^#\/historico\/exercicio\/(.+)$/);
  if (exerciseMatch && exerciseMatch[1]) {
    return {
      route: 'exercise-history',
      exerciseNormalizedName: safeDecode(exerciseMatch[1]),
    };
  }

  const detailMatch = cleaned.match(/^#\/historico\/([^/]+)$/);
  if (detailMatch && detailMatch[1] && detailMatch[1] !== 'exercicio') {
    return {
      route: 'workout-detail',
      workoutId: safeDecode(detailMatch[1]),
    };
  }

  return { route: 'home' };
}

function buildHash(state: RouteState): string {
  if (state.route === 'workout-detail' && state.workoutId) {
    return `#/historico/${encodeURIComponent(state.workoutId)}`;
  }
  if (state.route === 'exercise-history' && state.exerciseNormalizedName) {
    return `#/historico/exercicio/${encodeURIComponent(
      state.exerciseNormalizedName
    )}`;
  }
  if (
    state.route === 'workout-detail' ||
    state.route === 'exercise-history'
  ) {
    return '#/historico';
  }
  return STATIC_HASH_MAP[state.route];
}

function getParentTab(state: RouteState, fallback: PrimaryTab): PrimaryTab {
  if (isPrimaryTab(state.route)) return state.route;
  if (state.route === 'active-workout') return 'workout';
  if (
    state.route === 'workout-detail' ||
    state.route === 'exercise-history'
  ) {
    return 'history';
  }
  return fallback;
}

const initialState: RouteState =
  typeof window !== 'undefined'
    ? parseHash(window.location.hash)
    : { route: 'home' };

interface NavigationStore {
  currentRoute: AppRoute;
  workoutId: string | null;
  exerciseNormalizedName: string | null;
  lastPrimaryTab: PrimaryTab;
  navigate: (
    route: Exclude<AppRoute, 'workout-detail' | 'exercise-history'>
  ) => void;
  openWorkoutDetail: (workoutId: string) => void;
  openExerciseHistory: (normalizedName: string) => void;
  goBackToPrimary: () => void;
  syncFromHash: () => void;
}

export const useNavigationStore = create<NavigationStore>((set, get) => ({
  currentRoute: initialState.route,
  workoutId: initialState.workoutId ?? null,
  exerciseNormalizedName: initialState.exerciseNormalizedName ?? null,
  lastPrimaryTab: getParentTab(initialState, 'home'),

  navigate: (route) => {
    const next: RouteState = { route };
    const targetHash = buildHash(next);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }

    set((state) => ({
      currentRoute: route,
      workoutId: null,
      exerciseNormalizedName: null,
      lastPrimaryTab: getParentTab(next, state.lastPrimaryTab),
    }));

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  },

  openWorkoutDetail: (workoutId) => {
    const next: RouteState = { route: 'workout-detail', workoutId };
    const targetHash = buildHash(next);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }

    set({
      currentRoute: 'workout-detail',
      workoutId,
      exerciseNormalizedName: null,
      lastPrimaryTab: 'history',
    });

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  },

  openExerciseHistory: (normalizedName) => {
    const next: RouteState = {
      route: 'exercise-history',
      exerciseNormalizedName: normalizedName,
    };
    const targetHash = buildHash(next);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }

    set({
      currentRoute: 'exercise-history',
      workoutId: null,
      exerciseNormalizedName: normalizedName,
      lastPrimaryTab: 'history',
    });

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  },

  goBackToPrimary: () => {
    const { currentRoute, lastPrimaryTab, navigate } = get();
    if (
      currentRoute === 'workout-detail' ||
      currentRoute === 'exercise-history'
    ) {
      navigate('history');
      return;
    }
    if (currentRoute === 'active-workout') {
      navigate('workout');
      return;
    }
    navigate(lastPrimaryTab);
  },

  syncFromHash: () => {
    if (typeof window === 'undefined') return;
    const parsed = parseHash(window.location.hash);
    set((state) => ({
      currentRoute: parsed.route,
      workoutId: parsed.workoutId ?? null,
      exerciseNormalizedName: parsed.exerciseNormalizedName ?? null,
      lastPrimaryTab: getParentTab(parsed, state.lastPrimaryTab),
    }));
  },
}));

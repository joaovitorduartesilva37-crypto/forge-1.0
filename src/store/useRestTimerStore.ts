import { create } from 'zustand';

const STORAGE_KEY = 'forge_rest_timer_v1';

interface PersistedTimer {
  durationSeconds: number;
  endsAt: number | null;
  pausedRemainingSeconds: number | null;
  autoStart: boolean;
}

function loadPersisted(): PersistedTimer {
  if (typeof window === 'undefined') {
    return {
      durationSeconds: 90,
      endsAt: null,
      pausedRemainingSeconds: null,
      autoStart: true,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        durationSeconds: 90,
        endsAt: null,
        pausedRemainingSeconds: null,
        autoStart: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedTimer>;
    return {
      durationSeconds:
        typeof parsed.durationSeconds === 'number' && parsed.durationSeconds > 0
          ? parsed.durationSeconds
          : 90,
      endsAt:
        typeof parsed.endsAt === 'number' && parsed.endsAt > Date.now()
          ? parsed.endsAt
          : null,
      pausedRemainingSeconds:
        typeof parsed.pausedRemainingSeconds === 'number'
          ? parsed.pausedRemainingSeconds
          : null,
      autoStart:
        typeof parsed.autoStart === 'boolean' ? parsed.autoStart : true,
    };
  } catch {
    return {
      durationSeconds: 90,
      endsAt: null,
      pausedRemainingSeconds: null,
      autoStart: true,
    };
  }
}

function savePersisted(data: PersistedTimer): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignora quota/storage bloqueado
  }
}

interface RestTimerState {
  durationSeconds: number;
  endsAt: number | null;
  pausedRemainingSeconds: number | null;
  autoStart: boolean;
  isFinished: boolean;
  start: (seconds: number) => void;
  pause: () => void;
  resume: () => void;
  adjust: (deltaSeconds: number) => void;
  stop: () => void;
  markFinished: () => void;
  setAutoStart: (enabled: boolean) => void;
}

const initial = loadPersisted();

export const useRestTimerStore = create<RestTimerState>((set, get) => ({
  durationSeconds: initial.durationSeconds,
  endsAt: initial.endsAt,
  pausedRemainingSeconds: initial.pausedRemainingSeconds,
  autoStart: initial.autoStart,
  isFinished: false,

  start: (seconds) => {
    const clamped = Math.max(5, Math.min(900, Math.round(seconds)));
    const endsAt = Date.now() + clamped * 1000;
    const next: PersistedTimer = {
      durationSeconds: clamped,
      endsAt,
      pausedRemainingSeconds: null,
      autoStart: get().autoStart,
    };
    savePersisted(next);
    set({
      durationSeconds: clamped,
      endsAt,
      pausedRemainingSeconds: null,
      isFinished: false,
    });
  },

  pause: () => {
    const { endsAt, durationSeconds, autoStart } = get();
    if (endsAt === null) return;
    const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    const next: PersistedTimer = {
      durationSeconds,
      endsAt: null,
      pausedRemainingSeconds: remaining,
      autoStart,
    };
    savePersisted(next);
    set({
      endsAt: null,
      pausedRemainingSeconds: remaining,
      isFinished: remaining === 0,
    });
  },

  resume: () => {
    const { pausedRemainingSeconds, durationSeconds, autoStart } = get();
    if (pausedRemainingSeconds === null || pausedRemainingSeconds <= 0) return;
    const endsAt = Date.now() + pausedRemainingSeconds * 1000;
    const next: PersistedTimer = {
      durationSeconds,
      endsAt,
      pausedRemainingSeconds: null,
      autoStart,
    };
    savePersisted(next);
    set({
      endsAt,
      pausedRemainingSeconds: null,
      isFinished: false,
    });
  },

  adjust: (deltaSeconds) => {
    const { endsAt, pausedRemainingSeconds, durationSeconds, autoStart } = get();

    if (endsAt !== null) {
      const currentRemaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      const nextRemaining = Math.max(5, Math.min(900, currentRemaining + deltaSeconds));
      const nextEndsAt = Date.now() + nextRemaining * 1000;
      const nextDuration = Math.max(durationSeconds, nextRemaining);
      savePersisted({
        durationSeconds: nextDuration,
        endsAt: nextEndsAt,
        pausedRemainingSeconds: null,
        autoStart,
      });
      set({
        durationSeconds: nextDuration,
        endsAt: nextEndsAt,
        pausedRemainingSeconds: null,
        isFinished: false,
      });
      return;
    }

    if (pausedRemainingSeconds !== null) {
      const nextRemaining = Math.max(
        5,
        Math.min(900, pausedRemainingSeconds + deltaSeconds)
      );
      const nextDuration = Math.max(durationSeconds, nextRemaining);
      savePersisted({
        durationSeconds: nextDuration,
        endsAt: null,
        pausedRemainingSeconds: nextRemaining,
        autoStart,
      });
      set({
        durationSeconds: nextDuration,
        pausedRemainingSeconds: nextRemaining,
        isFinished: false,
      });
    }
  },

  stop: () => {
    const { durationSeconds, autoStart } = get();
    savePersisted({
      durationSeconds,
      endsAt: null,
      pausedRemainingSeconds: null,
      autoStart,
    });
    set({
      endsAt: null,
      pausedRemainingSeconds: null,
      isFinished: false,
    });
  },

  markFinished: () => {
    const { durationSeconds, autoStart } = get();
    savePersisted({
      durationSeconds,
      endsAt: null,
      pausedRemainingSeconds: null,
      autoStart,
    });
    set({
      endsAt: null,
      pausedRemainingSeconds: null,
      isFinished: true,
    });
  },

  setAutoStart: (enabled) => {
    const { durationSeconds, endsAt, pausedRemainingSeconds } = get();
    savePersisted({
      durationSeconds,
      endsAt,
      pausedRemainingSeconds,
      autoStart: enabled,
    });
    set({ autoStart: enabled });
  },
}));

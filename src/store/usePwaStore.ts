import { create } from 'zustand';

type UpdateSwFn = (reloadPage?: boolean) => Promise<void>;

interface PwaState {
  needRefresh: boolean;
  offlineReady: boolean;
  dismissed: boolean;
  isUpdating: boolean;
  updateSwFn: UpdateSwFn | null;
  setUpdateAvailable: (fn: UpdateSwFn) => void;
  setOfflineReady: (ready: boolean) => void;
  dismissPrompt: () => void;
  applyUpdate: () => Promise<void>;
}

export const usePwaStore = create<PwaState>((set, get) => ({
  needRefresh: false,
  offlineReady: false,
  dismissed: false,
  isUpdating: false,
  updateSwFn: null,

  setUpdateAvailable: (fn) =>
    set({ needRefresh: true, dismissed: false, updateSwFn: fn }),

  setOfflineReady: (ready) => set({ offlineReady: ready }),

  dismissPrompt: () => set({ dismissed: true }),

  applyUpdate: async () => {
    const { updateSwFn, isUpdating } = get();
    if (!updateSwFn || isUpdating) return;
    set({ isUpdating: true });
    try {
      await updateSwFn(true);
    } catch {
      set({ isUpdating: false });
    }
  },
}));

import { create } from 'zustand';
import type { Settings } from '../types/entities';
import {
  DEFAULT_SETTINGS,
  getOrCreateSettings,
  saveSettings,
} from '../services/settingsService';

interface SettingsState {
  settings: Settings;
  isLoaded: boolean;
  isSaving: boolean;
  error: string | null;
  loadSettings: () => Promise<void>;
  updateSettings: (
    partial: Partial<Omit<Settings, 'id' | 'updatedAt'>>
  ) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  isLoaded: false,
  isSaving: false,
  error: null,

  loadSettings: async () => {
    try {
      const data = await getOrCreateSettings();
      set({ settings: data, isLoaded: true, error: null });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar as configurações locais.';
      set({ isLoaded: true, error: message });
    }
  },

  updateSettings: async (partial) => {
    set({ isSaving: true, error: null });
    try {
      const updated = await saveSettings(partial);
      set({ settings: updated, isSaving: false });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar no armazenamento local.';
      set({ isSaving: false, error: message });
    }
  },
}));

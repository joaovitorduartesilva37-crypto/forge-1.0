import { db } from '../database/db';
import type { Settings } from '../types/entities';

export const DEFAULT_SETTINGS: Settings = {
  id: 'user_settings',
  displayName: '',
  weightUnit: 'kg',
  defaultRestSeconds: 90,
  preferences: {
    reducedMotion: false,
    keepScreenAwake: true,
    hapticFeedback: true,
  },
  updatedAt: new Date(0).toISOString(),
};

export async function getOrCreateSettings(): Promise<Settings> {
  const existing = await db.settings.get('user_settings');
  if (existing) {
    return existing;
  }

  const initial: Settings = {
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  };

  await db.settings.put(initial);
  return initial;
}

export async function saveSettings(
  partial: Partial<Omit<Settings, 'id' | 'updatedAt'>>
): Promise<Settings> {
  const current = await getOrCreateSettings();
  const next: Settings = {
    ...current,
    ...partial,
    preferences: {
      ...current.preferences,
      ...(partial.preferences ?? {}),
    },
    id: 'user_settings',
    updatedAt: new Date().toISOString(),
  };

  await db.settings.put(next);
  return next;
}

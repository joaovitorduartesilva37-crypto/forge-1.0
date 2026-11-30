import { useCallback, useEffect, useState } from 'react';
import { openDatabase } from '../services/storageService';
import { useNavigationStore } from '../store/useNavigationStore';
import { useSettingsStore } from '../store/useSettingsStore';

interface AppInitState {
  ready: boolean;
  dbReady: boolean;
  error: string | null;
  retry: () => void;
}

export function useAppInit(): AppInitState {
  const loadSettings = useSettingsStore((s) => s.loadSettings);
  const reducedMotion = useSettingsStore(
    (s) => s.settings.preferences.reducedMotion
  );
  const syncFromHash = useNavigationStore((s) => s.syncFromHash);

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    ready: boolean;
    dbReady: boolean;
    error: string | null;
  }>({
    ready: false,
    dbReady: false,
    error: null,
  });

  const retry = useCallback(() => {
    setState({ ready: false, dbReady: false, error: null });
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const start = performance.now();
      try {
        await openDatabase();
        await loadSettings();

        const elapsed = performance.now() - start;
        const minSplashMs = 260;
        if (elapsed < minSplashMs) {
          await new Promise((resolve) =>
            setTimeout(resolve, minSplashMs - elapsed)
          );
        }

        if (active) {
          setState({ ready: true, dbReady: true, error: null });
        }
      } catch (err) {
        if (active) {
          setState({
            ready: true,
            dbReady: false,
            error:
              err instanceof Error
                ? err.message
                : 'Falha ao inicializar o banco local IndexedDB.',
          });
        }
      }
    }

    void bootstrap();

    const onHashChange = () => syncFromHash();
    window.addEventListener('hashchange', onHashChange);

    return () => {
      active = false;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [attempt, loadSettings, syncFromHash]);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = reducedMotion
      ? 'true'
      : 'false';
  }, [reducedMotion]);

  return { ...state, retry };
}

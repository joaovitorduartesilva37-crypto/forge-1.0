import { useCallback, useEffect, useState } from 'react';
import { FORGE_DB_NAME, FORGE_DB_VERSION } from '../database/migrations';
import { getStorageStats, type StorageStats } from '../services/storageService';

export interface StorageInfo extends StorageStats {
  isLoading: boolean;
  refresh: () => void;
}

export function useStorageInfo(): StorageInfo {
  const [tick, setTick] = useState(0);
  const [info, setInfo] = useState<Omit<StorageInfo, 'refresh'>>({
    dbName: FORGE_DB_NAME,
    schemaVersion: FORGE_DB_VERSION,
    isConnected: false,
    routinesCount: 0,
    workoutsCount: 0,
    setLogsCount: 0,
    catalogCount: 0,
    usageBytes: null,
    quotaBytes: null,
    isLoading: true,
  });

  const refresh = useCallback(() => {
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function inspect() {
      try {
        const stats = await getStorageStats();
        if (active) {
          setInfo({ ...stats, isLoading: false });
        }
      } catch {
        if (active) {
          setInfo((prev) => ({
            ...prev,
            isConnected: false,
            isLoading: false,
          }));
        }
      }
    }

    void inspect();

    return () => {
      active = false;
    };
  }, [tick]);

  return { ...info, refresh };
}

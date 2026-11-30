import { useEffect, useState } from 'react';

function computeElapsedSeconds(startedAt: string | null): number {
  if (!startedAt) return 0;
  const startMs = new Date(startedAt).getTime();
  if (Number.isNaN(startMs)) return 0;
  return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
}

export function useWorkoutElapsed(startedAt: string | null): number {
  const [elapsed, setElapsed] = useState(() =>
    computeElapsedSeconds(startedAt)
  );

  useEffect(() => {
    setElapsed(computeElapsedSeconds(startedAt));
    if (!startedAt) return;

    const id = window.setInterval(() => {
      setElapsed(computeElapsedSeconds(startedAt));
    }, 1000);

    return () => window.clearInterval(id);
  }, [startedAt]);

  return elapsed;
}

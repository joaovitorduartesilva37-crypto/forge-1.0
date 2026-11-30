import { useEffect, useState } from 'react';
import {
  Bell,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { useRestTimerStore } from '../../store/useRestTimerStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { formatClockDuration, formatRestDuration } from '../../utils/date';
import { playRestDoneTone, triggerHaptic } from '../../utils/feedback';

const QUICK_PRESETS = [60, 90, 120, 180] as const;

export function RestTimerBar() {
  const durationSeconds = useRestTimerStore((s) => s.durationSeconds);
  const endsAt = useRestTimerStore((s) => s.endsAt);
  const pausedRemainingSeconds = useRestTimerStore(
    (s) => s.pausedRemainingSeconds
  );
  const isFinished = useRestTimerStore((s) => s.isFinished);
  const start = useRestTimerStore((s) => s.start);
  const pause = useRestTimerStore((s) => s.pause);
  const resume = useRestTimerStore((s) => s.resume);
  const adjust = useRestTimerStore((s) => s.adjust);
  const stop = useRestTimerStore((s) => s.stop);
  const markFinished = useRestTimerStore((s) => s.markFinished);

  const hapticEnabled = useSettingsStore(
    (s) => s.settings.preferences.hapticFeedback
  );

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;

    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= endsAt) {
        markFinished();
        playRestDoneTone();
        triggerHaptic([120, 80, 160], hapticEnabled);
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [endsAt, hapticEnabled, markFinished]);

  const isRunning = endsAt !== null;
  const isPaused = endsAt === null && pausedRemainingSeconds !== null;

  if (!isRunning && !isPaused && !isFinished) {
    return null;
  }

  const remainingSeconds = isRunning
    ? Math.max(0, Math.ceil((endsAt - nowMs) / 1000))
    : isPaused
      ? pausedRemainingSeconds
      : 0;

  const progressPct =
    durationSeconds > 0
      ? Math.max(
          0,
          Math.min(100, ((durationSeconds - remainingSeconds) / durationSeconds) * 100)
        )
      : 100;

  return (
    <section
      className={`rest-timer-bar ${isFinished ? 'is-finished' : ''}`}
      aria-label="Cronômetro de descanso"
      aria-live="polite"
    >
      <div className="rest-timer-progress-track" aria-hidden="true">
        <div
          className="rest-timer-progress-fill"
          style={{ width: `${isFinished ? 100 : progressPct}%` }}
        />
      </div>

      <div className="rest-timer-top">
        <div className="rest-timer-readout">
          <span className="rest-timer-icon" aria-hidden="true">
            {isFinished ? <Bell size={18} /> : <Timer size={18} />}
          </span>
          <div>
            <div className="rest-timer-label">
              {isFinished
                ? 'Descanso concluído'
                : isPaused
                  ? 'Descanso pausado'
                  : 'Descansando'}
            </div>
            <div className="rest-timer-clock">
              {formatClockDuration(remainingSeconds)}
            </div>
          </div>
        </div>

        <div className="rest-timer-controls">
          {!isFinished ? (
            <>
              <button
                type="button"
                className="icon-btn icon-btn--touch"
                onClick={() => adjust(-15)}
                aria-label="Reduzir 15 segundos"
                title="-15s"
              >
                <Minus size={16} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--touch"
                onClick={() => adjust(15)}
                aria-label="Adicionar 15 segundos"
                title="+15s"
              >
                <Plus size={16} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--touch is-active"
                onClick={() => (isRunning ? pause() : resume())}
                aria-label={isRunning ? 'Pausar descanso' : 'Retomar descanso'}
                title={isRunning ? 'Pausar' : 'Retomar'}
              >
                {isRunning ? <Pause size={17} /> : <Play size={17} />}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="icon-btn icon-btn--touch is-active"
              onClick={() => start(durationSeconds)}
              aria-label="Reiniciar descanso"
              title="Reiniciar"
            >
              <RotateCcw size={17} />
            </button>
          )}

          <button
            type="button"
            className="icon-btn icon-btn--touch"
            onClick={stop}
            aria-label="Fechar cronômetro"
            title="Fechar"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      <div className="rest-timer-presets">
        {QUICK_PRESETS.map((secs) => (
          <button
            key={secs}
            type="button"
            className={`rest-preset-pill ${
              durationSeconds === secs && !isFinished ? 'is-selected' : ''
            }`}
            onClick={() => start(secs)}
          >
            {formatRestDuration(secs)}
          </button>
        ))}
      </div>
    </section>
  );
}

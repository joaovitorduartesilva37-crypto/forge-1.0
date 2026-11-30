import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ExerciseAutocomplete } from '../components/ui/ExerciseAutocomplete';
import { TextArea } from '../components/ui/TextArea';
import { TextField } from '../components/ui/TextField';
import { ExerciseSetCard } from '../components/workout/ExerciseSetCard';
import { RestTimerBar } from '../components/workout/RestTimerBar';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { useWakeLock } from '../hooks/useWakeLock';
import { useWorkoutElapsed } from '../hooks/useWorkoutElapsed';
import {
  addExerciseToWorkout,
  discardWorkout,
  finishWorkout,
  removeWorkoutExercise,
  reorderWorkoutExercise,
  updateWorkoutDetails,
} from '../services/workoutService';
import { useNavigationStore } from '../store/useNavigationStore';
import { useRestTimerStore } from '../store/useRestTimerStore';
import { useSettingsStore } from '../store/useSettingsStore';
import type { WorkoutExercise } from '../types/entities';
import { formatClockDuration, formatRestDuration } from '../utils/date';
import { triggerHaptic } from '../utils/feedback';
import {
  countCompletedSets,
  countValidSets,
  formatExercisesCountLabel,
  formatValidSetsLabel,
} from '../utils/volume';

type SaveStatus = 'idle' | 'saving' | 'saved';

export function ActiveWorkoutPage() {
  const navigate = useNavigationStore((s) => s.navigate);
  const { data, isLoading } = useActiveWorkout();

  const weightUnit = useSettingsStore((s) => s.settings.weightUnit);
  const defaultRestSeconds = useSettingsStore(
    (s) => s.settings.defaultRestSeconds
  );
  const keepScreenAwake = useSettingsStore(
    (s) => s.settings.preferences.keepScreenAwake
  );
  const hapticEnabled = useSettingsStore(
    (s) => s.settings.preferences.hapticFeedback
  );

  const restAutoStart = useRestTimerStore((s) => s.autoStart);
  const setRestAutoStart = useRestTimerStore((s) => s.setAutoStart);
  const startRestTimer = useRestTimerStore((s) => s.start);
  const stopRestTimer = useRestTimerStore((s) => s.stop);
  const timerActive = useRestTimerStore(
    (s) => s.endsAt !== null || s.pausedRemainingSeconds !== null || s.isFinished
  );

  useWakeLock(Boolean(data) && keepScreenAwake);
  const elapsedSeconds = useWorkoutElapsed(data?.workout.startedAt ?? null);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [newExerciseName, setNewExerciseName] = useState('');
  const [exerciseError, setExerciseError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [removingExercise, setRemovingExercise] =
    useState<WorkoutExercise | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [finishDialogOpen, setFinishDialogOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  const initializedWorkoutIdRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const savedIndicatorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isLoading && !data) {
      navigate('workout');
    }
  }, [isLoading, data, navigate]);

  useEffect(() => {
    if (!data) return;
    if (initializedWorkoutIdRef.current !== data.workout.id) {
      initializedWorkoutIdRef.current = data.workout.id;
      setTitle(data.workout.title);
      setNotes(data.workout.notes ?? '');
    }
  }, [data]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      if (savedIndicatorTimerRef.current !== null) {
        window.clearTimeout(savedIndicatorTimerRef.current);
      }
    };
  }, []);

  const markSaving = useCallback(() => {
    setSaveStatus('saving');
  }, []);

  const markSaved = useCallback(() => {
    setSaveStatus('saved');
    if (savedIndicatorTimerRef.current !== null) {
      window.clearTimeout(savedIndicatorTimerRef.current);
    }
    savedIndicatorTimerRef.current = window.setTimeout(() => {
      setSaveStatus('idle');
    }, 2000);
  }, []);

  const handleSetCompleted = useCallback(() => {
    if (restAutoStart) {
      startRestTimer(defaultRestSeconds);
    }
  }, [restAutoStart, startRestTimer, defaultRestSeconds]);

  function scheduleDetailsSave(
    workoutId: string,
    nextTitle: string,
    nextNotes: string
  ) {
    markSaving();
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void updateWorkoutDetails(workoutId, {
        title: nextTitle,
        notes: nextNotes,
      })
        .then(() => markSaved())
        .catch(() => {
          setActionError('Não foi possível salvar as alterações do treino.');
          setSaveStatus('idle');
        });
    }, 400);
  }

  async function handleAddExercise(rawName: string) {
    if (!data || isMutating) return;
    if (!rawName.trim()) {
      setExerciseError('Digite o nome do exercício para adicionar.');
      return;
    }

    setExerciseError(null);
    setActionError(null);
    markSaving();
    setIsMutating(true);
    try {
      await addExerciseToWorkout(data.workout.id, rawName);
      setNewExerciseName('');
      triggerHaptic(15, hapticEnabled);
      markSaved();
    } catch (err) {
      setExerciseError(
        err instanceof Error
          ? err.message
          : 'Não foi possível adicionar o exercício.'
      );
      setSaveStatus('idle');
    } finally {
      setIsMutating(false);
    }
  }

  async function handleReorder(exerciseId: string, direction: 'up' | 'down') {
    if (!data || isMutating) return;
    setActionError(null);
    markSaving();
    setIsMutating(true);
    try {
      await reorderWorkoutExercise(data.workout.id, exerciseId, direction);
      markSaved();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível reordenar o exercício.'
      );
      setSaveStatus('idle');
    } finally {
      setIsMutating(false);
    }
  }

  async function handleConfirmRemoveExercise() {
    if (!data || !removingExercise || isMutating) return;
    setActionError(null);
    markSaving();
    setIsMutating(true);
    try {
      await removeWorkoutExercise(data.workout.id, removingExercise.id);
      setRemovingExercise(null);
      markSaved();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível remover o exercício.'
      );
      setSaveStatus('idle');
    } finally {
      setIsMutating(false);
    }
  }

  async function handleConfirmDiscard() {
    if (!data || isMutating) return;
    setActionError(null);
    setIsMutating(true);
    try {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      stopRestTimer();
      await discardWorkout(data.workout.id);
      setDiscardDialogOpen(false);
      navigate('workout');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível descartar o treino.'
      );
      setIsMutating(false);
    }
  }

  async function handleConfirmFinish() {
    if (!data || isMutating || data.exercises.length === 0) return;
    setActionError(null);
    setIsMutating(true);
    try {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      await updateWorkoutDetails(data.workout.id, { title, notes });
      await finishWorkout(data.workout.id);
      stopRestTimer();
      triggerHaptic([35, 60, 45], hapticEnabled);
      setFinishDialogOpen(false);
      navigate('history');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível finalizar o treino.'
      );
      setIsMutating(false);
    }
  }

  if (isLoading || !data) {
    return (
      <div className="loading-state" role="status" aria-live="polite">
        Carregando sessão de treino...
      </div>
    );
  }

  const { workout, exercises, setLogsByExercise, allSetLogs } = data;
  const totalValidSets = countValidSets(allSetLogs);
  const totalCompletedSets = countCompletedSets(allSetLogs);
  const totalSetRows = allSetLogs.length;

  return (
    <div className={timerActive ? 'active-workout-has-timer' : ''}>
      <div className="active-workout-stack">
        <header className="page-header">
          <div className="active-workout-eyebrow-row">
            <Badge variant="accent">Em andamento</Badge>
            <span className="save-indicator" role="status" aria-live="polite">
              {saveStatus === 'saving' ? (
                'Salvando...'
              ) : saveStatus === 'saved' ? (
                <>
                  <Check size={14} />
                  Salvo
                </>
              ) : (
                <>
                  <Clock size={13} />
                  {formatClockDuration(elapsedSeconds)}
                </>
              )}
            </span>
          </div>
          <h1 className="page-title">{title.trim() || workout.title}</h1>
          <p className="page-subtitle">
            {formatExercisesCountLabel(exercises.length)} •{' '}
            {formatValidSetsLabel(totalValidSets)}
          </p>
        </header>

        <div className="exec-stats-bar" aria-label="Resumo em tempo real">
          <div className="exec-stat-pill">
            <span className="exec-stat-label">Tempo</span>
            <span className="exec-stat-value">
              {formatClockDuration(elapsedSeconds)}
            </span>
          </div>
          <div className="exec-stat-pill">
            <span className="exec-stat-label">Séries válidas</span>
            <span className="exec-stat-value exec-stat-value--accent">
              {totalValidSets}
            </span>
          </div>
          <div className="exec-stat-pill">
            <span className="exec-stat-label">Concluídas</span>
            <span className="exec-stat-value">
              {totalCompletedSets}/{totalSetRows}
            </span>
          </div>
        </div>

        <Card compact>
          <div className="rest-launcher-row">
            <div className="rest-launcher-info">
              <span className="field-label">Cronômetro de descanso</span>
              <span className="field-hint">
                Padrão: {formatRestDuration(defaultRestSeconds)} •{' '}
                {restAutoStart
                  ? 'Inicia ao concluir série'
                  : 'Início manual'}
              </span>
            </div>
            <div className="rest-launcher-actions">
              <button
                type="button"
                className={`preset-chip ${restAutoStart ? 'is-selected' : ''}`}
                onClick={() => setRestAutoStart(!restAutoStart)}
                aria-pressed={restAutoStart}
              >
                Auto {restAutoStart ? 'ON' : 'OFF'}
              </button>
              <Button
                variant="secondary"
                onClick={() => startRestTimer(defaultRestSeconds)}
                style={{ minHeight: 44, padding: '0 14px' }}
              >
                <Timer size={16} />
                Descansar
              </Button>
            </div>
          </div>
        </Card>

        {actionError ? (
          <div className="inline-error" role="alert">
            {actionError}
          </div>
        ) : null}

        <Card compact>
          <div className="settings-group">
            <TextField
              label="Título do treino"
              maxLength={60}
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                scheduleDetailsSave(workout.id, nextTitle, notes);
              }}
            />

            <TextArea
              label="Observações do treino (opcional)"
              placeholder="Sensação geral, energia, ajustes para a sessão..."
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => {
                const nextNotes = e.target.value;
                setNotes(nextNotes);
                scheduleDetailsSave(workout.id, title, nextNotes);
              }}
            />
          </div>
        </Card>

        <Card compact>
          <div className="add-exercise-row">
            <div className="add-exercise-input">
              <ExerciseAutocomplete
                label="Adicionar exercício ao treino"
                value={newExerciseName}
                onChange={(val) => {
                  setNewExerciseName(val);
                  if (exerciseError) setExerciseError(null);
                }}
                onSubmitName={(val) => void handleAddExercise(val)}
                error={exerciseError ?? undefined}
                disabled={isMutating}
              />
            </div>
            <Button
              variant="primary"
              className="add-exercise-btn"
              onClick={() => void handleAddExercise(newExerciseName)}
              disabled={isMutating}
              aria-label="Adicionar exercício ao treino"
            >
              <Plus size={18} />
              Adicionar
            </Button>
          </div>
        </Card>

        <section aria-label="Exercícios do treino">
          <div className="section-header">
            <h2 className="section-title">Exercícios ({exercises.length})</h2>
            <Badge variant={totalValidSets > 0 ? 'accent' : 'neutral'}>
              {formatValidSetsLabel(totalValidSets)}
            </Badge>
          </div>

          {exercises.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Plus size={22} />}
                title="Nenhum exercício neste treino"
                description="Digite o nome de um exercício acima para começar a registrar suas séries."
              />
            </Card>
          ) : (
            <ul className="entity-list">
              {exercises.map((exercise, idx) => (
                <ExerciseSetCard
                  key={exercise.id}
                  exercise={exercise}
                  index={idx}
                  totalExercises={exercises.length}
                  sets={setLogsByExercise[exercise.id] ?? []}
                  weightUnit={weightUnit}
                  defaultRestSeconds={defaultRestSeconds}
                  hapticEnabled={hapticEnabled}
                  disabled={isMutating}
                  onMove={(id, dir) => void handleReorder(id, dir)}
                  onRequestRemove={(ex) => setRemovingExercise(ex)}
                  onSaving={markSaving}
                  onSaved={markSaved}
                  onError={setActionError}
                  onSetCompleted={handleSetCompleted}
                />
              ))}
            </ul>
          )}
        </section>

        <Card compact>
          <div className="workout-footer-actions">
            <Button
              variant="primary"
              fullWidth
              disabled={exercises.length === 0 || isMutating}
              onClick={() => setFinishDialogOpen(true)}
            >
              <CheckCircle2 size={18} />
              Finalizar treino
            </Button>
            <Button
              variant="danger"
              fullWidth
              disabled={isMutating}
              onClick={() => setDiscardDialogOpen(true)}
            >
              <Trash2 size={17} />
              Descartar treino
            </Button>
          </div>
          {exercises.length === 0 ? (
            <p
              className="field-hint"
              style={{ marginTop: 10, textAlign: 'center' }}
            >
              Adicione pelo menos 1 exercício para habilitar a finalização.
            </p>
          ) : null}
        </Card>
      </div>

      <RestTimerBar />

      <ConfirmDialog
        open={Boolean(removingExercise)}
        title="Remover exercício?"
        description={
          removingExercise
            ? `Remover "${removingExercise.name}" e todas as séries registradas nele deste treino?`
            : ''
        }
        confirmLabel="Remover"
        tone="danger"
        isBusy={isMutating}
        onConfirm={() => void handleConfirmRemoveExercise()}
        onCancel={() => setRemovingExercise(null)}
      />

      <ConfirmDialog
        open={finishDialogOpen}
        title="Finalizar treino?"
        description={`Você registrou ${formatExercisesCountLabel(
          exercises.length
        )}, ${totalCompletedSets} de ${totalSetRows} séries concluídas e ${formatValidSetsLabel(
          totalValidSets
        )} em ${formatClockDuration(
          elapsedSeconds
        )}. Deseja concluir e salvar no histórico?`}
        confirmLabel="Finalizar e salvar"
        tone="primary"
        isBusy={isMutating}
        onConfirm={() => void handleConfirmFinish()}
        onCancel={() => setFinishDialogOpen(false)}
      />

      <ConfirmDialog
        open={discardDialogOpen}
        title="Descartar treino?"
        description="Este treino em andamento, seus exercícios e todas as séries registradas serão apagados permanentemente."
        confirmLabel="Descartar treino"
        tone="danger"
        isBusy={isMutating}
        onConfirm={() => void handleConfirmDiscard()}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </div>
  );
}

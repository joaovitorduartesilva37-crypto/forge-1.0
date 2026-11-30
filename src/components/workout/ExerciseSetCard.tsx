import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  addSetLog,
  deleteSetLog,
  toggleSetCompleted,
  toggleSetValid,
  updateSetLog,
} from '../../services/setLogService';
import {
  renameWorkoutExercise,
  updateWorkoutExerciseNotes,
} from '../../services/workoutService';
import type { SetLog, WeightUnit, WorkoutExercise } from '../../types/entities';
import { triggerHaptic } from '../../utils/feedback';
import { countValidSets, formatValidSetsLabel } from '../../utils/volume';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface SetRowProps {
  setLog: SetLog;
  validIndex: number | null;
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  hapticEnabled: boolean;
  disabled: boolean;
  onSaving: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
  onSetCompleted: () => void;
}

function parseWeightInput(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

function parseRepsInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number.parseInt(trimmed, 10);
  return num >= 0 ? num : null;
}

function SetRow({
  setLog,
  validIndex,
  weightUnit,
  defaultRestSeconds,
  hapticEnabled,
  disabled,
  onSaving,
  onSaved,
  onError,
  onSetCompleted,
}: SetRowProps) {
  const [weightStr, setWeightStr] = useState(
    setLog.weight !== null ? String(setLog.weight) : ''
  );
  const [repsStr, setRepsStr] = useState(
    setLog.reps !== null ? String(setLog.reps) : ''
  );

  const debounceRef = useRef<number | null>(null);
  const isEditingWeightRef = useRef(false);
  const isEditingRepsRef = useRef(false);

  useEffect(() => {
    if (!isEditingWeightRef.current) {
      setWeightStr(setLog.weight !== null ? String(setLog.weight) : '');
    }
  }, [setLog.weight]);

  useEffect(() => {
    if (!isEditingRepsRef.current) {
      setRepsStr(setLog.reps !== null ? String(setLog.reps) : '');
    }
  }, [setLog.reps]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  function scheduleNumericSave(nextWeight: string, nextReps: string) {
    onSaving();
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      void updateSetLog(setLog.id, {
        weight: parseWeightInput(nextWeight),
        reps: parseRepsInput(nextReps),
      })
        .then(() => onSaved())
        .catch(() => onError('Não foi possível salvar a série.'));
    }, 320);
  }

  async function handleToggleValid() {
    if (disabled) return;
    onSaving();
    try {
      await toggleSetValid(setLog.id);
      triggerHaptic(15, hapticEnabled);
      onSaved();
    } catch {
      onError('Não foi possível alterar o tipo da série.');
    }
  }

  async function handleToggleComplete() {
    if (disabled) return;
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      await updateSetLog(setLog.id, {
        weight: parseWeightInput(weightStr),
        reps: parseRepsInput(repsStr),
      });
    }

    onSaving();
    try {
      const updated = await toggleSetCompleted(setLog.id, defaultRestSeconds);
      triggerHaptic(updated?.isCompleted ? 30 : 12, hapticEnabled);
      onSaved();
      if (updated?.isCompleted) {
        onSetCompleted();
      }
    } catch {
      onError('Não foi possível atualizar a conclusão da série.');
    }
  }

  async function handleDelete() {
    if (disabled) return;
    onSaving();
    try {
      await deleteSetLog(
        setLog.workoutId,
        setLog.workoutExerciseId,
        setLog.id
      );
      triggerHaptic(15, hapticEnabled);
      onSaved();
    } catch {
      onError('Não foi possível remover a série.');
    }
  }

  const displayUnit = setLog.weightUnit || weightUnit;

  return (
    <div
      className={`set-row ${setLog.isCompleted ? 'is-completed' : ''} ${
        !setLog.isValidSet ? 'is-warmup' : ''
      }`}
    >
      <button
        type="button"
        className={`set-type-btn ${setLog.isValidSet ? 'is-valid' : 'is-warmup'}`}
        onClick={() => void handleToggleValid()}
        disabled={disabled}
        aria-label={
          setLog.isValidSet
            ? `Série válida ${validIndex ?? setLog.order + 1}. Toque para marcar como aquecimento`
            : 'Série de aquecimento. Toque para marcar como série válida'
        }
        title={
          setLog.isValidSet
            ? 'Série válida (toque para alternar para aquecimento)'
            : 'Aquecimento (toque para alternar para série válida)'
        }
      >
        {setLog.isValidSet ? (validIndex ?? setLog.order + 1) : 'A'}
      </button>

      <input
        type="text"
        inputMode="decimal"
        className="set-num-input"
        aria-label={`Carga em ${displayUnit} da série ${setLog.order + 1}`}
        placeholder="0"
        value={weightStr}
        disabled={disabled}
        onFocus={() => {
          isEditingWeightRef.current = true;
        }}
        onBlur={() => {
          isEditingWeightRef.current = false;
          if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
            void updateSetLog(setLog.id, {
              weight: parseWeightInput(weightStr),
              reps: parseRepsInput(repsStr),
            })
              .then(() => onSaved())
              .catch(() => onError('Não foi possível salvar a série.'));
          }
        }}
        onChange={(e) => {
          const val = e.target.value.replace(/[^0-9.,]/g, '');
          setWeightStr(val);
          scheduleNumericSave(val, repsStr);
        }}
      />

      <input
        type="text"
        inputMode="numeric"
        className="set-num-input"
        aria-label={`Repetições da série ${setLog.order + 1}`}
        placeholder="0"
        value={repsStr}
        disabled={disabled}
        onFocus={() => {
          isEditingRepsRef.current = true;
        }}
        onBlur={() => {
          isEditingRepsRef.current = false;
          if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
            void updateSetLog(setLog.id, {
              weight: parseWeightInput(weightStr),
              reps: parseRepsInput(repsStr),
            })
              .then(() => onSaved())
              .catch(() => onError('Não foi possível salvar a série.'));
          }
        }}
        onChange={(e) => {
          const val = e.target.value.replace(/[^0-9]/g, '');
          setRepsStr(val);
          scheduleNumericSave(weightStr, val);
        }}
      />

      <button
        type="button"
        className={`set-check-btn ${setLog.isCompleted ? 'is-checked' : ''}`}
        onClick={() => void handleToggleComplete()}
        disabled={disabled}
        aria-pressed={setLog.isCompleted}
        aria-label={
          setLog.isCompleted
            ? `Desmarcar série ${setLog.order + 1} como concluída`
            : `Concluir série ${setLog.order + 1}`
        }
      >
        <Check size={18} strokeWidth={2.5} />
      </button>

      <button
        type="button"
        className="set-delete-btn"
        onClick={() => void handleDelete()}
        disabled={disabled}
        aria-label={`Remover série ${setLog.order + 1}`}
        title="Remover série"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

interface ExerciseSetCardProps {
  exercise: WorkoutExercise;
  index: number;
  totalExercises: number;
  sets: SetLog[];
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  hapticEnabled: boolean;
  disabled: boolean;
  onMove: (exerciseId: string, direction: 'up' | 'down') => void;
  onRequestRemove: (exercise: WorkoutExercise) => void;
  onSaving: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
  onSetCompleted: () => void;
}

export function ExerciseSetCard({
  exercise,
  index,
  totalExercises,
  sets,
  weightUnit,
  defaultRestSeconds,
  hapticEnabled,
  disabled,
  onMove,
  onRequestRemove,
  onSaving,
  onSaved,
  onError,
  onSetCompleted,
}: ExerciseSetCardProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(exercise.name);
  const [showNotes, setShowNotes] = useState(Boolean(exercise.notes?.trim()));
  const [notesValue, setNotesValue] = useState(exercise.notes ?? '');
  const [isAddingSet, setIsAddingSet] = useState(false);

  const notesTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setNotesValue(exercise.notes ?? '');
  }, [exercise.notes]);

  useEffect(() => {
    return () => {
      if (notesTimerRef.current !== null) {
        window.clearTimeout(notesTimerRef.current);
      }
    };
  }, []);

  async function handleConfirmRename() {
    if (!renameValue.trim()) {
      onError('O nome do exercício não pode ficar vazio.');
      return;
    }
    onSaving();
    try {
      await renameWorkoutExercise(exercise.id, renameValue);
      setIsRenaming(false);
      onSaved();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Não foi possível renomear o exercício.'
      );
    }
  }

  function handleNotesChange(next: string) {
    setNotesValue(next);
    onSaving();
    if (notesTimerRef.current !== null) {
      window.clearTimeout(notesTimerRef.current);
    }
    notesTimerRef.current = window.setTimeout(() => {
      void updateWorkoutExerciseNotes(exercise.id, next)
        .then(() => onSaved())
        .catch(() => onError('Não foi possível salvar a observação.'));
    }, 400);
  }

  async function handleAddSet() {
    if (isAddingSet || disabled) return;
    setIsAddingSet(true);
    onSaving();
    try {
      await addSetLog(exercise.workoutId, exercise.id, weightUnit);
      triggerHaptic(12, hapticEnabled);
      onSaved();
    } catch {
      onError('Não foi possível adicionar a série.');
    } finally {
      setIsAddingSet(false);
    }
  }

  const validCount = countValidSets(sets);
  let validCounter = 0;

  return (
    <li className="entity-card exercise-exec-card">
      {isRenaming ? (
        <div className="inline-edit-row">
          <input
            type="text"
            className="forge-input"
            aria-label={`Renomear ${exercise.name}`}
            maxLength={80}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleConfirmRename();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setIsRenaming(false);
              }
            }}
            autoFocus
          />
          <button
            type="button"
            className="icon-btn icon-btn--touch"
            onClick={() => void handleConfirmRename()}
            aria-label="Salvar novo nome"
          >
            <Check size={18} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--touch"
            onClick={() => setIsRenaming(false)}
            aria-label="Cancelar renomeação"
          >
            <X size={18} />
          </button>
        </div>
      ) : (
        <div className="entity-card-top">
          <div className="entity-card-main">
            <div className="exercise-order-main">
              <span className="exercise-order-index">{index + 1}</span>
              <h3 className="entity-card-title">{exercise.name}</h3>
            </div>
            <div className="workout-ex-meta">
              <Badge variant={validCount > 0 ? 'accent' : 'neutral'}>
                {formatValidSetsLabel(validCount)}
              </Badge>
              <span className="workout-ex-stage-note">
                {sets.length === 0
                  ? 'Nenhuma série'
                  : `${sets.length} ${sets.length === 1 ? 'linha' : 'linhas'}`}
              </span>
            </div>
          </div>

          <div className="entity-card-actions">
            <button
              type="button"
              className="icon-btn icon-btn--touch"
              onClick={() => onMove(exercise.id, 'up')}
              disabled={index === 0 || disabled}
              aria-label={`Mover ${exercise.name} para cima`}
            >
              <ArrowUp size={17} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--touch"
              onClick={() => onMove(exercise.id, 'down')}
              disabled={index === totalExercises - 1 || disabled}
              aria-label={`Mover ${exercise.name} para baixo`}
            >
              <ArrowDown size={17} />
            </button>
            <button
              type="button"
              className={`icon-btn icon-btn--touch ${showNotes ? 'is-active' : ''}`}
              onClick={() => setShowNotes((prev) => !prev)}
              disabled={disabled}
              aria-label={`Observações de ${exercise.name}`}
              title="Observações do exercício"
            >
              <MessageSquare size={17} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--touch"
              onClick={() => {
                setRenameValue(exercise.name);
                setIsRenaming(true);
              }}
              disabled={disabled}
              aria-label={`Renomear ${exercise.name}`}
            >
              <Pencil size={17} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--touch icon-btn--danger"
              onClick={() => onRequestRemove(exercise)}
              disabled={disabled}
              aria-label={`Remover ${exercise.name}`}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      )}

      {showNotes ? (
        <input
          type="text"
          className="forge-input exercise-note-input"
          placeholder="Nota do exercício (ex.: pegada, cadência, banco 30°...)"
          aria-label={`Nota de ${exercise.name}`}
          maxLength={180}
          value={notesValue}
          onChange={(e) => handleNotesChange(e.target.value)}
        />
      ) : null}

      {sets.length > 0 ? (
        <div className="sets-table" role="region" aria-label={`Séries de ${exercise.name}`}>
          <div className="set-row set-row--header" aria-hidden="true">
            <span>Série</span>
            <span>Carga ({weightUnit})</span>
            <span>Reps</span>
            <span>Feita</span>
            <span />
          </div>

          {sets.map((setLog) => {
            if (setLog.isValidSet) {
              validCounter += 1;
            }
            return (
              <SetRow
                key={setLog.id}
                setLog={setLog}
                validIndex={setLog.isValidSet ? validCounter : null}
                weightUnit={weightUnit}
                defaultRestSeconds={defaultRestSeconds}
                hapticEnabled={hapticEnabled}
                disabled={disabled}
                onSaving={onSaving}
                onSaved={onSaved}
                onError={onError}
                onSetCompleted={onSetCompleted}
              />
            );
          })}

          <p className="sets-legend">
            Toque no número da série para alternar entre <strong>Válida</strong>{' '}
            e <strong>A</strong> (aquecimento).
          </p>
        </div>
      ) : null}

      <Button
        variant="secondary"
        fullWidth
        onClick={() => void handleAddSet()}
        disabled={isAddingSet || disabled}
      >
        <Plus size={17} />
        Adicionar série
      </Button>
    </li>
  );
}

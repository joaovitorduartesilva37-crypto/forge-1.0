import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ROUTINE_NAME_MAX_LENGTH,
  type RoutineInput,
} from '../../services/routineService';
import type { Routine } from '../../types/entities';
import {
  cleanExerciseName,
  normalizeExerciseName,
} from '../../utils/exerciseName';
import { Button } from '../ui/Button';
import { ExerciseAutocomplete } from '../ui/ExerciseAutocomplete';
import { Modal } from '../ui/Modal';
import { TextArea } from '../ui/TextArea';
import { TextField } from '../ui/TextField';

interface RoutineFormModalProps {
  open: boolean;
  initialRoutine: Routine | null;
  onClose: () => void;
  onSave: (input: RoutineInput) => Promise<void>;
}

export function RoutineFormModal({
  open,
  initialRoutine,
  onClose,
  onSave,
}: RoutineFormModalProps) {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [exerciseNames, setExerciseNames] = useState<string[]>([]);
  const [newExerciseInput, setNewExerciseInput] = useState('');

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const [nameError, setNameError] = useState<string | null>(null);
  const [exerciseError, setExerciseError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initialRoutine?.name ?? '');
    setNotes(initialRoutine?.notes ?? '');
    setExerciseNames(initialRoutine ? [...initialRoutine.exerciseNames] : []);
    setNewExerciseInput('');
    setEditingIndex(null);
    setEditingValue('');
    setNameError(null);
    setExerciseError(null);
    setSubmitError(null);
    setIsSubmitting(false);
  }, [open, initialRoutine]);

  const normalizedList = exerciseNames.map(normalizeExerciseName);

  function handleAddExercise(rawInput: string) {
    const cleaned = cleanExerciseName(rawInput);
    const normalized = normalizeExerciseName(cleaned);

    if (!normalized) {
      setExerciseError('Digite o nome do exercício para adicionar.');
      return;
    }

    if (normalizedList.includes(normalized)) {
      setExerciseError(`"${cleaned}" já foi adicionado nesta rotina.`);
      return;
    }

    setExerciseNames((prev) => [...prev, cleaned]);
    setNewExerciseInput('');
    setExerciseError(null);
    setSubmitError(null);
  }

  function handleStartEdit(index: number) {
    setEditingIndex(index);
    setEditingValue(exerciseNames[index] ?? '');
    setExerciseError(null);
  }

  function handleConfirmEdit(index: number) {
    const cleaned = cleanExerciseName(editingValue);
    const normalized = normalizeExerciseName(cleaned);

    if (!normalized) {
      setExerciseError('O nome do exercício não pode ficar vazio.');
      return;
    }

    const hasDuplicate = exerciseNames.some(
      (item, idx) => idx !== index && normalizeExerciseName(item) === normalized
    );

    if (hasDuplicate) {
      setExerciseError(`"${cleaned}" já existe nesta rotina.`);
      return;
    }

    setExerciseNames((prev) =>
      prev.map((item, idx) => (idx === index ? cleaned : item))
    );
    setEditingIndex(null);
    setEditingValue('');
    setExerciseError(null);
  }

  function handleRemoveExercise(index: number) {
    setExerciseNames((prev) => prev.filter((_, idx) => idx !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
      setEditingValue('');
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
    setExerciseError(null);
  }

  function handleMoveExercise(index: number, direction: 'up' | 'down') {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= exerciseNames.length) return;

    setExerciseNames((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });

    if (editingIndex === index) {
      setEditingIndex(target);
    } else if (editingIndex === target) {
      setEditingIndex(index);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError('Informe um nome para a rotina.');
      return;
    }
    if (trimmedName.length > ROUTINE_NAME_MAX_LENGTH) {
      setNameError(
        `O nome deve ter no máximo ${ROUTINE_NAME_MAX_LENGTH} caracteres.`
      );
      return;
    }

    if (exerciseNames.length === 0) {
      setExerciseError('Adicione pelo menos 1 exercício para salvar a rotina.');
      return;
    }

    setNameError(null);
    setExerciseError(null);
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      await onSave({
        name: trimmedName,
        notes: notes.trim() || undefined,
        exerciseNames,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar a rotina.'
      );
      setIsSubmitting(false);
    }
  }

  const isEditing = Boolean(initialRoutine);

  return (
    <Modal
      open={open}
      title={isEditing ? 'Editar rotina' : 'Nova rotina'}
      subtitle="Escreva livremente os exercícios na ordem em que pretende executá-los."
      onClose={onClose}
      closeDisabled={isSubmitting}
      footer={
        <div className="modal-actions-row">
          <Button
            variant="secondary"
            fullWidth
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            variant="primary"
            fullWidth
            type="submit"
            form="routine-form"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Salvando...'
              : isEditing
                ? 'Salvar alterações'
                : 'Salvar rotina'}
          </Button>
        </div>
      }
    >
      <form id="routine-form" className="settings-group" onSubmit={handleSubmit}>
        {submitError ? (
          <div className="inline-error" role="alert">
            {submitError}
          </div>
        ) : null}

        <TextField
          label="Nome da rotina"
          placeholder="Ex.: Treino A — Superiores"
          maxLength={ROUTINE_NAME_MAX_LENGTH}
          counter={`${name.trim().length}/${ROUTINE_NAME_MAX_LENGTH}`}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
          error={nameError ?? undefined}
          required
        />

        <TextArea
          label="Observações (opcional)"
          placeholder="Anotações gerais sobre foco, cadência ou organização..."
          rows={2}
          maxLength={280}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="divider-subtle" />

        <div className="add-exercise-row">
          <div className="add-exercise-input">
            <ExerciseAutocomplete
              label="Adicionar exercício"
              value={newExerciseInput}
              onChange={(val) => {
                setNewExerciseInput(val);
                if (exerciseError) setExerciseError(null);
              }}
              onSubmitName={handleAddExercise}
              excludeNormalized={normalizedList}
              error={exerciseError ?? undefined}
              hint="Digite qualquer nome. Sugestões aparecem apenas com base no que você já usou."
            />
          </div>
          <Button
            variant="secondary"
            onClick={() => handleAddExercise(newExerciseInput)}
            className="add-exercise-btn"
            aria-label="Adicionar exercício à rotina"
          >
            <Plus size={18} />
            Adicionar
          </Button>
        </div>

        <div className="field-stack">
          <div className="field-label-row">
            <span className="field-label">
              Exercícios da rotina ({exerciseNames.length})
            </span>
          </div>

          {exerciseNames.length === 0 ? (
            <div className="empty-inline-box">
              Nenhum exercício adicionado ainda. Adicione pelo menos 1 exercício
              para salvar.
            </div>
          ) : (
            <ul className="exercise-order-list">
              {exerciseNames.map((item, idx) => (
                <li key={`${idx}-${item}`} className="exercise-order-item">
                  {editingIndex === idx ? (
                    <div className="inline-edit-row">
                      <input
                        type="text"
                        className="forge-input"
                        aria-label={`Renomear exercício ${idx + 1}`}
                        maxLength={80}
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmEdit(idx);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingIndex(null);
                          }
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="icon-btn icon-btn--touch"
                        onClick={() => handleConfirmEdit(idx)}
                        aria-label="Confirmar nome"
                      >
                        <Check size={18} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--touch"
                        onClick={() => setEditingIndex(null)}
                        aria-label="Cancelar edição"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="exercise-order-main">
                        <span className="exercise-order-index">{idx + 1}</span>
                        <span className="exercise-order-name">{item}</span>
                      </div>

                      <div className="exercise-order-actions">
                        <button
                          type="button"
                          className="icon-btn icon-btn--touch"
                          onClick={() => handleMoveExercise(idx, 'up')}
                          disabled={idx === 0}
                          aria-label={`Mover ${item} para cima`}
                        >
                          <ArrowUp size={17} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--touch"
                          onClick={() => handleMoveExercise(idx, 'down')}
                          disabled={idx === exerciseNames.length - 1}
                          aria-label={`Mover ${item} para baixo`}
                        >
                          <ArrowDown size={17} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--touch"
                          onClick={() => handleStartEdit(idx)}
                          aria-label={`Editar ${item}`}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--touch icon-btn--danger"
                          onClick={() => handleRemoveExercise(idx)}
                          aria-label={`Remover ${item}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </form>
    </Modal>
  );
}

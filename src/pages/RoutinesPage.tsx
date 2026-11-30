import { useState } from 'react';
import { Copy, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { RoutineFormModal } from '../components/routines/RoutineFormModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { useRoutines } from '../hooks/useRoutines';
import {
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  updateRoutine,
  type RoutineInput,
} from '../services/routineService';
import type { Routine } from '../types/entities';
import { formatExercisesCountLabel } from '../utils/volume';

export function RoutinesPage() {
  const { routines, isLoading, error } = useRoutines();

  const [formOpen, setFormOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [deletingRoutine, setDeletingRoutine] = useState<Routine | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function handleOpenCreate() {
    setActionError(null);
    setEditingRoutine(null);
    setFormOpen(true);
  }

  function handleOpenEdit(routine: Routine) {
    setActionError(null);
    setEditingRoutine(routine);
    setFormOpen(true);
  }

  async function handleSaveRoutine(input: RoutineInput) {
    if (editingRoutine) {
      await updateRoutine(editingRoutine.id, input);
    } else {
      await createRoutine(input);
    }
  }

  async function handleDuplicate(routine: Routine) {
    if (busyId) return;
    setActionError(null);
    setBusyId(routine.id);
    try {
      await duplicateRoutine(routine.id);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível duplicar a rotina.'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingRoutine || busyId) return;
    setActionError(null);
    setBusyId(deletingRoutine.id);
    try {
      await deleteRoutine(deletingRoutine.id);
      setDeletingRoutine(null);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a rotina.'
      );
    } finally {
      setBusyId(null);
    }
  }

  const countBadgeLabel =
    routines.length === 1 ? '1 rotina' : `${routines.length} rotinas`;

  return (
    <>
      <header className="page-header page-header--split">
        <div>
          <span className="page-eyebrow">Planejamento livre</span>
          <h1 className="page-title">Rotinas</h1>
          <p className="page-subtitle">
            Monte suas próprias divisões escrevendo o nome de cada exercício.
          </p>
        </div>

        <Button variant="primary" onClick={handleOpenCreate}>
          <Plus size={18} />
          Nova rotina
        </Button>
      </header>

      {error || actionError ? (
        <div className="inline-error" role="alert">
          {error ?? actionError}
        </div>
      ) : null}

      <Card>
        <div className="section-header">
          <h2 className="section-title">Rotinas salvas</h2>
          <Badge variant="neutral">
            {isLoading ? 'Carregando...' : countBadgeLabel}
          </Badge>
        </div>

        {isLoading ? (
          <div className="loading-state" role="status" aria-live="polite">
            Carregando suas rotinas locais...
          </div>
        ) : routines.length === 0 ? (
          <EmptyState
            icon={<Layers size={24} />}
            title="Nenhuma rotina criada"
            description="Crie rotinas sob medida para iniciar seus treinos mais rápido, mantendo total liberdade nos nomes dos exercícios."
            action={
              <Button variant="primary" onClick={handleOpenCreate}>
                <Plus size={18} />
                Criar nova rotina
              </Button>
            }
          />
        ) : (
          <ul className="entity-list">
            {routines.map((routine) => {
              const isBusy = busyId === routine.id;
              return (
                <li key={routine.id} className="entity-card">
                  <div className="entity-card-top">
                    <div className="entity-card-main">
                      <h3 className="entity-card-title">{routine.name}</h3>
                      <div className="entity-card-meta">
                        <Badge variant="accent">
                          {formatExercisesCountLabel(
                            routine.exerciseNames.length
                          )}
                        </Badge>
                      </div>
                    </div>

                    <div className="entity-card-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn--touch"
                        onClick={() => handleOpenEdit(routine)}
                        disabled={isBusy}
                        aria-label={`Editar rotina ${routine.name}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--touch"
                        onClick={() => void handleDuplicate(routine)}
                        disabled={isBusy}
                        aria-label={`Duplicar rotina ${routine.name}`}
                        title="Duplicar"
                      >
                        <Copy size={17} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--touch icon-btn--danger"
                        onClick={() => setDeletingRoutine(routine)}
                        disabled={isBusy}
                        aria-label={`Excluir rotina ${routine.name}`}
                        title="Excluir"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  {routine.notes ? (
                    <p className="entity-card-notes">{routine.notes}</p>
                  ) : null}

                  <ol className="routine-preview-list">
                    {routine.exerciseNames.map((exName, idx) => (
                      <li key={`${routine.id}-${idx}`} className="routine-preview-item">
                        <span className="routine-preview-num">{idx + 1}.</span>
                        <span>{exName}</span>
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <RoutineFormModal
        open={formOpen}
        initialRoutine={editingRoutine}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveRoutine}
      />

      <ConfirmDialog
        open={Boolean(deletingRoutine)}
        title="Excluir rotina?"
        description={
          deletingRoutine
            ? `A rotina "${deletingRoutine.name}" será removida. Treinos já criados a partir dela continuarão intactos no seu histórico.`
            : ''
        }
        confirmLabel="Excluir rotina"
        tone="danger"
        isBusy={Boolean(busyId)}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingRoutine(null)}
      />
    </>
  );
}

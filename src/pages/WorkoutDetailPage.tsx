import { useState } from 'react';
import {
  ChevronRight,
  Clock,
  RotateCcw,
  Trash2,
  Trophy,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { useWorkoutDetail } from '../hooks/useWorkoutDetail';
import {
  deleteCompletedWorkout,
  repeatWorkoutFromHistory,
} from '../services/historyService';
import { useNavigationStore } from '../store/useNavigationStore';
import {
  formatWorkoutDatePtBr,
  formatWorkoutDuration,
} from '../utils/date';
import { formatWeightValue } from '../utils/records';
import {
  formatExercisesCountLabel,
  formatValidSetsLabel,
} from '../utils/volume';

export function WorkoutDetailPage() {
  const workoutId = useNavigationStore((s) => s.workoutId);
  const navigate = useNavigationStore((s) => s.navigate);
  const openExerciseHistory = useNavigationStore((s) => s.openExerciseHistory);

  const { data, isLoading } = useWorkoutDetail(workoutId);
  const { data: activeWorkout } = useActiveWorkout();

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRepeatWorkout() {
    if (!data || isBusy || activeWorkout) return;
    setError(null);
    setIsBusy(true);
    try {
      await repeatWorkoutFromHistory(data.workout.id);
      navigate('active-workout');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível repetir este treino.'
      );
      setIsBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!data || isBusy) return;
    setError(null);
    setIsBusy(true);
    try {
      await deleteCompletedWorkout(data.workout.id);
      setDeleteDialogOpen(false);
      navigate('history');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir o treino.'
      );
      setIsBusy(false);
    }
  }

  if (isLoading) {
    return (
      <div className="loading-state" role="status" aria-live="polite">
        Carregando detalhes do treino...
      </div>
    );
  }

  if (!data) {
    return (
      <Card>
        <EmptyState
          icon={<Clock size={24} />}
          title="Treino não encontrado"
          description="Este registro pode ter sido removido do histórico local."
          action={
            <Button variant="secondary" onClick={() => navigate('history')}>
              Voltar ao Histórico
            </Button>
          }
        />
      </Card>
    );
  }

  const { workout, exercises, totalValidSets, totalWarmupSets, prSetIds } = data;
  const prSetIdSet = new Set(prSetIds);
  const duration = formatWorkoutDuration(workout.startedAt, workout.finishedAt);

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">
          {formatWorkoutDatePtBr(workout.finishedAt ?? workout.startedAt)}
        </span>
        <h1 className="page-title">{workout.title}</h1>
        <p className="page-subtitle">
          {formatExercisesCountLabel(exercises.length)} •{' '}
          {formatValidSetsLabel(totalValidSets)}
          {duration ? ` • ${duration}` : ''}
        </p>
      </header>

      {error ? (
        <div className="inline-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="exec-stats-bar" aria-label="Resumo do treino concluído">
        <div className="exec-stat-pill">
          <span className="exec-stat-label">Séries válidas</span>
          <span className="exec-stat-value exec-stat-value--accent">
            {totalValidSets}
          </span>
        </div>
        <div className="exec-stat-pill">
          <span className="exec-stat-label">Duração</span>
          <span className="exec-stat-value">{duration ?? '—'}</span>
        </div>
        <div className="exec-stat-pill">
          <span className="exec-stat-label">Aquecimentos</span>
          <span className="exec-stat-value">{totalWarmupSets}</span>
        </div>
      </div>

      {workout.notes?.trim() ? (
        <Card compact>
          <div className="section-header" style={{ marginBottom: 6 }}>
            <h2 className="section-title">Observações</h2>
          </div>
          <p className="entity-card-notes">{workout.notes}</p>
        </Card>
      ) : null}

      <section aria-label="Exercícios executados">
        <div className="section-header">
          <h2 className="section-title">
            Exercícios ({exercises.length})
          </h2>
          {prSetIds.length > 0 ? (
            <Badge variant="success">
              <Trophy size={12} />
              {prSetIds.length} PR{prSetIds.length > 1 ? 's' : ''} na sessão
            </Badge>
          ) : null}
        </div>

        <ul className="entity-list">
          {exercises.map(
            ({ exercise, sets, validSetsCount, warmupSetsCount, hasPr }, idx) => {
              let validNum = 0;
              return (
                <li key={exercise.id} className="entity-card">
                  <button
                    type="button"
                    className="detail-exercise-header-btn"
                    onClick={() => openExerciseHistory(exercise.normalizedName)}
                  >
                    <div className="entity-card-main">
                      <div className="exercise-order-main">
                        <span className="exercise-order-index">{idx + 1}</span>
                        <h3 className="entity-card-title">{exercise.name}</h3>
                      </div>
                      <div className="entity-card-meta">
                        <Badge variant={validSetsCount > 0 ? 'accent' : 'neutral'}>
                          {formatValidSetsLabel(validSetsCount)}
                        </Badge>
                        {warmupSetsCount > 0 ? (
                          <Badge variant="neutral">
                            {warmupSetsCount} aquec.
                          </Badge>
                        ) : null}
                        {hasPr ? (
                          <Badge variant="success">
                            <Trophy size={12} />
                            PR
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <ChevronRight
                      size={18}
                      className="entity-card-chevron"
                      aria-hidden="true"
                    />
                  </button>

                  {exercise.notes?.trim() ? (
                    <p className="entity-card-notes">{exercise.notes}</p>
                  ) : null}

                  {sets.length === 0 ? (
                    <p className="field-hint">
                      Nenhuma série registrada neste exercício.
                    </p>
                  ) : (
                    <div className="detail-sets-list">
                      {sets.map((s) => {
                        if (s.isValidSet && s.isCompleted) {
                          validNum += 1;
                        }
                        const isPr = prSetIdSet.has(s.id);
                        return (
                          <div
                            key={s.id}
                            className={`detail-set-row ${
                              !s.isCompleted
                                ? 'is-incomplete'
                                : !s.isValidSet
                                  ? 'is-warmup'
                                  : ''
                            }`}
                          >
                            <span
                              className={`detail-set-tag ${
                                s.isValidSet ? 'is-valid' : 'is-warmup'
                              }`}
                            >
                              {s.isValidSet
                                ? s.isCompleted
                                  ? validNum
                                  : '•'
                                : 'A'}
                            </span>

                            <span className="detail-set-values">
                              {formatWeightValue(s.weight, s.weightUnit)} ×{' '}
                              {s.reps !== null ? `${s.reps} reps` : '—'}
                            </span>

                            <span className="detail-set-badges">
                              {isPr ? (
                                <Badge variant="success">
                                  <Trophy size={11} />
                                  PR
                                </Badge>
                              ) : null}
                              {!s.isCompleted ? (
                                <Badge variant="neutral">Não concluída</Badge>
                              ) : !s.isValidSet ? (
                                <Badge variant="neutral">Aquecimento</Badge>
                              ) : null}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            }
          )}
        </ul>
      </section>

      <Card compact>
        <div className="workout-footer-actions">
          <Button
            variant="primary"
            fullWidth
            disabled={Boolean(activeWorkout) || isBusy}
            onClick={() => void handleRepeatWorkout()}
          >
            <RotateCcw size={17} />
            {activeWorkout
              ? 'Já existe um treino em andamento'
              : 'Repetir este treino'}
          </Button>
          <Button
            variant="danger"
            fullWidth
            disabled={isBusy}
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 size={17} />
            Excluir do histórico
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Excluir treino do histórico?"
        description={`"${workout.title}" e todas as séries registradas nele serão removidos permanentemente. Os recordes pessoais serão recalculados automaticamente.`}
        confirmLabel="Excluir treino"
        tone="danger"
        isBusy={isBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </>
  );
}

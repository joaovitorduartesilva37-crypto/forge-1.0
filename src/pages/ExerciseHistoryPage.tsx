import { ChevronRight, Trophy } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useExerciseHistory } from '../hooks/useExerciseHistory';
import { useNavigationStore } from '../store/useNavigationStore';
import { formatShortDatePtBr, formatWorkoutDatePtBr } from '../utils/date';
import { formatWeightValue } from '../utils/records';
import { formatValidSetsLabel } from '../utils/volume';

export function ExerciseHistoryPage() {
  const normalizedName = useNavigationStore((s) => s.exerciseNormalizedName);
  const navigate = useNavigationStore((s) => s.navigate);
  const openWorkoutDetail = useNavigationStore((s) => s.openWorkoutDetail);

  const { data, isLoading } = useExerciseHistory(normalizedName);

  if (isLoading) {
    return (
      <div className="loading-state" role="status" aria-live="polite">
        Carregando histórico do exercício...
      </div>
    );
  }

  if (!data) {
    return (
      <Card>
        <EmptyState
          icon={<Trophy size={24} />}
          title="Exercício sem histórico concluído"
          description="Este exercício ainda não possui sessões concluídas no dispositivo."
          action={
            <Button variant="secondary" onClick={() => navigate('history')}>
              Voltar ao Histórico
            </Button>
          }
        />
      </Card>
    );
  }

  const { summary, sessions, prSetIds } = data;
  const prSetIdSet = new Set(prSetIds);

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">Histórico do exercício</span>
        <h1 className="page-title">{summary.displayName}</h1>
        <p className="page-subtitle">
          {summary.sessionsCount}{' '}
          {summary.sessionsCount === 1 ? 'sessão concluída' : 'sessões concluídas'}{' '}
          • {formatValidSetsLabel(summary.totalValidSets)} acumuladas
        </p>
      </header>

      <Card variant="accent">
        <div className="section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={17} color="#f97316" />
            <h2 className="section-title">Recordes pessoais</h2>
          </div>
          <Badge variant="accent">Séries válidas</Badge>
        </div>

        <div className="pr-cards-grid">
          <div className="pr-stat-box">
            <span className="pr-stat-label">Maior carga</span>
            <span className="pr-stat-value">
              {summary.bestWeight
                ? formatWeightValue(
                    summary.bestWeight.weight,
                    summary.bestWeight.weightUnit
                  )
                : '—'}
            </span>
            <span className="pr-stat-sub">
              {summary.bestWeight
                ? `${
                    summary.bestWeight.reps !== null
                      ? `${summary.bestWeight.reps} reps • `
                      : ''
                  }${formatShortDatePtBr(summary.bestWeight.date)}`
                : 'Sem carga registrada'}
            </span>
          </div>

          <div className="pr-stat-box">
            <span className="pr-stat-label">Mais repetições</span>
            <span className="pr-stat-value">
              {summary.bestReps ? `${summary.bestReps.reps} reps` : '—'}
            </span>
            <span className="pr-stat-sub">
              {summary.bestReps
                ? `${
                    summary.bestReps.weight !== null
                      ? `${formatWeightValue(
                          summary.bestReps.weight,
                          summary.bestReps.weightUnit
                        )} • `
                      : ''
                  }${formatShortDatePtBr(summary.bestReps.date)}`
                : 'Sem reps registradas'}
            </span>
          </div>

          <div className="pr-stat-box">
            <span className="pr-stat-label">e1RM estimado (Epley)</span>
            <span className="pr-stat-value">
              {summary.bestEstimated1RM
                ? formatWeightValue(
                    summary.bestEstimated1RM.value,
                    summary.bestEstimated1RM.weightUnit
                  )
                : '—'}
            </span>
            <span className="pr-stat-sub">
              {summary.bestEstimated1RM
                ? `${formatWeightValue(
                    summary.bestEstimated1RM.weight,
                    summary.bestEstimated1RM.weightUnit
                  )} × ${summary.bestEstimated1RM.reps} • ${formatShortDatePtBr(
                    summary.bestEstimated1RM.date
                  )}`
                : 'Requer carga e reps'}
            </span>
          </div>
        </div>
      </Card>

      <section aria-label="Linha do tempo de sessões">
        <div className="section-header">
          <h2 className="section-title">Sessões ({sessions.length})</h2>
        </div>

        <ul className="entity-list">
          {sessions.map(({ workout, exercise, sets, validSetsCount, hasPr }) => {
            let validNum = 0;
            return (
              <li key={exercise.id} className="entity-card">
                <button
                  type="button"
                  className="detail-exercise-header-btn"
                  onClick={() => openWorkoutDetail(workout.id)}
                >
                  <div className="entity-card-main">
                    <h3 className="entity-card-title">{workout.title}</h3>
                    <p className="entity-card-date">
                      {formatWorkoutDatePtBr(
                        workout.finishedAt ?? workout.startedAt
                      )}
                    </p>
                    <div className="entity-card-meta">
                      <Badge variant={validSetsCount > 0 ? 'accent' : 'neutral'}>
                        {formatValidSetsLabel(validSetsCount)}
                      </Badge>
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

                {sets.length > 0 ? (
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
                ) : (
                  <p className="field-hint">Sem séries registradas.</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

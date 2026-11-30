import { useMemo, useState } from 'react';
import {
  ChevronRight,
  Clock,
  Play,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { useExerciseRecords } from '../hooks/useExerciseRecords';
import { useHistoryWorkouts } from '../hooks/useHistoryWorkouts';
import { startEmptyWorkout } from '../services/workoutService';
import { useNavigationStore } from '../store/useNavigationStore';
import {
  formatShortDatePtBr,
  formatWorkoutDatePtBr,
  formatWorkoutDuration,
  getCurrentWeekRange,
} from '../utils/date';
import { normalizeExerciseName } from '../utils/exerciseName';
import { formatWeightValue } from '../utils/records';
import {
  formatExercisesCountLabel,
  formatValidSetsLabel,
} from '../utils/volume';

type HistorySubTab = 'workouts' | 'records';
type PeriodFilter = 'all' | 'week' | '30d';
type RecordSort = 'recent' | 'volume' | 'alpha';

export function HistoryPage() {
  const navigate = useNavigationStore((s) => s.navigate);
  const openWorkoutDetail = useNavigationStore((s) => s.openWorkoutDetail);
  const openExerciseHistory = useNavigationStore((s) => s.openExerciseHistory);

  const { items: workouts, isLoading: workoutsLoading, error: workoutsError } =
    useHistoryWorkouts();
  const {
    records,
    isLoading: recordsLoading,
    error: recordsError,
  } = useExerciseRecords();
  const { data: activeData } = useActiveWorkout();

  const [subTab, setSubTab] = useState<HistorySubTab>('workouts');
  const [searchQuery, setSearchQuery] = useState('');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [recordSort, setRecordSort] = useState<RecordSort>('recent');
  const [isStarting, setIsStarting] = useState(false);

  async function handleStartOrResume() {
    if (activeData) {
      navigate('active-workout');
      return;
    }
    if (isStarting) return;
    setIsStarting(true);
    try {
      await startEmptyWorkout();
      navigate('active-workout');
    } finally {
      setIsStarting(false);
    }
  }

  const normalizedQuery = normalizeExerciseName(searchQuery);

  const filteredWorkouts = useMemo(() => {
    const { start: weekStart, end: weekEnd } = getCurrentWeekRange();
    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

    return workouts.filter((item) => {
      const refIso = item.workout.finishedAt ?? item.workout.startedAt;
      const ts = new Date(refIso).getTime();

      if (period === 'week') {
        if (Number.isNaN(ts) || ts < weekStart.getTime() || ts > weekEnd.getTime()) {
          return false;
        }
      } else if (period === '30d') {
        if (Number.isNaN(ts) || ts < thirtyDaysAgoMs) {
          return false;
        }
      }

      if (!normalizedQuery) return true;

      const titleMatches = normalizeExerciseName(item.workout.title).includes(
        normalizedQuery
      );
      if (titleMatches) return true;

      return item.exerciseNames.some((name) =>
        normalizeExerciseName(name).includes(normalizedQuery)
      );
    });
  }, [workouts, period, normalizedQuery]);

  const filteredValidSetsTotal = useMemo(
    () => filteredWorkouts.reduce((sum, item) => sum + item.validSets, 0),
    [filteredWorkouts]
  );

  const filteredRecords = useMemo(() => {
    const matched = normalizedQuery
      ? records.filter((rec) => rec.normalizedName.includes(normalizedQuery))
      : records;

    return matched.slice().sort((a, b) => {
      if (recordSort === 'volume') {
        if (b.totalValidSets !== a.totalValidSets) {
          return b.totalValidSets - a.totalValidSets;
        }
        return b.lastPerformedAt.localeCompare(a.lastPerformedAt);
      }
      if (recordSort === 'alpha') {
        return a.displayName.localeCompare(b.displayName, 'pt-BR');
      }
      return b.lastPerformedAt.localeCompare(a.lastPerformedAt);
    });
  }, [records, normalizedQuery, recordSort]);

  const error = subTab === 'workouts' ? workoutsError : recordsError;

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">Registros e evolução</span>
        <h1 className="page-title">Histórico</h1>
        <p className="page-subtitle">
          Inspecione treinos concluídos, recordes pessoais e volume em séries
          válidas.
        </p>
      </header>

      <div
        className="segmented-control"
        role="tablist"
        aria-label="Visualização do histórico"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'workouts'}
          className={`segmented-option ${subTab === 'workouts' ? 'is-selected' : ''}`}
          onClick={() => setSubTab('workouts')}
        >
          Treinos ({workouts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'records'}
          className={`segmented-option ${subTab === 'records' ? 'is-selected' : ''}`}
          onClick={() => setSubTab('records')}
        >
          Recordes ({records.length})
        </button>
      </div>

      {error ? (
        <div className="inline-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="search-field-wrap">
        <Search size={17} className="search-field-icon" aria-hidden="true" />
        <input
          type="search"
          className="forge-input search-field-input"
          placeholder={
            subTab === 'workouts'
              ? 'Buscar por nome do treino ou exercício...'
              : 'Buscar exercício nos seus recordes...'
          }
          aria-label={
            subTab === 'workouts'
              ? 'Buscar treinos concluídos'
              : 'Buscar recordes de exercícios'
          }
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery ? (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => setSearchQuery('')}
            aria-label="Limpar busca"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      {subTab === 'workouts' ? (
        <>
          <div className="filter-bar">
            <div className="preset-row" role="group" aria-label="Filtrar período">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'week', label: 'Esta semana' },
                  { id: '30d', label: '30 dias' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`preset-chip ${period === opt.id ? 'is-selected' : ''}`}
                  onClick={() => setPeriod(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {filteredWorkouts.length > 0 ? (
              <span className="filter-summary-text">
                {filteredWorkouts.length}{' '}
                {filteredWorkouts.length === 1 ? 'sessão' : 'sessões'} •{' '}
                <strong>{formatValidSetsLabel(filteredValidSetsTotal)}</strong>
              </span>
            ) : null}
          </div>

          <Card>
            <div className="section-header">
              <h2 className="section-title">Treinos concluídos</h2>
              <Badge variant="neutral">
                {workoutsLoading
                  ? 'Carregando...'
                  : `${filteredWorkouts.length} ${
                      filteredWorkouts.length === 1 ? 'registro' : 'registros'
                    }`}
              </Badge>
            </div>

            {workoutsLoading ? (
              <div className="loading-state" role="status" aria-live="polite">
                Carregando histórico local...
              </div>
            ) : workouts.length === 0 ? (
              <EmptyState
                icon={<Clock size={24} />}
                title="Seu histórico está vazio"
                description="Assim que você concluir seu primeiro treino, ele ficará salvo localmente neste dispositivo com data, exercícios e séries válidas."
                action={
                  <Button
                    variant="secondary"
                    disabled={isStarting}
                    onClick={() => void handleStartOrResume()}
                  >
                    <Play size={16} />
                    {activeData
                      ? 'Retomar treino em andamento'
                      : 'Iniciar treino vazio'}
                  </Button>
                }
              />
            ) : filteredWorkouts.length === 0 ? (
              <EmptyState
                icon={<Search size={22} />}
                title="Nenhum treino encontrado"
                description="Ajuste o período selecionado ou limpe o texto da busca para ver outros registros."
                action={
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSearchQuery('');
                      setPeriod('all');
                    }}
                  >
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <ul className="entity-list">
                {filteredWorkouts.map(
                  ({
                    workout,
                    exerciseCount,
                    exerciseNames,
                    validSets,
                    prCount,
                  }) => {
                    const duration = formatWorkoutDuration(
                      workout.startedAt,
                      workout.finishedAt
                    );
                    const previewNames = exerciseNames.slice(0, 3).join(' • ');
                    const remainingCount = Math.max(0, exerciseNames.length - 3);

                    return (
                      <li key={workout.id}>
                        <button
                          type="button"
                          className="entity-card entity-card--clickable"
                          onClick={() => openWorkoutDetail(workout.id)}
                        >
                          <div className="entity-card-row">
                            <div className="entity-card-main">
                              <h3 className="entity-card-title">
                                {workout.title}
                              </h3>
                              <p className="entity-card-date">
                                {formatWorkoutDatePtBr(
                                  workout.finishedAt ?? workout.startedAt
                                )}
                                {duration ? ` • ${duration}` : ''}
                              </p>

                              {previewNames ? (
                                <p className="history-exercise-preview">
                                  {previewNames}
                                  {remainingCount > 0
                                    ? ` +${remainingCount}`
                                    : ''}
                                </p>
                              ) : null}

                              <div className="entity-card-meta">
                                <Badge variant="neutral">
                                  {formatExercisesCountLabel(exerciseCount)}
                                </Badge>
                                <Badge variant="accent">
                                  {formatValidSetsLabel(validSets)}
                                </Badge>
                                {prCount > 0 ? (
                                  <Badge variant="success">
                                    <Trophy size={12} />
                                    {prCount} PR{prCount > 1 ? 's' : ''}
                                  </Badge>
                                ) : null}
                              </div>
                            </div>

                            <ChevronRight
                              size={18}
                              className="entity-card-chevron"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      </li>
                    );
                  }
                )}
              </ul>
            )}
          </Card>
        </>
      ) : (
        <>
          <div className="filter-bar">
            <div className="preset-row" role="group" aria-label="Ordenar recordes">
              {(
                [
                  { id: 'recent', label: 'Recentes' },
                  { id: 'volume', label: 'Mais séries válidas' },
                  { id: 'alpha', label: 'A–Z' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`preset-chip ${recordSort === opt.id ? 'is-selected' : ''}`}
                  onClick={() => setRecordSort(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <Card>
            <div className="section-header">
              <h2 className="section-title">Recordes pessoais por exercício</h2>
              <Badge variant="neutral">
                {recordsLoading
                  ? 'Calculando...'
                  : `${filteredRecords.length} ${
                      filteredRecords.length === 1 ? 'exercício' : 'exercícios'
                    }`}
              </Badge>
            </div>

            {recordsLoading ? (
              <div className="loading-state" role="status" aria-live="polite">
                Calculando recordes a partir das séries válidas...
              </div>
            ) : records.length === 0 ? (
              <EmptyState
                icon={<Trophy size={24} />}
                title="Nenhum recorde registrado ainda"
                description="Os recordes de carga, repetições e 1RM estimado são calculados automaticamente a partir das suas séries válidas concluídas."
              />
            ) : filteredRecords.length === 0 ? (
              <EmptyState
                icon={<Search size={22} />}
                title="Nenhum exercício encontrado"
                description="Tente outro termo ou limpe a busca."
                action={
                  <Button variant="ghost" onClick={() => setSearchQuery('')}>
                    Limpar busca
                  </Button>
                }
              />
            ) : (
              <ul className="entity-list">
                {filteredRecords.map((rec) => (
                  <li key={rec.normalizedName}>
                    <button
                      type="button"
                      className="entity-card entity-card--clickable"
                      onClick={() => openExerciseHistory(rec.normalizedName)}
                    >
                      <div className="entity-card-row">
                        <div className="entity-card-main" style={{ width: '100%' }}>
                          <div className="record-card-header">
                            <h3 className="entity-card-title">
                              {rec.displayName}
                            </h3>
                            <span className="entity-card-date">
                              Último: {formatShortDatePtBr(rec.lastPerformedAt)}
                            </span>
                          </div>

                          <div className="record-mini-grid">
                            <div className="record-mini-cell">
                              <span className="record-mini-label">
                                Maior carga
                              </span>
                              <span className="record-mini-value">
                                {rec.bestWeight
                                  ? `${formatWeightValue(
                                      rec.bestWeight.weight,
                                      rec.bestWeight.weightUnit
                                    )}${
                                      rec.bestWeight.reps !== null
                                        ? ` × ${rec.bestWeight.reps}`
                                        : ''
                                    }`
                                  : '—'}
                              </span>
                            </div>

                            <div className="record-mini-cell">
                              <span className="record-mini-label">
                                Mais reps
                              </span>
                              <span className="record-mini-value">
                                {rec.bestReps ? `${rec.bestReps.reps} reps` : '—'}
                              </span>
                            </div>

                            <div className="record-mini-cell">
                              <span className="record-mini-label">
                                e1RM (Epley)
                              </span>
                              <span className="record-mini-value">
                                {rec.bestEstimated1RM
                                  ? formatWeightValue(
                                      rec.bestEstimated1RM.value,
                                      rec.bestEstimated1RM.weightUnit
                                    )
                                  : '—'}
                              </span>
                            </div>
                          </div>

                          <div className="entity-card-meta">
                            <Badge variant="accent">
                              {formatValidSetsLabel(rec.totalValidSets)}
                            </Badge>
                            <Badge variant="neutral">
                              {rec.sessionsCount}{' '}
                              {rec.sessionsCount === 1 ? 'sessão' : 'sessões'}
                            </Badge>
                          </div>
                        </div>

                        <ChevronRight
                          size={18}
                          className="entity-card-chevron"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}

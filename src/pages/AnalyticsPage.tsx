import { useMemo, useState } from 'react';
import { BarChart3, Flame, Play } from 'lucide-react';
import { ExerciseProgressionChart } from '../components/analytics/ExerciseProgressionChart';
import { FrequencyChart } from '../components/analytics/FrequencyChart';
import { TopExercisesCard } from '../components/analytics/TopExercisesCard';
import { WeeklyVolumeChart } from '../components/analytics/WeeklyVolumeChart';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { useAnalyticsData } from '../hooks/useAnalyticsData';
import { startEmptyWorkout } from '../services/workoutService';
import { useNavigationStore } from '../store/useNavigationStore';
import {
  computeAnalyticsSummary,
  type AnalyticsPeriod,
} from '../utils/analytics';

const PERIOD_OPTIONS: readonly { id: AnalyticsPeriod; label: string }[] = [
  { id: '4w', label: '4 sem' },
  { id: '8w', label: '8 sem' },
  { id: '12w', label: '12 sem' },
  { id: 'all', label: 'Tudo' },
];

export function AnalyticsPage() {
  const navigate = useNavigationStore((s) => s.navigate);
  const { dataset, isLoading, error } = useAnalyticsData();
  const { data: activeData } = useActiveWorkout();

  const [period, setPeriod] = useState<AnalyticsPeriod>('8w');
  const [isStarting, setIsStarting] = useState(false);

  const summary = useMemo(
    () => computeAnalyticsSummary(dataset, period),
    [dataset, period]
  );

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

  const hasAnyCompletedWorkouts = dataset.workouts.length > 0;
  const { kpis } = summary;

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">Desempenho</span>
        <h1 className="page-title">Análises</h1>
        <p className="page-subtitle">
          Evolução baseada exclusivamente nos seus registros reais de séries
          válidas.
        </p>
      </header>

      {error ? (
        <div className="inline-error" role="alert">
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="loading-state" role="status" aria-live="polite">
          Calculando indicadores locais...
        </div>
      ) : !hasAnyCompletedWorkouts ? (
        <>
          <Card>
            <EmptyState
              icon={<BarChart3 size={26} />}
              title="Sem dados suficientes para gráficos"
              description="Assim que você concluir seu primeiro treino, o FORGE exibirá aqui o volume semanal em séries válidas, frequência, distribuição por dia e progressão por exercício."
              action={
                <Button
                  variant="primary"
                  disabled={isStarting}
                  onClick={() => void handleStartOrResume()}
                >
                  <Play size={17} />
                  {activeData
                    ? 'Retomar treino em andamento'
                    : 'Iniciar primeiro treino'}
                </Button>
              }
            />
          </Card>

          <WeeklyVolumeChart data={[]} avgValidSetsPerWeek={0} />
        </>
      ) : (
        <>
          <div className="filter-bar">
            <div className="preset-row" role="group" aria-label="Período das análises">
              {PERIOD_OPTIONS.map((opt) => (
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

            {kpis.currentWeekStreak > 0 ? (
              <Badge variant="accent">
                <Flame size={13} />
                {kpis.currentWeekStreak}{' '}
                {kpis.currentWeekStreak === 1
                  ? 'semana seguida'
                  : 'semanas seguidas'}
              </Badge>
            ) : null}
          </div>

          <div className="kpi-grid" aria-label="Indicadores do período">
            <div className="kpi-card">
              <span className="kpi-label">Séries válidas</span>
              <span className="kpi-value kpi-value--accent">
                {kpis.totalValidSets}
              </span>
              <span className="kpi-sub">
                Média {kpis.avgValidSetsPerWeek}/sem
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Treinos</span>
              <span className="kpi-value">{kpis.workoutsCount}</span>
              <span className="kpi-sub">
                Média {kpis.avgWorkoutsPerWeek}/sem
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Duração média</span>
              <span className="kpi-value">
                {kpis.avgDurationMinutes !== null
                  ? `${kpis.avgDurationMinutes}min`
                  : '—'}
              </span>
              <span className="kpi-sub">Por sessão concluída</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Sequência ativa</span>
              <span className="kpi-value">
                {kpis.currentWeekStreak > 0
                  ? `${kpis.currentWeekStreak} sem`
                  : '0'}
              </span>
              <span className="kpi-sub">Semanas consecutivas</span>
            </div>
          </div>

          <WeeklyVolumeChart
            data={summary.weeklySeries}
            avgValidSetsPerWeek={kpis.avgValidSetsPerWeek}
          />

          <div className="grid-2">
            <FrequencyChart
              weeklyData={summary.weeklySeries}
              weekdayDistribution={summary.weekdayDistribution}
              avgWorkoutsPerWeek={kpis.avgWorkoutsPerWeek}
            />
            <TopExercisesCard items={summary.topExercises} />
          </div>

          <ExerciseProgressionChart
            dataset={dataset}
            options={summary.exerciseOptions}
          />
        </>
      )}
    </>
  );
}

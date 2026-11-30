import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Clock,
  Dumbbell,
  Flame,
  Layers,
  Play,
  Plus,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useHomeDashboard } from '../hooks/useHomeDashboard';
import { startEmptyWorkout } from '../services/workoutService';
import { useNavigationStore } from '../store/useNavigationStore';
import { useSettingsStore } from '../store/useSettingsStore';
import {
  formatCurrentDatePtBr,
  formatWorkoutDatePtBr,
  getGreeting,
} from '../utils/date';
import {
  formatExercisesCountLabel,
  formatValidSetsLabel,
} from '../utils/volume';

export function HomePage() {
  const navigate = useNavigationStore((s) => s.navigate);
  const openWorkoutDetail = useNavigationStore((s) => s.openWorkoutDetail);
  const displayName = useSettingsStore((s) => s.settings.displayName.trim());
  const { data: dashboard, isLoading } = useHomeDashboard();

  const [isStarting, setIsStarting] = useState(false);

  const greeting = getGreeting();
  const todayLabel = formatCurrentDatePtBr();

  async function handleStartEmptyWorkout() {
    if (isStarting) return;
    setIsStarting(true);
    try {
      await startEmptyWorkout();
      navigate('active-workout');
    } finally {
      setIsStarting(false);
    }
  }

  const activeWorkout = dashboard?.activeWorkout ?? null;
  const lastCompleted = dashboard?.lastCompletedWorkout ?? null;
  const weeklyCompletedCount = dashboard?.weeklyCompletedCount ?? 0;
  const weeklyValidSets = dashboard?.weeklyValidSets ?? 0;
  const weeklyDaysCompleted = dashboard?.weeklyDaysCompleted ?? [
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ];
  const currentWeekStreak = dashboard?.currentWeekStreak ?? 0;
  const weekDayShorts = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] as const;

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">{todayLabel}</span>
        <h1 className="page-title">
          {displayName ? `${greeting}, ${displayName}` : greeting}
        </h1>
        <p className="page-subtitle">
          Seu diário livre de musculação. Volume guiado por séries válidas.
        </p>
      </header>

      {activeWorkout ? (
        <Card variant="accent">
          <div className="hero-card-content">
            <div className="hero-card-header">
              <div>
                <Badge variant="accent">Treino em andamento</Badge>
                <h2 className="hero-card-title" style={{ marginTop: 10 }}>
                  Treino em andamento — retomar
                </h2>
                <p className="hero-card-desc">
                  <strong>{activeWorkout.title}</strong> iniciado em{' '}
                  {formatWorkoutDatePtBr(activeWorkout.startedAt)}.
                </p>
              </div>
            </div>

            <div className="hero-actions">
              <Button
                variant="primary"
                fullWidth
                onClick={() => navigate('active-workout')}
              >
                <Play size={17} />
                Retomar treino
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => navigate('routines')}
              >
                <Layers size={17} />
                Ver rotinas
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card variant="accent">
          <div className="hero-card-content">
            <div className="hero-card-header">
              <div>
                <Badge variant="accent">Treino livre</Badge>
                <h2 className="hero-card-title" style={{ marginTop: 10 }}>
                  Pronto para treinar?
                </h2>
                <p className="hero-card-desc">
                  Inicie uma sessão vazia e escreva seus exercícios livremente,
                  sem depender de bibliotecas prontas.
                </p>
              </div>
            </div>

            <div className="hero-actions">
              <Button
                variant="primary"
                fullWidth
                disabled={isStarting || isLoading}
                onClick={() => void handleStartEmptyWorkout()}
              >
                <Play size={17} />
                {isStarting ? 'Iniciando...' : 'Iniciar treino vazio'}
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => navigate('routines')}
              >
                <Plus size={17} />
                Criar rotina
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid-2">
        <Card compact>
          <div className="section-header">
            <h2 className="section-title">Resumo semanal</h2>
            {currentWeekStreak > 0 ? (
              <Badge variant="accent">
                <Flame size={12} />
                {currentWeekStreak} sem
              </Badge>
            ) : (
              <Badge variant="neutral">Seg–Dom</Badge>
            )}
          </div>

          {isLoading ? (
            <div className="loading-state" role="status">
              Carregando...
            </div>
          ) : weeklyCompletedCount === 0 ? (
            <EmptyState
              icon={<CalendarDays size={22} />}
              title="Nenhum treino nesta semana"
              description="Quando você concluir seus treinos de segunda a domingo, os totais aparecerão aqui."
            />
          ) : (
            <div className="analytics-stack">
              <div className="summary-metrics">
                <div className="metric-box">
                  <span className="metric-value">{weeklyCompletedCount}</span>
                  <span className="metric-label">
                    {weeklyCompletedCount === 1
                      ? 'Treino concluído'
                      : 'Treinos concluídos'}
                  </span>
                </div>
                <div className="metric-box">
                  <span className="metric-value">{weeklyValidSets}</span>
                  <span className="metric-label">
                    {weeklyValidSets === 1 ? 'Série válida' : 'Séries válidas'}
                  </span>
                </div>
              </div>

              <div className="week-dots-strip" aria-label="Dias treinados na semana">
                {weekDayShorts.map((letter, idx) => (
                  <span
                    key={idx}
                    className={`week-dot-pill ${
                      weeklyDaysCompleted[idx] ? 'is-done' : ''
                    }`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card compact>
          <div className="section-header">
            <h2 className="section-title">Último treino</h2>
            <Badge variant="neutral">
              {lastCompleted ? 'Concluído' : 'Sem registros'}
            </Badge>
          </div>

          {isLoading ? (
            <div className="loading-state" role="status">
              Carregando...
            </div>
          ) : !lastCompleted ? (
            <EmptyState
              icon={<Dumbbell size={22} />}
              title="Histórico ainda vazio"
              description="Seu treino mais recente e a contagem de séries válidas serão exibidos neste espaço."
            />
          ) : (
            <button
              type="button"
              className="last-workout-summary last-workout-summary--clickable"
              onClick={() => openWorkoutDetail(lastCompleted.workout.id)}
            >
              <h3 className="entity-card-title">
                {lastCompleted.workout.title}
              </h3>
              <p className="entity-card-date">
                {formatWorkoutDatePtBr(
                  lastCompleted.workout.finishedAt ??
                    lastCompleted.workout.startedAt
                )}
              </p>
              <div className="entity-card-meta">
                <Badge variant="neutral">
                  {formatExercisesCountLabel(lastCompleted.exerciseCount)}
                </Badge>
                <Badge variant="accent">
                  {formatValidSetsLabel(lastCompleted.workout.totalValidSets)}
                </Badge>
              </div>
            </button>
          )}
        </Card>
      </div>

      <section aria-label="Acesso rápido às áreas do aplicativo">
        <div className="section-header">
          <h2 className="section-title">Explorar áreas</h2>
        </div>

        <div className="quick-nav-grid">
          <button
            type="button"
            className="forge-card forge-card--compact forge-card--interactive quick-tile"
            onClick={() => navigate('routines')}
          >
            <div className="quick-tile-icon">
              <Layers size={19} />
            </div>
            <div>
              <div className="quick-tile-title">Rotinas</div>
              <div className="quick-tile-desc">Estruturas salvas</div>
            </div>
          </button>

          <button
            type="button"
            className="forge-card forge-card--compact forge-card--interactive quick-tile"
            onClick={() => navigate('history')}
          >
            <div className="quick-tile-icon">
              <Clock size={19} />
            </div>
            <div>
              <div className="quick-tile-title">Histórico</div>
              <div className="quick-tile-desc">Sessões concluídas</div>
            </div>
          </button>

          <button
            type="button"
            className="forge-card forge-card--compact forge-card--interactive quick-tile"
            onClick={() => navigate('analytics')}
          >
            <div className="quick-tile-icon">
              <BarChart3 size={19} />
            </div>
            <div>
              <div className="quick-tile-title">Análises</div>
              <div className="quick-tile-desc">Séries válidas</div>
            </div>
          </button>
        </div>
      </section>

      <Card compact>
        <div className="info-row">
          <span className="info-row-label">
            Preferências de unidade e descanso
          </span>
          <Button
            variant="ghost"
            onClick={() => navigate('settings')}
            style={{ minHeight: 44, padding: '0 14px', fontSize: '0.8125rem' }}
          >
            Configurar
            <ArrowRight size={14} />
          </Button>
        </div>
      </Card>
    </>
  );
}

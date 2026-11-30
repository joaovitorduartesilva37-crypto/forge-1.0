import { useState } from 'react';
import { ArrowRight, Dumbbell, Layers, Play } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { useRoutines } from '../hooks/useRoutines';
import {
  startEmptyWorkout,
  startWorkoutFromRoutine,
} from '../services/workoutService';
import { useNavigationStore } from '../store/useNavigationStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { formatRestDuration } from '../utils/date';
import { formatExercisesCountLabel } from '../utils/volume';

export function WorkoutPage() {
  const navigate = useNavigationStore((s) => s.navigate);
  const weightUnit = useSettingsStore((s) => s.settings.weightUnit);
  const defaultRestSeconds = useSettingsStore(
    (s) => s.settings.defaultRestSeconds
  );

  const { data: activeData, isLoading: activeLoading } = useActiveWorkout();
  const { routines, isLoading: routinesLoading } = useRoutines();

  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStartEmpty() {
    if (isStarting) return;
    setError(null);
    setIsStarting(true);
    try {
      await startEmptyWorkout();
      navigate('active-workout');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar o treino.'
      );
      setIsStarting(false);
    }
  }

  async function handleStartFromRoutine(routineId: string) {
    if (isStarting) return;
    setError(null);
    setIsStarting(true);
    try {
      await startWorkoutFromRoutine(routineId);
      navigate('active-workout');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar o treino a partir da rotina.'
      );
      setIsStarting(false);
    }
  }

  const routinesBadge = routinesLoading
    ? 'Carregando...'
    : routines.length === 1
      ? '1 salva'
      : `${routines.length} salvas`;

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">Sessão</span>
        <h1 className="page-title">Treino</h1>
        <p className="page-subtitle">
          Comece do zero ou a partir de uma rotina salva, sempre com nomes
          livres.
        </p>
      </header>

      {error ? (
        <div className="inline-error" role="alert">
          {error}
        </div>
      ) : null}

      {!activeLoading && activeData ? (
        <Card variant="accent">
          <div className="hero-card-content">
            <div>
              <Badge variant="accent">Treino em andamento</Badge>
              <h2 className="hero-card-title" style={{ marginTop: 10 }}>
                Treino em andamento — retomar
              </h2>
              <p className="hero-card-desc">
                <strong>{activeData.workout.title}</strong> •{' '}
                {formatExercisesCountLabel(activeData.exercises.length)}.
                Finalize ou descarte esta sessão antes de iniciar outra.
              </p>
            </div>

            <Button
              variant="primary"
              fullWidth
              onClick={() => navigate('active-workout')}
            >
              <Play size={18} />
              Retomar treino
            </Button>
          </div>
        </Card>
      ) : (
        <Card variant="accent">
          <div className="hero-card-content">
            <div>
              <Badge variant="accent">Criação 100% livre</Badge>
              <h2 className="hero-card-title" style={{ marginTop: 10 }}>
                Iniciar treino vazio
              </h2>
              <p className="hero-card-desc">
                Nenhum exercício é pré-cadastrado. Na sessão ativa, você digita
                livremente cada exercício e organiza a ordem.
              </p>
            </div>

            <div className="info-list">
              <div className="info-row">
                <span className="info-row-label">Unidade ativa</span>
                <span className="info-row-value">{weightUnit}</span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Descanso padrão</span>
                <span className="info-row-value">
                  {formatRestDuration(defaultRestSeconds)}
                </span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Regra de volume</span>
                <span className="info-row-value">Séries válidas</span>
              </div>
            </div>

            <Button
              variant="primary"
              fullWidth
              onClick={() => void handleStartEmpty()}
              disabled={isStarting || activeLoading}
            >
              <Play size={18} />
              {isStarting ? 'Iniciando...' : 'Iniciar treino vazio'}
            </Button>
          </div>
        </Card>
      )}

      <Card compact>
        <div className="section-header">
          <h2 className="section-title">Iniciar a partir de rotina</h2>
          <Badge variant="neutral">{routinesBadge}</Badge>
        </div>

        {routinesLoading ? (
          <div className="loading-state" role="status">
            Carregando rotinas...
          </div>
        ) : routines.length === 0 ? (
          <EmptyState
            icon={<Layers size={22} />}
            title="Nenhuma rotina disponível"
            description="Crie uma rotina personalizada para iniciar treinos com os nomes já preenchidos."
            action={
              <Button variant="secondary" onClick={() => navigate('routines')}>
                Ir para Rotinas
              </Button>
            }
          />
        ) : (
          <ul className="routine-pick-list">
            {routines.map((routine) => (
              <li key={routine.id}>
                <button
                  type="button"
                  className="routine-pick-btn"
                  disabled={Boolean(activeData) || isStarting}
                  onClick={() => void handleStartFromRoutine(routine.id)}
                >
                  <div className="routine-pick-info">
                    <span className="routine-pick-title">{routine.name}</span>
                    <span className="routine-pick-meta">
                      {formatExercisesCountLabel(routine.exerciseNames.length)}
                    </span>
                  </div>
                  <ArrowRight size={18} className="routine-pick-arrow" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card compact>
        <div className="info-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Dumbbell size={18} color="#f97316" />
            <span className="info-row-label">
              Armazenamento 100% local e offline via IndexedDB
            </span>
          </div>
        </div>
      </Card>
    </>
  );
}

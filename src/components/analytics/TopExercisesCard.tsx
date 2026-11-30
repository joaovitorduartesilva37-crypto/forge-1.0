import { ChevronRight, Dumbbell } from 'lucide-react';
import { useNavigationStore } from '../../store/useNavigationStore';
import {
  formatValidSetsLabel,
  type ExerciseVolumeSummary,
} from '../../utils/volume';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface TopExercisesCardProps {
  items: ExerciseVolumeSummary[];
}

export function TopExercisesCard({ items }: TopExercisesCardProps) {
  const openExerciseHistory = useNavigationStore((s) => s.openExerciseHistory);
  const itemsWithVolume = items.filter((i) => i.validSets > 0);
  const maxSets = Math.max(1, ...itemsWithVolume.map((i) => i.validSets));

  return (
    <Card compact>
      <div className="section-header">
        <div>
          <h2 className="section-title">Volume por exercício</h2>
          <p className="field-hint">
            Exercícios com mais séries válidas no período
          </p>
        </div>
        <Badge variant="neutral">
          {itemsWithVolume.length > 0
            ? `Top ${itemsWithVolume.length}`
            : 'Sem dados'}
        </Badge>
      </div>

      {itemsWithVolume.length === 0 ? (
        <div className="chart-placeholder-frame">
          <Dumbbell size={22} />
          <p className="empty-state-description">
            Nenhuma série válida registrada no período selecionado.
          </p>
        </div>
      ) : (
        <ul className="top-exercises-list">
          {itemsWithVolume.map((item) => {
            const pct = Math.max(8, Math.round((item.validSets / maxSets) * 100));
            return (
              <li key={item.normalizedName}>
                <button
                  type="button"
                  className="top-exercise-row"
                  onClick={() => openExerciseHistory(item.normalizedName)}
                >
                  <div className="top-exercise-header">
                    <span className="top-exercise-name">{item.displayName}</span>
                    <span className="top-exercise-value">
                      {formatValidSetsLabel(item.validSets)}
                      <ChevronRight size={15} aria-hidden="true" />
                    </span>
                  </div>
                  <div className="top-exercise-track" aria-hidden="true">
                    <div
                      className="top-exercise-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

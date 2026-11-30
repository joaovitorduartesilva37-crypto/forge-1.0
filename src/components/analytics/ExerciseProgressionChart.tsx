import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
  computeExerciseProgression,
  type AnalyticsRawDataset,
  type ExerciseAnalyticsOption,
  type ExerciseProgressionPoint,
} from '../../utils/analytics';
import { formatWeightValue } from '../../utils/records';
import { formatValidSetsLabel } from '../../utils/volume';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

type ProgressionMetric = 'maxWeight' | 'bestE1RM' | 'validSets';

interface ExerciseProgressionChartProps {
  dataset: AnalyticsRawDataset;
  options: ExerciseAnalyticsOption[];
}

interface ProgressionTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ExerciseProgressionPoint }>;
  metric: ProgressionMetric;
}

function ProgressionTooltip({
  active,
  payload,
  metric,
}: ProgressionTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">
        {point.dateLabel} • {point.workoutTitle}
      </div>
      {metric === 'maxWeight' ? (
        <div className="chart-tooltip-row">
          <span>Maior carga</span>
          <strong>
            {formatWeightValue(point.maxWeight, point.weightUnit)}
          </strong>
        </div>
      ) : null}
      {metric === 'bestE1RM' ? (
        <div className="chart-tooltip-row">
          <span>e1RM (Epley)</span>
          <strong>{formatWeightValue(point.bestE1RM, point.weightUnit)}</strong>
        </div>
      ) : null}
      <div className="chart-tooltip-row">
        <span>Volume</span>
        <strong>{formatValidSetsLabel(point.validSets)}</strong>
      </div>
    </div>
  );
}

export function ExerciseProgressionChart({
  dataset,
  options,
}: ExerciseProgressionChartProps) {
  const openExerciseHistory = useNavigationStore((s) => s.openExerciseHistory);
  const weightUnit = useSettingsStore((s) => s.settings.weightUnit);

  const [selectedName, setSelectedName] = useState<string>(
    options[0]?.normalizedName ?? ''
  );
  const [metric, setMetric] = useState<ProgressionMetric>('maxWeight');

  useEffect(() => {
    if (options.length === 0) {
      setSelectedName('');
      return;
    }
    const stillExists = options.some((o) => o.normalizedName === selectedName);
    if (!stillExists) {
      setSelectedName(options[0].normalizedName);
    }
  }, [options, selectedName]);

  const points = useMemo(
    () => computeExerciseProgression(dataset, selectedName, weightUnit),
    [dataset, selectedName, weightUnit]
  );

  const chartPoints = useMemo(() => {
    if (metric === 'validSets') return points;
    return points.filter((p) => p[metric] !== null);
  }, [points, metric]);

  const selectedOption = options.find((o) => o.normalizedName === selectedName);

  return (
    <Card>
      <div className="section-header">
        <div>
          <h2 className="section-title">Progressão por exercício</h2>
          <p className="field-hint">
            Evolução por sessão com base nas séries válidas concluídas
          </p>
        </div>
        <Badge variant={options.length > 0 ? 'accent' : 'neutral'}>
          {options.length > 0
            ? `${points.length} ${points.length === 1 ? 'sessão' : 'sessões'}`
            : 'Aguardando'}
        </Badge>
      </div>

      {options.length === 0 ? (
        <div className="chart-placeholder-frame">
          <TrendingUp size={24} />
          <p className="empty-state-description">
            Os gráficos de carga, e1RM e séries válidas por exercício aparecerão
            aqui após concluir seus primeiros treinos.
          </p>
        </div>
      ) : (
        <div className="analytics-stack">
          <div className="progression-controls">
            <div className="field-stack" style={{ flex: 1, minWidth: 0 }}>
              <label htmlFor="analytics-exercise-select" className="field-label">
                Exercício
              </label>
              <select
                id="analytics-exercise-select"
                className="forge-select"
                value={selectedName}
                onChange={(e) => setSelectedName(e.target.value)}
              >
                {options.map((opt) => (
                  <option key={opt.normalizedName} value={opt.normalizedName}>
                    {opt.displayName} ({opt.sessionsCount}{' '}
                    {opt.sessionsCount === 1 ? 'sessão' : 'sessões'})
                  </option>
                ))}
              </select>
            </div>

            <div className="preset-row" role="group" aria-label="Métrica de progressão">
              {(
                [
                  { id: 'maxWeight', label: 'Carga' },
                  { id: 'bestE1RM', label: 'e1RM' },
                  { id: 'validSets', label: 'Séries válidas' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`preset-chip ${metric === m.id ? 'is-selected' : ''}`}
                  onClick={() => setMetric(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {chartPoints.length === 0 ? (
            <div className="chart-placeholder-frame">
              <TrendingUp size={22} />
              <p className="empty-state-description">
                Sem registros de{' '}
                {metric === 'maxWeight'
                  ? 'carga positiva'
                  : 'carga e repetições'}{' '}
                para este exercício. Experimente alternar para{' '}
                <strong>Séries válidas</strong>.
              </p>
            </div>
          ) : (
            <div className="chart-container" aria-label="Gráfico de progressão do exercício">
              <ResponsiveContainer width="100%" height={220}>
                <LineChart
                  data={chartPoints}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="rgba(255, 255, 255, 0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#a1a1aa', fontSize: 11 }}
                    axisLine={{ stroke: 'rgba(255, 255, 255, 0.08)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={metric !== 'validSets'}
                    tick={{ fill: '#71717a', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    content={<ProgressionTooltip metric={metric} />}
                  />
                  <Line
                    type="monotone"
                    dataKey={metric}
                    stroke="#f97316"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#f97316', stroke: '#09090b', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#fb923c', stroke: '#09090b', strokeWidth: 2 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {selectedOption ? (
            <div className="info-row">
              <span className="field-hint">
                Total acumulado:{' '}
                <strong>
                  {formatValidSetsLabel(selectedOption.totalValidSets)}
                </strong>
              </span>
              <Button
                variant="ghost"
                onClick={() =>
                  openExerciseHistory(selectedOption.normalizedName)
                }
                style={{ minHeight: 44, padding: '0 14px', fontSize: '0.8125rem' }}
              >
                Ver histórico completo
                <ArrowRight size={14} />
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}

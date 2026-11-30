import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { WeeklyBucket } from '../../utils/analytics';
import { formatValidSetsLabel } from '../../utils/volume';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface WeeklyVolumeChartProps {
  data: WeeklyBucket[];
  avgValidSetsPerWeek: number;
}

interface VolumeTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: WeeklyBucket }>;
}

function VolumeTooltip({ active, payload }: VolumeTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">Semana de {item.label}</div>
      <div className="chart-tooltip-row">
        <span>Volume</span>
        <strong>{formatValidSetsLabel(item.validSets)}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span>Sessões</span>
        <strong>
          {item.workoutsCount} {item.workoutsCount === 1 ? 'treino' : 'treinos'}
        </strong>
      </div>
    </div>
  );
}

export function WeeklyVolumeChart({
  data,
  avgValidSetsPerWeek,
}: WeeklyVolumeChartProps) {
  const hasAnyData = data.some((d) => d.validSets > 0 || d.workoutsCount > 0);

  return (
    <Card>
      <div className="section-header">
        <div>
          <h2 className="section-title">Volume semanal (séries válidas)</h2>
          <p className="field-hint">
            Contagem de séries válidas concluídas por semana (Seg–Dom)
          </p>
        </div>
        <Badge variant={hasAnyData ? 'accent' : 'neutral'}>
          {hasAnyData ? `Média ${avgValidSetsPerWeek}/sem` : 'Sem dados'}
        </Badge>
      </div>

      {!hasAnyData ? (
        <div className="chart-placeholder-frame">
          <BarChart3 size={24} />
          <p className="empty-state-description">
            Conclua treinos com séries válidas para visualizar a evolução do seu
            volume semanal.
          </p>
        </div>
      ) : (
        <div className="chart-container" aria-label="Gráfico de volume semanal em séries válidas">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={data}
              margin={{ top: 8, right: 6, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                stroke="rgba(255, 255, 255, 0.06)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: '#a1a1aa', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255, 255, 255, 0.08)' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                content={<VolumeTooltip />}
              />
              <Bar
                dataKey="validSets"
                fill="#f97316"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

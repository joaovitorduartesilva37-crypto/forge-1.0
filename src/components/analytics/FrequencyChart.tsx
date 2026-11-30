import { Activity } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  WeekdayDistributionItem,
  WeeklyBucket,
} from '../../utils/analytics';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface FrequencyChartProps {
  weeklyData: WeeklyBucket[];
  weekdayDistribution: WeekdayDistributionItem[];
  avgWorkoutsPerWeek: number;
}

interface FreqTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: WeeklyBucket }>;
}

function FrequencyTooltip({ active, payload }: FreqTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">Semana de {item.label}</div>
      <div className="chart-tooltip-row">
        <span>Frequência</span>
        <strong>
          {item.workoutsCount} {item.workoutsCount === 1 ? 'treino' : 'treinos'}
        </strong>
      </div>
    </div>
  );
}

export function FrequencyChart({
  weeklyData,
  weekdayDistribution,
  avgWorkoutsPerWeek,
}: FrequencyChartProps) {
  const hasAny = weeklyData.some((d) => d.workoutsCount > 0);
  const maxWeekday = Math.max(
    1,
    ...weekdayDistribution.map((d) => d.workoutsCount)
  );

  return (
    <Card compact>
      <div className="section-header">
        <div>
          <h2 className="section-title">Frequência de treino</h2>
          <p className="field-hint">Sessões concluídas por semana e dia</p>
        </div>
        <Badge variant={hasAny ? 'neutral' : 'neutral'}>
          {hasAny ? `${avgWorkoutsPerWeek}/sem` : 'Aguardando'}
        </Badge>
      </div>

      {!hasAny ? (
        <div className="chart-placeholder-frame">
          <Activity size={22} />
          <p className="empty-state-description">
            Sem sessões concluídas no período para calcular frequência.
          </p>
        </div>
      ) : (
        <div className="analytics-stack">
          <div className="chart-container chart-container--sm">
            <ResponsiveContainer width="100%" height={165}>
              <BarChart
                data={weeklyData}
                margin={{ top: 6, right: 4, left: -24, bottom: 0 }}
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
                  content={<FrequencyTooltip />}
                />
                <Bar
                  dataKey="workoutsCount"
                  fill="#fb923c"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="weekday-bars" aria-label="Distribuição por dia da semana">
            {weekdayDistribution.map((day) => {
              const pct = Math.round((day.workoutsCount / maxWeekday) * 100);
              return (
                <div key={day.dayIndex} className="weekday-bar-col">
                  <span className="weekday-bar-count">
                    {day.workoutsCount > 0 ? day.workoutsCount : ''}
                  </span>
                  <div className="weekday-bar-track">
                    <div
                      className={`weekday-bar-fill ${
                        day.workoutsCount > 0 ? 'is-active' : ''
                      }`}
                      style={{ height: `${day.workoutsCount > 0 ? Math.max(18, pct) : 6}%` }}
                    />
                  </div>
                  <span className="weekday-bar-label">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

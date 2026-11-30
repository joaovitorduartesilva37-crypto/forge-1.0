import {
  BarChart3,
  Clock,
  Dumbbell,
  Home,
  Layers,
  type LucideIcon,
} from 'lucide-react';
import type { PrimaryTab } from '../../types/navigation';

export interface NavItemConfig {
  id: PrimaryTab;
  label: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'workout', label: 'Treino', icon: Dumbbell },
  { id: 'routines', label: 'Rotinas', icon: Layers },
  { id: 'history', label: 'Histórico', icon: Clock },
  { id: 'analytics', label: 'Análises', icon: BarChart3 },
];

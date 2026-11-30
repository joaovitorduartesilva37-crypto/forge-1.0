import type { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  variant?: 'neutral' | 'accent' | 'success';
}

export function Badge({ children, variant = 'neutral' }: BadgeProps) {
  return <span className={`forge-badge forge-badge--${variant}`}>{children}</span>;
}

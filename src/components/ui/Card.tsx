import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  variant?: 'default' | 'accent';
  compact?: boolean;
  className?: string;
}

export function Card({
  children,
  variant = 'default',
  compact = false,
  className = '',
}: CardProps) {
  const classes = [
    'forge-card',
    variant === 'accent' ? 'forge-card--accent' : '',
    compact ? 'forge-card--compact' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return <section className={classes}>{children}</section>;
}

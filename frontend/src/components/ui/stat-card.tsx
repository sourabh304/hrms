'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { AnimatedValue, Spotlight } from '@/components/fx';
import { cn } from '@/lib/utils';

const TONES = {
  primary: 'bg-primary-soft text-primary-soft-foreground',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'primary',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <Spotlight className="h-full">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="tabular mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
            <AnimatedValue value={value} />
          </p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {Icon && (
          <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', t)}>
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
    </Spotlight>
  );
}

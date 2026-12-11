'use client';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useBalances } from '../api';

export function BalanceCards({ compact }: { compact?: boolean }) {
  const { data, isLoading, isError } = useBalances();
  if (isLoading) return <Skeleton className="h-28" />;
  const balances = (data ?? []).filter((b) => b.leaveType.isPaid && (!compact || b.allocated + b.carriedForward > 0));
  const shown = compact ? balances.slice(0, 4) : balances;
  if (!shown.length) {
    return <p className="py-4 text-sm text-muted-foreground">{isError ? 'Leave balances could not be loaded.' : 'No paid leave balances for this year.'}</p>;
  }

  return (
    <div className={compact ? 'grid grid-cols-2 gap-x-5 gap-y-4' : 'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5'}>
      {shown.map((b) => {
        const total = b.allocated + b.carriedForward;
        const pct = total ? Math.min(100, Math.max(0, (b.available / total) * 100)) : 0;
        const Surface = compact ? 'div' : Card;
        return (
          <Surface key={b.id} className={compact ? 'min-w-0' : 'min-w-0 p-4'}>
            <div className="flex items-center gap-2">
              <p className="text-xs leading-5 font-medium text-muted-foreground">{b.leaveType.name}</p>
            </div>
            <p className="tabular mt-1 text-2xl font-semibold tracking-tight">
              {b.available}
              <span className="ml-1 text-sm font-normal text-muted-foreground">/ {total} days</span>
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-200" style={{ width: `${pct}%`, background: b.leaveType.color }} />
            </div>
            {!compact && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {b.used} used · {b.pending} pending{b.carriedForward ? ` · ${b.carriedForward} carried` : ''}
              </p>
            )}
          </Surface>
        );
      })}
    </div>
  );
}

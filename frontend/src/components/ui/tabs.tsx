'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  value: string;
  label: ReactNode;
  count?: number;
  hidden?: boolean;
}

export function Tabs({ tabs, value, onChange, className }: { tabs: TabItem[]; value: string; onChange: (value: string) => void; className?: string }) {
  const indicatorId = useId();
  const reducedMotion = useReducedMotion();
  const visibleTabs = tabs.filter((tab) => !tab.hidden);
  const selectedIndex = Math.max(0, visibleTabs.findIndex((tab) => tab.value === value));

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = visibleTabs.length - 1;
    const destinations: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
    onChange(visibleTabs[next].value);
  }

  return (
    <motion.div layoutScroll className={cn('scrollbar-thin flex gap-1.5 pb-2 overflow-x-auto overscroll-x-contain border-b border-border', className)} role="tablist">
      {visibleTabs.map((t, index) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={index === selectedIndex ? 0 : -1}
            onKeyDown={(event) => navigate(event, index)}
            onClick={() => onChange(t.value)}
            className={cn(
              'relative flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap focus-visible:-outline-offset-2 motion-safe:transition-colors',
              active ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-card/65 text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn('rounded px-1.5 py-px text-[11px] tabular-nums', active ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-muted text-muted-foreground')}>
                {t.count}
              </span>
            )}
            {active && (
              <motion.span
                aria-hidden="true"
                layoutId={reducedMotion ? undefined : indicatorId}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-current/20"
              />
            )}
          </button>
        );
      })}
    </motion.div>
  );
}

/** Pill-style segmented control for filters. */
export function Segmented({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-2xl border border-border bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'cursor-pointer rounded-full px-3 py-1 text-xs leading-5 font-medium motion-safe:transition-colors',
            o.value === value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

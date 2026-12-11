import type { HTMLAttributes, ReactNode } from 'react';
import CountUp from '@/components/reactbits/CountUp';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function Spotlight(props: HTMLAttributes<HTMLDivElement>) {
  return <Card {...props} />;
}

const NUMERIC = /^(\D*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/;

/**
 * Renders a stat value, counting up to it when it is a number or a string such as "4.5%", "$232.9K" or "12 yrs".
 * Anything else is rendered unchanged.
 */
export function AnimatedValue({ value }: { value: ReactNode }) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return <CountUp to={value} duration={0.35} separator="," decimals={Number.isInteger(value) ? 0 : 1} />;
  }
  if (typeof value === 'string') {
    const m = NUMERIC.exec(value.trim());
    if (m) {
      const [, prefix, num, suffix] = m;
      const n = Number(num.replace(/,/g, ''));
      const decimals = num.includes('.') ? num.split('.')[1].length : 0;
      if (Number.isFinite(n)) {
        return <CountUp to={n} prefix={prefix} suffix={suffix} separator={num.includes(',') || n >= 1000 ? ',' : ''} decimals={decimals} duration={0.35} />;
      }
    }
  }
  return <>{value}</>;
}

export function RevealText({ text, className }: { text: string; className?: string; delay?: number }) {
  return <span className={className}>{text}</span>;
}

export function BrandText({ children, className }: { children: ReactNode; className?: string; speed?: number }) {
  return <span className={className}>{children}</span>;
}

export function Shimmer({ children, className, onDark }: { children: ReactNode; className?: string; onDark?: boolean }) {
  return <span className={cn(onDark ? 'text-sidebar-muted' : 'text-muted-foreground', className)}>{children}</span>;
}

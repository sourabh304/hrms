import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const variants = {
  primary: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover active:shadow-none',
  secondary: 'bg-primary-soft text-primary-soft-foreground hover:bg-primary/15',
  outline: 'border border-input bg-card/75 text-foreground shadow-xs hover:border-muted-foreground/60 hover:bg-muted active:shadow-none',
  ghost: 'text-foreground hover:bg-muted',
  danger: 'bg-danger text-white shadow-xs hover:bg-danger/90 dark:text-slate-950',
  success: 'bg-success text-white shadow-xs hover:bg-success/90 dark:text-slate-950',
  link: 'text-primary hover:underline px-0 h-auto',
} as const;

const sizes = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
  icon: 'h-9 w-9',
  'icon-sm': 'h-7 w-7',
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
}

const base =
  'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-[background-color,border-color,color,box-shadow,translate] motion-safe:duration-150 motion-safe:ease-out motion-safe:active:translate-y-px disabled:pointer-events-none disabled:opacity-50';

/** Navigation styled as a button (renders a single <a>, never <a><button>). */
export function LinkButton({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof variants; size?: keyof typeof sizes }) {
  return <Link className={cn(base, 'gap-2', variants[variant], sizes[size], className)} {...props} />;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

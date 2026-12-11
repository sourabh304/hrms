import Image from 'next/image';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/segueit-logo.png"
      alt="SegueIT"
      loading="eager"
      width={989}
      height={258}
      unoptimized
      className={cn('h-auto w-24 shrink-0 object-contain', className)}
    />
  );
}

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <LogoMark className="w-28" />
      <span className={cn('border-l pl-3 text-xs font-medium tracking-wide', inverted ? 'border-sidebar-border text-sidebar-foreground' : 'border-input text-muted-foreground')}>HRMS</span>
    </div>
  );
}

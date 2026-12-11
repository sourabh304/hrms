'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/features/auth/api';
import { useInboxCount } from '@/features/workflow/api';
import { cn } from '@/lib/utils';
import { visibleNavigation } from './nav-config';

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAccess();
  const { data: inbox } = useInboxCount();
  const sections = visibleNavigation(user?.permissions ?? []);

  return (
    <aside className="workspace-sidebar glass-panel relative flex h-full w-64 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="relative flex h-16 shrink-0 items-center border-b border-sidebar-border px-5">
        <Link href="/dashboard" onClick={onNavigate}>
          <Logo inverted />
        </Link>
        {onNavigate && (
          <Button variant="ghost" size="icon-sm" className="ml-auto text-sidebar-muted hover:bg-sidebar-active" onClick={onNavigate} aria-label="Close navigation">
            <X className="size-4" />
          </Button>
        )}
      </div>

      <nav className="scrollbar-thin relative min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-5" aria-label="Main">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-sidebar-muted uppercase">{section.title}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const count = item.badge === 'inbox' ? (inbox?.count ?? 0) : 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex min-h-9 items-center gap-3 rounded-full px-3 py-2 text-[13px] leading-5 font-medium motion-safe:transition-colors',
                        active ? 'bg-primary-soft font-semibold text-primary-soft-foreground dark:bg-primary dark:text-primary-foreground' : 'hover:bg-sidebar-active/60',
                      )}
                    >
                      <item.icon aria-hidden className={cn('relative h-4 w-4 shrink-0 motion-safe:transition-colors', active ? 'text-current' : 'text-sidebar-muted group-hover:text-sidebar-foreground')} />
                      <span className="relative flex-1 truncate">{item.label}</span>
                      {count > 0 && (
                        <span className="relative rounded-full bg-sidebar-foreground px-1.5 py-px text-[10px] font-semibold text-sidebar tabular">{count}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="relative flex items-center justify-between gap-2 border-t border-sidebar-border px-5 py-3 text-[11px] text-sidebar-muted">
        <span className="truncate" title={user?.workspace.name}>{user?.workspace.name ?? 'Segue HRMS'}</span>
        <span className="shrink-0 rounded border border-sidebar-border px-1.5 py-px">v1.1</span>
      </div>
    </aside>
  );
}

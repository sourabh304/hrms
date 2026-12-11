'use client';

import { AlertTriangle, Building2, ChevronDown, History, LayoutDashboard, LogOut, Moon, ShieldCheck, Sun, UserCog } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogoMark } from '@/components/brand';
import { Shimmer } from '@/components/fx';
import { useTheme } from '@/components/theme';
import { Button } from '@/components/ui/button';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { Avatar } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { useRootLogout, useRootSession } from '../api';

const NAV = [
  { href: '/platform', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/platform/workspaces', label: 'Workspaces', icon: Building2 },
  { href: '/platform/activity', label: 'Activity', icon: History },
  { href: '/platform/account', label: 'Account', icon: UserCog },
];

/** Layout of the root console: a dark top bar with its own navigation, separate from workspaces. */
export function PlatformShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: root, isLoading, error } = useRootSession();
  const logout = useRootLogout();
  const { theme, toggle } = useTheme();

  if (isLoading || (!root && !error)) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <LogoMark className="w-28" />
        <Shimmer className="text-sm font-medium">Loading platform console…</Shimmer>
      </div>
    );
  }
  if (!root) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-center">
        <AlertTriangle className="h-8 w-8 text-warning" />
        <p className="text-sm text-muted-foreground">Your platform session has ended.</p>
        <Button onClick={() => window.location.replace('/login?next=/platform')}>Sign in again</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-30 border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 md:px-8">
          <Link href="/platform" className="flex items-center gap-3">
            <LogoMark className="w-24" />
            <span className="hidden items-center gap-1.5 border-l border-sidebar-border pl-3 text-xs font-semibold tracking-wide sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" /> PLATFORM CONSOLE
            </span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Platform">
            {NAV.map((n) => {
              const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined}
                  className={cn('inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium motion-safe:transition-colors', active ? 'bg-primary text-primary-foreground' : 'text-sidebar-muted hover:bg-sidebar-active/60 hover:text-sidebar-foreground')}>
                  <n.icon className="h-4 w-4" /> {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" className="text-sidebar-foreground hover:bg-sidebar-active" onClick={toggle} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </Button>
            <Dropdown
              trigger={({ toggle: open, open: isOpen }) => (
                <button onClick={open} aria-expanded={isOpen} aria-label="Account menu" className="flex cursor-pointer items-center gap-2 rounded-md p-1 hover:bg-sidebar-active/60 sm:px-2">
                  <Avatar name={root.name} size="sm" />
                  <span className="hidden max-w-48 text-left leading-tight lg:block">
                    <span className="block truncate text-sm font-medium">{root.name}</span>
                    <span className="block truncate text-[11px] text-sidebar-muted">{root.email}</span>
                  </span>
                  <ChevronDown className="hidden size-3.5 lg:block" />
                </button>
              )}
            >
              {(close) => (
                <div className="py-1">
                  <div className="border-b border-border px-3.5 py-2.5">
                    <p className="text-sm font-medium">{root.name}</p>
                    <p className="text-xs text-muted-foreground">{root.email}</p>
                    <span className="mt-2 inline-block rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-medium text-primary-soft-foreground">Root account</span>
                  </div>
                  <DropdownItem onClick={() => { close(); router.push('/platform/account'); }}><UserCog className="h-4 w-4" /> Account &amp; security</DropdownItem>
                  <DropdownItem danger onClick={() => logout.mutate()}><LogOut className="h-4 w-4" /> Sign out</DropdownItem>
                </div>
              )}
            </Dropdown>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden" aria-label="Platform (mobile)">
          {NAV.map((n) => {
            const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium', active ? 'bg-primary text-primary-foreground' : 'text-sidebar-muted')}>
                <n.icon className="h-3.5 w-3.5" /> {n.label}
              </Link>
            );
          })}
        </nav>
      </header>
      {root.mustChangePassword && !pathname.startsWith('/platform/account') && (
        <div className="flex items-center gap-2 border-b border-warning/30 bg-warning-soft px-6 py-2 text-sm text-warning">
          <AlertTriangle className="h-4 w-4" /> You are using a temporary root password.
          <Link href="/platform/account" className="font-medium underline">Change it now</Link>
        </div>
      )}
      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  );
}

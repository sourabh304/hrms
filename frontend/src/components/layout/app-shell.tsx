'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { LogoMark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Shimmer } from '@/components/fx';
import { useSession } from '@/features/auth/api';
import { CommandPalette } from './command-palette';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { WorkspaceDialog } from './workspace-dialog';

export function AppShell({ children }: { children: ReactNode }) {
  const { data: user, isLoading, error, refetch } = useSession();
  const [mobileNav, setMobileNav] = useState(false);
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (document.querySelector('[aria-modal="true"]') && !document.querySelector('dialog[open]')) return;
        e.preventDefault();
        setMobileNav(false);
        setPalette((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!mobileNav) return;
    const desktop = window.matchMedia('(min-width: 48rem)');
    const closeOnDesktop = () => { if (desktop.matches) setMobileNav(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [mobileNav]);

  if (isLoading || (!user && !error)) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <div className="relative">
          <LogoMark className="relative w-28" />
        </div>
        <Shimmer className="text-sm font-medium">Loading your workspace…</Shimmer>
      </div>
    );
  }
  if (error || !user) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-center">
        <AlertTriangle className="h-8 w-8 text-warning" />
        <p className="text-sm text-muted-foreground">We couldn&apos;t load your session.</p>
        <Button variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <div className="no-print fixed inset-y-0 left-0 z-40 hidden md:block">
        <Sidebar />
      </div>
      {mobileNav && (
        <WorkspaceDialog label="Main navigation" onClose={() => setMobileNav(false)}>
          <div className="h-full w-fit motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:starting:-translate-x-full">
            <Sidebar onNavigate={() => setMobileNav(false)} />
          </div>
        </WorkspaceDialog>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col md:pl-64 print:pl-0">
        <Topbar onMenu={() => setMobileNav(true)} onSearch={() => setPalette(true)} />
        {user.mustChangePassword && (
          <div className="flex items-center gap-2 border-b border-warning/30 bg-warning-soft px-6 py-2 text-sm text-warning">
            <AlertTriangle className="h-4 w-4" /> You are using a temporary password.
            <Link href="/profile?tab=security" className="font-medium underline">
              Change it now
            </Link>
          </div>
        )}
        <main className="relative mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
    </div>
  );
}

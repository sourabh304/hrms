'use client';

import { Activity, AlertTriangle, Building2, CheckCircle2, Inbox, LifeBuoy, Plus, TrendingUp, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BarList, ColumnChart, TrendChart } from '@/components/charts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState, Skeleton, StatCard } from '@/components/ui/misc';
import { humanize, timeAgo } from '@/lib/utils';
import { ACTION_LABELS, monthLabel, useOverview, useRootSession, type PlatformActivity } from '../api';
import { CreateWorkspaceModal } from './create-workspace-modal';
import { WorkspaceAvatar, WorkspaceTable } from './workspace-table';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export function ActivityFeed({ items }: { items: PlatformActivity[] }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">No activity yet.</p>;
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {items.map((a) => (
        <li key={a.id} className="relative">
          <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
          <p className="text-sm"><span className="font-medium">{ACTION_LABELS[a.action] ?? humanize(a.action)}</span>{a.workspaceName && <> · {a.workspaceId ? <Link className="text-primary hover:underline" href={`/platform/workspaces/${a.workspaceId}`}>{a.workspaceName}</Link> : a.workspaceName}</>}</p>
          <p className="text-xs text-muted-foreground">{a.actorEmail} · {timeAgo(a.createdAt)}</p>
        </li>
      ))}
    </ol>
  );
}

export function PlatformOverview() {
  const { data, isLoading } = useOverview();
  const { data: root } = useRootSession();
  const [creating, setCreating] = useState(false);

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  const t = data.totals;
  const growth = data.workspaceGrowth.map((g) => ({ ...g, label: monthLabel(g.month) }));
  const hiring = data.hiring.map((h) => ({ ...h, label: monthLabel(h.month) }));
  const byHeadcount = [...data.workspaces].filter((w) => w.stats).sort((a, b) => (b.stats!.employees - a.stats!.employees)).slice(0, 6).map((w) => ({ name: w.name, value: w.stats!.employees }));
  const attention = data.workspaces.flatMap((w) => {
    const items: { id: string; name: string; text: string; tone: 'danger' | 'warning' | 'info' }[] = [];
    if (!w.stats) items.push({ id: w.id, name: w.name, text: 'Database unreachable', tone: 'danger' });
    if (w.status === 'SUSPENDED') items.push({ id: w.id, name: w.name, text: 'Suspended — users cannot sign in', tone: 'warning' });
    if (w.stats && w.seatLimit && w.stats.employees / w.seatLimit >= 0.9) items.push({ id: w.id, name: w.name, text: `Near employee limit (${w.stats.employees}/${w.seatLimit})`, tone: 'warning' });
    if (w.stats && !w.stats.lastActivityAt) items.push({ id: w.id, name: w.name, text: 'Admin has not signed in yet', tone: 'info' });
    return items;
  });

  return (
    <>
      <div className="relative mb-6 overflow-hidden rounded-2xl bg-sidebar px-6 py-7 text-sidebar-foreground md:px-8">
        <div className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-primary/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-info/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-sidebar-muted">{greeting()}, {root?.name ?? 'admin'}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">Platform overview</h1>
            <p className="mt-2 max-w-xl text-sm text-sidebar-muted">
              {t.workspaces ? <>You manage <strong className="text-sidebar-foreground">{t.workspaces}</strong> workspace{t.workspaces === 1 ? '' : 's'} with <strong className="text-sidebar-foreground">{t.employees}</strong> employees in total.</> : 'Create your first workspace to onboard an organization.'}
            </p>
          </div>
          <Button size="lg" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New workspace</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Workspaces" value={t.workspaces} icon={Building2} hint={`${t.active} active · ${t.suspended} suspended`} />
        <StatCard label="Employees" value={t.employees} icon={Users} tone="info" hint={`+${t.joinersLast30} joined · ${t.exitsLast30} left in 30 days`} />
        <StatCard label="Active user accounts" value={t.activeUsers} icon={CheckCircle2} tone="success" hint={`${t.users} accounts in total`} />
        <StatCard label="New workspaces this month" value={t.newThisMonth} icon={TrendingUp} tone="primary" hint="Since the 1st of the month" />
        <StatCard label="Pending approvals" value={t.pendingApprovals} icon={Inbox} tone="warning" hint="Across all workspaces" />
        <StatCard label="Open helpdesk tickets" value={t.openTickets} icon={LifeBuoy} tone="info" hint="Across all workspaces" />
        <StatCard label="Joiners (30 days)" value={t.joinersLast30} icon={UserPlus} tone="success" hint="New employees added" />
        <StatCard label="Needs attention" value={attention.length} icon={AlertTriangle} tone={attention.some((a) => a.tone === 'danger') ? 'danger' : 'warning'} hint={t.unhealthy ? `${t.unhealthy} unreachable` : 'All databases healthy'} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Workspace growth" description="Total workspaces over the last 12 months" />
          <CardContent><TrendChart data={growth} xKey="label" yKey="total" name="Workspaces" height={240} /></CardContent>
        </Card>
        <Card>
          <CardHeader title="Hiring across workspaces" description="Employees joined per month, all workspaces" />
          <CardContent><ColumnChart data={hiring} xKey="label" series={[{ key: 'joiners', name: 'Joiners' }]} height={240} /></CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Largest workspaces" description="By active employees" />
          <CardContent>{byHeadcount.length ? <BarList items={byHeadcount} /> : <p className="text-sm text-muted-foreground">No data yet.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader title="Plans & industries" />
          <CardContent className="space-y-5">
            <BarList items={data.byPlan.map((p) => ({ ...p, name: humanize(p.name) }))} />
            <div className="border-t border-border pt-4"><BarList items={data.byIndustry.slice(0, 5)} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Needs attention" description="Workspaces that may need action" />
          <CardContent>
            {attention.length ? (
              <ul className="space-y-2">
                {attention.slice(0, 8).map((a, i) => (
                  <li key={`${a.id}-${i}`}>
                    <Link href={`/platform/workspaces/${a.id}`} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 hover:bg-muted">
                      <WorkspaceAvatar name={a.name} className="h-7 w-7 text-[10px]" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a.name}</span><span className="block truncate text-xs text-muted-foreground">{a.text}</span></span>
                      <Badge variant={a.tone} dot>{a.tone === 'danger' ? 'Critical' : a.tone === 'warning' ? 'Warning' : 'Info'}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground"><CheckCircle2 className="h-8 w-8 text-success" /> Everything looks healthy.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Workspaces" description="Most recently created" action={<Link href="/platform/workspaces" className="text-xs font-medium text-primary hover:underline">View all</Link>} />
          {data.workspaces.length ? <WorkspaceTable workspaces={data.workspaces.slice(0, 8)} /> : (
            <EmptyState icon={Building2} title="No workspaces yet" description="A workspace is one organization: its people, payroll, leave and settings, fully isolated from the others." action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Create the first workspace</Button>} />
          )}
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Recent activity</span>} action={<Link href="/platform/activity" className="text-xs font-medium text-primary hover:underline">All</Link>} />
          <CardContent><ActivityFeed items={data.recentActivity} /></CardContent>
        </Card>
      </div>

      <CreateWorkspaceModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

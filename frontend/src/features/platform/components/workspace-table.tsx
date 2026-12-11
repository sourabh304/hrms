'use client';

import { ArrowUpRight, LogIn } from 'lucide-react';
import Link from 'next/link';
import { StatusBadge, Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/misc';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { humanize, timeAgo } from '@/lib/utils';
import { useEnterWorkspace, type Workspace } from '../api';

export function WorkspaceAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  let hue = 0;
  for (const ch of name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white ${className ?? ''}`} style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 40) % 360} 70% 35%))` }} aria-hidden>
      {initials}
    </span>
  );
}

export function SeatUsage({ used, limit }: { used: number; limit: number | null }) {
  if (!limit) return <span className="text-xs text-muted-foreground">{used} · unlimited</span>;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="w-28">
      <div className="mb-1 flex justify-between text-[11px]"><span className="tabular">{used}/{limit}</span><span className="text-muted-foreground">{pct}%</span></div>
      <Progress value={pct} tone={pct >= 90 ? 'danger' : pct >= 75 ? 'warning' : 'primary'} />
    </div>
  );
}

export function WorkspaceTable({ workspaces }: { workspaces: Workspace[] }) {
  const enter = useEnterWorkspace();
  return (
    <Table>
      <THead>
        <tr><TH>Workspace</TH><TH>Status</TH><TH>Plan</TH><TH className="text-right">Employees</TH><TH>Seats</TH><TH className="text-right">Users</TH><TH>Last activity</TH><TH /></tr>
      </THead>
      <TBody>
        {workspaces.map((w) => (
          <TR key={w.id}>
            <TD>
              <Link href={`/platform/workspaces/${w.id}`} className="group flex items-center gap-3">
                <WorkspaceAvatar name={w.name} />
                <span className="min-w-0">
                  <span className="block truncate font-medium group-hover:text-primary">{w.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{w.slug}{w.industry ? ` · ${w.industry}` : ''}</span>
                </span>
              </Link>
            </TD>
            <TD>{w.stats ? <StatusBadge status={w.status} /> : <Badge variant="danger" dot>Unreachable</Badge>}</TD>
            <TD><Badge variant={w.plan === 'ENTERPRISE' ? 'primary' : w.plan === 'GROWTH' ? 'info' : 'neutral'}>{humanize(w.plan)}</Badge></TD>
            <TD className="tabular text-right font-medium">{w.stats?.employees ?? '—'}</TD>
            <TD><SeatUsage used={w.stats?.employees ?? 0} limit={w.seatLimit} /></TD>
            <TD className="tabular text-right">{w.stats ? `${w.stats.activeUsers}` : '—'}</TD>
            <TD className="text-muted-foreground">{w.stats?.lastActivityAt ? timeAgo(w.stats.lastActivityAt) : 'No activity yet'}</TD>
            <TD className="text-right whitespace-nowrap">
              <Button size="sm" variant="ghost" loading={enter.isPending && enter.variables === w.id} onClick={() => enter.mutate(w.id)} title="Open as super admin (support access)"><LogIn className="h-3.5 w-3.5" /> Open</Button>
              <Link href={`/platform/workspaces/${w.id}`} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium hover:bg-muted">Manage <ArrowUpRight className="h-3.5 w-3.5" /></Link>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

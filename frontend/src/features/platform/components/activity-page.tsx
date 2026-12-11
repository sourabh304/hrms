'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/form-controls';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/misc';
import { Pagination, Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { formatDateTime, humanize } from '@/lib/utils';
import Link from 'next/link';
import { ACTION_LABELS, useActivity, useWorkspaces } from '../api';

export function ActivityPage() {
  const [page, setPage] = useState(1);
  const [workspaceId, setWorkspaceId] = useState('');
  const [action, setAction] = useState('');
  const { data: workspaces = [] } = useWorkspaces();
  const { data, isLoading } = useActivity({ page, workspaceId: workspaceId || undefined, action: action || undefined });
  return (
    <>
      <PageHeader title="Platform activity" description="Everything done with the root account: sign-ins, workspace changes and support access." />
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-border p-3">
          <Select className="w-56" placeholder="All workspaces" value={workspaceId} onChange={(e) => { setWorkspaceId(e.target.value); setPage(1); }} options={workspaces.map((w) => ({ value: w.id, label: w.name }))} />
          <Select className="w-56" placeholder="All actions" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} options={Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }))} />
        </div>
        <Table>
          <THead><tr><TH>When</TH><TH>Action</TH><TH>Workspace</TH><TH>By</TH><TH>Details</TH><TH>IP</TH></tr></THead>
          <TBody>
            {isLoading && <tr><TD colSpan={6}><Skeleton className="h-24" /></TD></tr>}
            {data?.data.map((a) => (
              <TR key={a.id}>
                <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(a.createdAt)}</TD>
                <TD><Badge variant={a.action.includes('DELETED') || a.action.includes('SUSPENDED') ? 'danger' : a.action === 'SUPPORT_ACCESS' ? 'info' : 'primary'}>{ACTION_LABELS[a.action] ?? humanize(a.action)}</Badge></TD>
                <TD>{a.workspaceName ? (a.workspaceId && workspaces.some((w) => w.id === a.workspaceId) ? <Link className="text-primary hover:underline" href={`/platform/workspaces/${a.workspaceId}`}>{a.workspaceName}</Link> : a.workspaceName) : '—'}</TD>
                <TD className="text-muted-foreground">{a.actorEmail}</TD>
                <TD className="max-w-72 truncate font-mono text-[11px] text-muted-foreground">{a.details ? Object.entries(a.details).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`).join(' · ') : ''}</TD>
                <TD className="text-muted-foreground">{a.ip ?? '—'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        {data && !data.data.length && <EmptyState title="No activity" />}
        {data && <Pagination page={page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={setPage} />}
      </Card>
    </>
  );
}

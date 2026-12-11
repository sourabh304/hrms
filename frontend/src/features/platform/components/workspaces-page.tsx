'use client';

import { Building2, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form-controls';
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/misc';
import { humanize } from '@/lib/utils';
import { PLANS, useWorkspaces } from '../api';
import { CreateWorkspaceModal } from './create-workspace-modal';
import { WorkspaceTable } from './workspace-table';

export function WorkspacesPage() {
  const { data = [], isLoading } = useWorkspaces();
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [sort, setSort] = useState('created');
  const rows = data
    .filter((w) => `${w.name} ${w.slug} ${w.industry ?? ''} ${w.country ?? ''} ${w.contactEmail ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .filter((w) => !status || w.status === status)
    .filter((w) => !plan || w.plan === plan)
    .sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'employees' ? (b.stats?.employees ?? 0) - (a.stats?.employees ?? 0)
          : sort === 'activity' ? (b.stats?.lastActivityAt ?? '').localeCompare(a.stats?.lastActivityAt ?? '')
            : b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeader title="Workspaces" description="Every organization on the platform. Each has its own isolated database." actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New workspace</Button>} />
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-border p-3">
          <div className="relative w-72"><Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search name, address, industry, contact" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Select className="w-40" placeholder="All statuses" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }]} />
          <Select className="w-40" placeholder="All plans" value={plan} onChange={(e) => setPlan(e.target.value)} options={PLANS.map((p) => ({ value: p, label: humanize(p) }))} />
          <Select className="ml-auto w-48" value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: 'created', label: 'Newest first' }, { value: 'name', label: 'Name A–Z' }, { value: 'employees', label: 'Most employees' }, { value: 'activity', label: 'Recently active' }]} aria-label="Sort" />
        </div>
        {isLoading ? <Skeleton className="m-4 h-40" /> : rows.length ? <WorkspaceTable workspaces={rows} /> : (
          <EmptyState icon={Building2} title={data.length ? 'No workspaces match your filters' : 'No workspaces yet'} action={!data.length ? <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New workspace</Button> : undefined} />
        )}
        <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{rows.length} of {data.length} workspaces</p>
      </Card>
      <CreateWorkspaceModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

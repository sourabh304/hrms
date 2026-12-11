'use client';

import { ArrowLeft, Ban, Building2, CheckCircle2, Copy, ExternalLink, Inbox, KeyRound, LifeBuoy, LogIn, Plus, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { BarList, ColumnChart } from '@/components/charts';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { EmptyState, KeyValue, PersonCell, Skeleton, StatCard } from '@/components/ui/misc';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { errorMessage, formatDate, humanize, timeAgo } from '@/lib/utils';
import {
  monthLabel,
  PLANS,
  useAddAdmin,
  useDeleteWorkspace,
  useEnterWorkspace,
  useResetAdmin,
  useSetWorkspaceStatus,
  useUpdateWorkspace,
  useWorkspace,
  type WorkspaceDetail,
} from '../api';
import { ActivityFeed } from './overview';
import { SeatUsage, WorkspaceAvatar } from './workspace-table';

function CredentialsModal({ creds, onClose }: { creds: { email: string; password: string } | null; onClose: () => void }) {
  return (
    <Modal open={!!creds} onClose={onClose} title="Temporary password" description={`Share securely with ${creds?.email}. They must change it at next sign-in.`}>
      <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3 font-mono text-sm">
        {creds?.password}
        <Button size="icon-sm" variant="ghost" aria-label="Copy" onClick={() => { navigator.clipboard.writeText(creds?.password ?? ''); toast.success('Copied'); }}><Copy className="h-4 w-4" /></Button>
      </div>
    </Modal>
  );
}

function SettingsCard({ ws }: { ws: WorkspaceDetail }) {
  const update = useUpdateWorkspace();
  const [f, setF] = useState({ name: ws.name, plan: ws.plan as string, seatLimit: ws.seatLimit ? String(ws.seatLimit) : '', industry: ws.industry ?? '', country: ws.country ?? '', contactName: ws.contactName ?? '', contactEmail: ws.contactEmail ?? '', notes: ws.notes ?? '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Card>
      <CardHeader title="Workspace details" description="Plan, limits and contacts. Company settings (currency, holidays…) are managed inside the workspace." />
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Plan"><Select value={f.plan} onChange={set('plan')} options={PLANS.map((p) => ({ value: p, label: humanize(p) }))} /></Field>
        <Field label="Employee limit" hint="Empty = unlimited"><Input type="number" min={1} value={f.seatLimit} onChange={set('seatLimit')} placeholder="Unlimited" /></Field>
        <Field label="Industry"><Input value={f.industry} onChange={set('industry')} /></Field>
        <Field label="Country"><Input value={f.country} onChange={set('country')} /></Field>
        <Field label="Contact name"><Input value={f.contactName} onChange={set('contactName')} /></Field>
        <Field label="Contact email" className="sm:col-span-2"><Input type="email" value={f.contactEmail} onChange={set('contactEmail')} /></Field>
        <Field label="Internal notes" className="sm:col-span-2"><Textarea rows={3} value={f.notes} onChange={set('notes')} /></Field>
      </CardContent>
      <CardFooter>
        <Button loading={update.isPending} disabled={f.name.trim().length < 2} onClick={async () => {
          try {
            await update.mutateAsync({ id: ws.id, name: f.name.trim(), plan: f.plan as WorkspaceDetail['plan'], seatLimit: f.seatLimit ? Number(f.seatLimit) : null, industry: f.industry || null, country: f.country || null, contactName: f.contactName || null, contactEmail: f.contactEmail || null, notes: f.notes || null });
            toast.success('Workspace updated');
          } catch (e) { toast.error(errorMessage(e)); }
        }}>Save changes</Button>
      </CardFooter>
    </Card>
  );
}

function AdminsCard({ ws }: { ws: WorkspaceDetail }) {
  const reset = useResetAdmin();
  const add = useAddAdmin();
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ firstName: '', lastName: '', email: '' });
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Super admins</span>} description="People who manage this workspace, including its custom roles." action={<Button size="sm" variant="outline" onClick={() => setAdding(true)}><UserPlus className="h-3.5 w-3.5" /> Add admin</Button>} />
      <Table>
        <THead><tr><TH>Admin</TH><TH>Last sign-in</TH><TH>Status</TH><TH /></tr></THead>
        <TBody>
          {ws.admins.map((a) => (
            <TR key={a.id}>
              <TD><PersonCell name={a.name} subtitle={a.email} /></TD>
              <TD className="text-muted-foreground">{a.lastLoginAt ? timeAgo(a.lastLoginAt) : 'Never'}</TD>
              <TD>{a.isActive ? (a.mustChangePassword ? <Badge variant="warning" dot>Temporary password</Badge> : <StatusBadge status="ACTIVE" />) : <StatusBadge status="CLOSED" label="Deactivated" />}</TD>
              <TD className="text-right"><Button size="sm" variant="ghost" loading={reset.isPending && reset.variables?.userId === a.id} onClick={async () => {
                if (!window.confirm(`Reset the password of ${a.email}? Their current password stops working.`)) return;
                try { const r = await reset.mutateAsync({ id: ws.id, userId: a.id }); setCreds({ email: r.email, password: r.temporaryPassword }); } catch (e) { toast.error(errorMessage(e)); }
              }}><KeyRound className="h-3.5 w-3.5" /> Reset password</Button></TD>
            </TR>
          ))}
        </TBody>
      </Table>
      {!ws.admins.length && <EmptyState title="No super admin" description="Add one so the organization can manage its workspace." />}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add super admin" description="A new login is created with a temporary password. An existing user with this email is promoted instead."
        footer={<><Button variant="outline" onClick={() => setAdding(false)}>Cancel</Button><Button loading={add.isPending} disabled={!f.firstName || !f.lastName || !f.email.includes('@')} onClick={async () => {
          try {
            const r = await add.mutateAsync({ id: ws.id, ...f });
            setAdding(false); setF({ firstName: '', lastName: '', email: '' });
            if (r.temporaryPassword) setCreds({ email: r.email, password: r.temporaryPassword }); else toast.success(`${r.email} is now a super admin`);
          } catch (e) { toast.error(errorMessage(e)); }
        }}><Plus className="h-4 w-4" /> Add admin</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" required><Input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Field>
          <Field label="Last name" required><Input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Field>
          <Field label="Work email" required className="col-span-2"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>
      </Modal>
      <CredentialsModal creds={creds} onClose={() => setCreds(null)} />
    </Card>
  );
}

function DangerZone({ ws }: { ws: WorkspaceDetail }) {
  const setStatus = useSetWorkspaceStatus();
  const remove = useDeleteWorkspace();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState('');
  const suspended = ws.status === 'SUSPENDED';
  return (
    <Card className="border-danger/30">
      <CardHeader title="Danger zone" />
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-md"><p className="text-sm font-medium">{suspended ? 'Reactivate workspace' : 'Suspend workspace'}</p><p className="text-xs text-muted-foreground">{suspended ? 'Users can sign in again. Nothing was deleted.' : 'Signs everyone out and blocks sign-in. Data is kept and you can still open it for support.'}</p></div>
          <Button variant={suspended ? 'success' : 'outline'} loading={setStatus.isPending} onClick={async () => {
            if (!suspended && !window.confirm(`Suspend ${ws.name}? All its users are signed out.`)) return;
            try { await setStatus.mutateAsync({ id: ws.id, status: suspended ? 'ACTIVE' : 'SUSPENDED' }); toast.success(suspended ? 'Workspace reactivated' : 'Workspace suspended'); } catch (e) { toast.error(errorMessage(e)); }
          }}>{suspended ? <><CheckCircle2 className="h-4 w-4" /> Reactivate</> : <><Ban className="h-4 w-4" /> Suspend</>}</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="min-w-0 max-w-md"><p className="text-sm font-medium text-danger">Delete workspace</p><p className="text-xs text-muted-foreground">Permanently deletes the database with all employees, payroll, documents and logs. This cannot be undone.</p></div>
          <Button variant="danger" onClick={() => setDeleting(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
        </div>
      </CardContent>
      <Modal open={deleting} onClose={() => setDeleting(false)} title={`Delete ${ws.name}?`} description="All data in this workspace is deleted permanently. Its users can no longer sign in."
        footer={<><Button variant="outline" onClick={() => setDeleting(false)}>Cancel</Button><Button variant="danger" disabled={confirm !== ws.slug} loading={remove.isPending} onClick={async () => {
          try { await remove.mutateAsync({ id: ws.id, confirmSlug: confirm }); toast.success('Workspace deleted'); router.replace('/platform/workspaces'); } catch (e) { toast.error(errorMessage(e)); }
        }}>Delete permanently</Button></>}>
        <Field label={`Type ${ws.slug} to confirm`}><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" /></Field>
      </Modal>
    </Card>
  );
}

export function WorkspaceDetailPage({ id }: { id: string }) {
  const { data: ws, isLoading, error } = useWorkspace(id);
  const enter = useEnterWorkspace();
  if (isLoading) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (error || !ws) return <EmptyState icon={Building2} title="Workspace not found" action={<Link href="/platform/workspaces" className="text-sm text-primary hover:underline">Back to workspaces</Link>} />;

  const s = ws.stats;
  const joins = s ? Object.entries(s.joinsByMonth).map(([month, joiners]) => ({ label: monthLabel(month), joiners })) : [];
  const statusItems = s ? Object.entries(s.employeesByStatus).map(([k, v]) => ({ name: humanize(k), value: v })).sort((a, b) => b.value - a.value) : [];

  return (
    <>
      <Link href="/platform/workspaces" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All workspaces</Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <WorkspaceAvatar name={ws.name} className="h-14 w-14 rounded-xl text-lg" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{ws.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <StatusBadge status={ws.status} />
              <Badge variant="primary">{humanize(ws.plan)}</Badge>
              <span>{ws.slug}</span>·<span>Created {formatDate(ws.createdAt)}</span>
              {ws.industry && <>·<span>{ws.industry}</span></>}{ws.country && <>·<span>{ws.country}</span></>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/careers/${ws.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full border border-input px-4 text-sm font-medium hover:bg-muted"><ExternalLink className="h-4 w-4" /> Careers site</a>
          <Button loading={enter.isPending} onClick={() => enter.mutate(ws.id)}><LogIn className="h-4 w-4" /> Open workspace</Button>
        </div>
      </div>

      {!s && <div className="mb-6 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">This workspace&apos;s database could not be reached. Check the server logs, then run <code>npm run db:sync</code>.</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Employees" value={s?.employees ?? '—'} icon={Users} hint={<SeatUsage used={s?.employees ?? 0} limit={ws.seatLimit} />} />
        <StatCard label="User accounts" value={s ? `${s.activeUsers}/${s.users}` : '—'} icon={ShieldCheck} tone="success" hint="Active / total" />
        <StatCard label="Pending approvals" value={s?.pendingApprovals ?? '—'} icon={Inbox} tone="warning" hint={`${s?.departments ?? 0} departments`} />
        <StatCard label="Open tickets" value={s?.openTickets ?? '—'} icon={LifeBuoy} tone="info" hint={s?.lastActivityAt ? `Last activity ${timeAgo(s.lastActivityAt)}` : 'No activity yet'} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Hiring" description="Employees joined per month" />
          <CardContent><ColumnChart data={joins} xKey="label" series={[{ key: 'joiners', name: 'Joiners' }]} height={220} /></CardContent>
        </Card>
        <Card>
          <CardHeader title="Workforce" description="By employment status and department" />
          <CardContent className="space-y-5">
            {statusItems.length ? <BarList items={statusItems} /> : <p className="text-sm text-muted-foreground">No employees yet.</p>}
            {!!ws.departments.length && <div className="border-t border-border pt-4"><BarList items={ws.departments.slice(0, 6)} /></div>}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <AdminsCard ws={ws} />
        <Card>
          <CardHeader title="Company configuration" description="Set by the workspace admins" />
          <CardContent>
            {ws.settings ? (
              <dl className="grid grid-cols-2 gap-4">
                <KeyValue label="Company name" value={ws.settings.companyName} />
                <KeyValue label="Email domain" value={ws.settings.emailDomain} />
                <KeyValue label="Currency" value={ws.settings.currency} />
                <KeyValue label="Timezone" value={ws.settings.timezone} />
                <KeyValue label="Employee code prefix" value={ws.settings.employeeCodePrefix} />
                <KeyValue label="Careers page" value={`/careers/${ws.slug}`} />
              </dl>
            ) : <p className="text-sm text-muted-foreground">Not available.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SettingsCard key={ws.updatedAt} ws={ws} />
        <div className="space-y-6">
          <Card>
            <CardHeader title="Latest changes inside the workspace" description="From the workspace audit log" />
            <Table className="text-xs">
              <TBody>
                {ws.recentAudit.map((a) => (
                  <TR key={a.id}>
                    <TD className="whitespace-nowrap text-muted-foreground">{timeAgo(a.createdAt)}</TD>
                    <TD className="max-w-48 truncate">{a.userEmail ?? 'System'}</TD>
                    <TD><Badge variant={a.statusCode >= 400 ? 'danger' : 'neutral'}>{humanize(a.action)}</Badge></TD>
                    <TD className="text-muted-foreground">{a.resource}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            {!ws.recentAudit.length && <p className="p-5 text-sm text-muted-foreground">No changes yet.</p>}
          </Card>
          <Card>
            <CardHeader title="Platform actions on this workspace" />
            <CardContent><ActivityFeed items={ws.platformActivity} /></CardContent>
          </Card>
          <DangerZone ws={ws} />
        </div>
      </div>
    </>
  );
}

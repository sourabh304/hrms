'use client';

import { ArrowDown, Check, Copy, GitBranch, KeyRound, Plus, Search, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Checkbox, Field, Input, Select } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { EmptyState, PageHeader, PersonCell, Skeleton } from '@/components/ui/misc';
import { Pagination, Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { useAccess } from '@/features/auth/api';
import { PERMISSIONS, ROLES, type Permission, type Role } from '@/features/auth/types';
import { useSettings, useUpdateSettings, type CompanySettings } from '@/features/organization/api';
import { usePolicies, useUpdatePolicy } from '@/features/workflow/api';
import { WORKFLOW_LABELS, type PolicyStep, type WorkflowPolicy } from '@/features/workflow/types';
import { MONTHS } from '@/lib/options';
import { cn, errorMessage, humanize, timeAgo } from '@/lib/utils';
import { useDeleteCustomRole, useResetPassword, useRoles, useSaveCustomRole, useSetUserStatus, useUpdateRoles, useUsers, type CustomRole, type CustomRoleInput, type RolesOverview, type UserAccount } from '../api';

const ROLE_COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];

function RolePill({ role }: { role: Pick<CustomRole, 'name' | 'color'> }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white" style={{ backgroundColor: role.color }}>
      {role.name}
    </span>
  );
}

function RolesModal({ user, onClose }: { user: UserAccount; onClose: () => void }) {
  const update = useUpdateRoles();
  const { data: overview } = useRoles();
  const { user: me, can } = useAccess();
  const [roles, setRoles] = useState<Role[]>(user.roles);
  const [custom, setCustom] = useState<string[]>(user.customRoles.map((r) => r.id));
  const isSuper = !!me?.roles.includes('SUPER_ADMIN');
  const activeCustom = (overview?.custom ?? []).filter((r) => r.isActive || custom.includes(r.id));

  // What the user will be able to do, for a quick check before saving.
  const effective = new Set<string>();
  for (const r of overview?.builtIn ?? []) if (roles.includes(r.role)) r.permissions.forEach((p) => effective.add(p));
  for (const c of overview?.custom ?? []) {
    if (!custom.includes(c.id) || !c.isActive) continue;
    c.permissions.forEach((p) => effective.add(p));
    for (const r of overview?.builtIn ?? []) if (c.inheritsRoles.includes(r.role)) r.permissions.forEach((p) => effective.add(p));
  }

  return (
    <Modal open onClose={onClose} size="lg" title={`Access — ${user.employee?.fullName ?? user.email}`} description="Permissions are the union of all built-in and custom roles."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={update.isPending} onClick={async () => { try { await update.mutateAsync({ id: user.id, roles, customRoleIds: custom }); toast.success('Access updated'); onClose(); } catch (e) { toast.error(errorMessage(e)); } }}>Save</Button></>}>
      <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Built-in roles</p>
      <div className="grid grid-cols-2 gap-2">
        {ROLES.map((r) => (
          <Checkbox key={r} className="rounded-lg border border-border px-3 py-2" label={humanize(r)} checked={roles.includes(r)} disabled={r === 'EMPLOYEE' || (r === 'SUPER_ADMIN' && !isSuper)}
            onChange={(e) => setRoles(e.target.checked ? [...roles, r] : roles.filter((x) => x !== r))} />
        ))}
      </div>
      <p className="mt-5 mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Custom roles</p>
      {activeCustom.length ? (
        <div className="grid grid-cols-2 gap-2">
          {activeCustom.map((r) => (
            <label key={r.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={custom.includes(r.id)} onChange={(e) => setCustom(e.target.checked ? [...custom, r.id] : custom.filter((x) => x !== r.id))} />
              <span className="min-w-0"><RolePill role={r} />{r.description && <span className="mt-1 block text-xs text-muted-foreground">{r.description}</span>}</span>
            </label>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">No custom roles yet.{can(PERMISSIONS.ROLE_MANAGE) ? ' Create one in the Custom roles tab.' : ''}</p>
      )}
      <p className="mt-5 text-xs text-muted-foreground">Resulting access: <span className="font-medium text-foreground">{effective.size}</span> of {overview?.permissions.length ?? 0} permissions{!isSuper && '. You can only grant permissions you hold yourself.'}</p>
    </Modal>
  );
}

function UsersTab() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const { data: overview } = useRoles();
  const isCustom = role.startsWith('custom:');
  const { data, isLoading } = useUsers({ page, search: search || undefined, role: !isCustom ? role || undefined : undefined, customRoleId: isCustom ? role.slice(7) : undefined });
  const setStatus = useSetUserStatus();
  const reset = useResetPassword();
  const { user: me } = useAccess();
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null);
  const roleOptions = [
    ...ROLES.map((r) => ({ value: r, label: humanize(r) })),
    ...(overview?.custom ?? []).map((r) => ({ value: `custom:${r.id}`, label: `${r.name} (custom)` })),
  ];

  return (
    <Card>
      <div className="flex flex-wrap gap-3 border-b border-border p-3">
        <div className="relative w-64"><Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search users" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        <Select className="w-56" placeholder="All roles" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} options={roleOptions} />
      </div>
      <Table>
        <THead><tr><TH>User</TH><TH>Roles</TH><TH>Last sign-in</TH><TH>Status</TH><TH /></tr></THead>
        <TBody>
          {isLoading && <tr><TD colSpan={5}><Skeleton className="h-24" /></TD></tr>}
          {data?.data.map((u) => (
            <TR key={u.id}>
              <TD><PersonCell name={u.employee?.fullName ?? u.email} src={u.employee?.avatarUrl} subtitle={u.email} /></TD>
              <TD><div className="flex flex-wrap gap-1">{u.roles.filter((r) => r !== 'EMPLOYEE').map((r) => <Badge key={r} variant="primary">{humanize(r)}</Badge>)}{u.customRoles.map((r) => <RolePill key={r.id} role={r} />)}{u.roles.length === 1 && !u.customRoles.length && <Badge>Employee</Badge>}</div></TD>
              <TD className="text-muted-foreground">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}</TD>
              <TD><StatusBadge status={u.isActive ? 'ACTIVE' : 'CLOSED'} label={u.isActive ? 'Active' : 'Deactivated'} /></TD>
              <TD className="text-right whitespace-nowrap">
                <Button size="sm" variant="ghost" onClick={() => setEditing(u)}><UserCog className="h-3.5 w-3.5" /> Access</Button>
                <Button size="sm" variant="ghost" onClick={async () => { try { const r = await reset.mutateAsync(u.id); setTemp({ email: u.email, password: r.temporaryPassword }); } catch (e) { toast.error(errorMessage(e)); } }}><KeyRound className="h-3.5 w-3.5" /> Reset</Button>
                {u.id !== me?.id && <Button size="sm" variant="ghost" className={u.isActive ? 'text-danger' : ''} onClick={async () => { try { await setStatus.mutateAsync({ id: u.id, isActive: !u.isActive }); toast.success(u.isActive ? 'User deactivated' : 'User reactivated'); } catch (e) { toast.error(errorMessage(e)); } }}>{u.isActive ? 'Deactivate' : 'Activate'}</Button>}
              </TD>
            </TR>
          ))}
          {data && !data.data.length && <tr><TD colSpan={5}><EmptyState title="No users found" description="User accounts are created when you add an employee with 'Create login'." /></TD></tr>}
        </TBody>
      </Table>
      {data && <Pagination page={page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={setPage} />}
      {editing && <RolesModal user={editing} onClose={() => setEditing(null)} />}
      <Modal open={!!temp} onClose={() => setTemp(null)} title="Temporary password" description={`Share securely with ${temp?.email}. They must change it at next sign-in.`}>
        <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3 font-mono text-sm">
          {temp?.password}
          <Button size="icon-sm" variant="ghost" aria-label="Copy" onClick={() => { navigator.clipboard.writeText(temp?.password ?? ''); toast.success('Copied'); }}><Copy className="h-4 w-4" /></Button>
        </div>
      </Modal>
    </Card>
  );
}

function CustomRoleModal({ role, overview, onClose }: { role: CustomRole | null; overview: RolesOverview; onClose: () => void }) {
  const save = useSaveCustomRole();
  const [f, setF] = useState<CustomRoleInput>({
    name: role?.name ?? '',
    description: role?.description ?? '',
    color: role?.color ?? ROLE_COLORS[0],
    inheritsRoles: role?.inheritsRoles ?? [],
    permissions: role?.permissions ?? [],
    isActive: role?.isActive ?? true,
  });
  const inherited = new Set<Permission>();
  for (const b of overview.builtIn) if (f.inheritsRoles.includes(b.role)) b.permissions.forEach((p) => inherited.add(p));
  const groups = [...new Set(overview.permissions.map((p) => p.group))];
  const total = new Set([...inherited, ...f.permissions]).size;
  const toggle = (p: Permission, on: boolean) => setF({ ...f, permissions: on ? [...f.permissions, p] : f.permissions.filter((x) => x !== p) });

  return (
    <Modal open onClose={onClose} size="xl" title={role ? `Edit role — ${role.name}` : 'New custom role'} description="Combine built-in roles for people who wear several hats, then fine-tune individual permissions."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={f.name.trim().length < 2} loading={save.isPending} onClick={async () => {
        try { await save.mutateAsync({ ...f, description: f.description || null, id: role?.id }); toast.success(role ? 'Role updated' : 'Role created'); onClose(); } catch (e) { toast.error(errorMessage(e)); }
      }}>{role ? 'Save role' : 'Create role'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Field label="Role name" required><Input value={f.name} maxLength={80} placeholder="e.g. HR & Finance Lead" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Color">
          <div className="flex h-9 items-center gap-1.5">
            {ROLE_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`Color ${c}`} onClick={() => setF({ ...f, color: c })} className={cn('h-6 w-6 cursor-pointer rounded-full ring-offset-2 ring-offset-card', f.color === c && 'ring-2 ring-foreground')} style={{ backgroundColor: c }} />
            ))}
          </div>
        </Field>
      </div>
      <Field label="Description" className="mt-4"><Input value={f.description ?? ''} maxLength={300} placeholder="Who should get this role and why" onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>

      <p className="mt-5 mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">1 · Include built-in roles</p>
      <p className="mb-2 text-xs text-muted-foreground">Holders also receive approvals and notifications meant for these roles.</p>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {overview.builtIn.filter((b) => b.role !== 'EMPLOYEE').map((b) => (
          <label key={b.role} title={b.description} className={cn('flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm', f.inheritsRoles.includes(b.role) ? 'border-primary bg-primary-soft/50' : 'border-border')}>
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={f.inheritsRoles.includes(b.role)} onChange={(e) => setF({ ...f, inheritsRoles: e.target.checked ? [...f.inheritsRoles, b.role] : f.inheritsRoles.filter((x) => x !== b.role) })} />
            <span><span className="font-medium">{humanize(b.role)}</span><span className="block text-[11px] leading-4 text-muted-foreground">{b.permissions.length} permissions</span></span>
          </label>
        ))}
      </div>

      <p className="mt-5 mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">2 · Add individual permissions</p>
      <p className="mb-2 text-xs text-muted-foreground">Ticked and greyed out = already included through a built-in role above.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {groups.map((g) => (
          <div key={g} className="rounded-lg border border-border p-3">
            <p className="mb-2 text-xs font-semibold">{g}</p>
            <div className="space-y-2">
              {overview.permissions.filter((p) => p.group === g).map((p) => {
                const viaRole = inherited.has(p.permission);
                return (
                  <label key={p.permission} className={cn('flex items-start gap-2 text-sm', viaRole ? 'opacity-60' : 'cursor-pointer')}>
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" disabled={viaRole} checked={viaRole || f.permissions.includes(p.permission)} onChange={(e) => toggle(p.permission, e.target.checked)} />
                    <span><span className="font-medium">{p.label}</span><span className="block text-xs text-muted-foreground">{p.description}</span></span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-xs">
        <span>Preview: <RolePill role={{ name: f.name || 'New role', color: f.color }} /> grants <strong>{total}</strong> of {overview.permissions.length} permissions plus employee self-service.</span>
        <Checkbox label="Active" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
      </div>
    </Modal>
  );
}

function CustomRolesTab() {
  const { data, isLoading } = useRoles();
  const remove = useDeleteCustomRole();
  const { can } = useAccess();
  const canManage = can(PERMISSIONS.ROLE_MANAGE);
  const [editing, setEditing] = useState<CustomRole | 'new' | null>(null);
  if (isLoading || !data) return <Skeleton className="h-64" />;
  const label = (p: Permission) => data.permissions.find((x) => x.permission === p)?.label ?? p;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">Custom roles let one person hold several responsibilities (for example HR and Finance) or get a precise set of permissions. Assign them from <strong>Users &amp; access</strong>.{!canManage && ' Only super admins can create or edit custom roles.'}</p>
        {canManage && <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New custom role</Button>}
      </div>
      {!data.custom.length && <Card><EmptyState icon={ShieldCheck} title="No custom roles yet" description="Create a role such as “HR & Finance Lead” or “Office Manager”." action={canManage ? <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New custom role</Button> : undefined} /></Card>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.custom.map((r) => (
          <Card key={r.id} className="flex flex-col">
            <div className="h-1.5 rounded-t-xl" style={{ backgroundColor: r.color }} />
            <CardContent className="flex-1 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold">{r.name}</h3>
                  <p className="text-xs text-muted-foreground">{r.userCount ?? 0} user{r.userCount === 1 ? '' : 's'}{!r.isActive && ' · inactive'}</p>
                </div>
                {!r.isActive && <Badge>Inactive</Badge>}
              </div>
              {r.description && <p className="text-sm text-muted-foreground">{r.description}</p>}
              {!!r.inheritsRoles.length && (
                <div><p className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase">Includes</p><div className="flex flex-wrap gap-1">{r.inheritsRoles.map((x) => <Badge key={x} variant="primary">{humanize(x)}</Badge>)}</div></div>
              )}
              {!!r.permissions.length && (
                <div><p className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase">Extra permissions</p><div className="flex flex-wrap gap-1">{r.permissions.map((p) => <Badge key={p}>{label(p)}</Badge>)}</div></div>
              )}
            </CardContent>
            {canManage && (
              <CardFooter className="justify-between">
                <Button size="sm" variant="ghost" className="text-danger" onClick={async () => {
                  if (!window.confirm(`Delete the role "${r.name}"? ${r.userCount ?? 0} user(s) will lose it.`)) return;
                  try { await remove.mutateAsync(r.id); toast.success('Role deleted'); } catch (e) { toast.error(errorMessage(e)); }
                }}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(r)}>Edit</Button>
              </CardFooter>
            )}
          </Card>
        ))}
      </div>
      {editing && <CustomRoleModal role={editing === 'new' ? null : editing} overview={data} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RoleMatrix() {
  const { data } = useRoles();
  if (!data) return <Skeleton className="h-64" />;
  const columns = [
    ...data.builtIn.map((r) => ({ key: r.role, name: humanize(r.role), color: null as string | null, perms: new Set<string>(r.permissions) })),
    ...data.custom.map((c) => {
      const perms = new Set<string>(c.permissions);
      for (const b of data.builtIn) if (c.inheritsRoles.includes(b.role)) b.permissions.forEach((p) => perms.add(p));
      return { key: c.id, name: c.name, color: c.color, perms };
    }),
  ];
  return (
    <Card>
      <CardHeader title="Role permission matrix" description="Every employee also has self-service access; manager access is derived from the reporting line. Custom roles are shown with their color." />
      <Table className="text-xs">
        <THead><tr><TH>Permission</TH>{columns.map((c) => <TH key={c.key} className="text-center">{c.color ? <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />{c.name}</span> : c.name}</TH>)}</tr></THead>
        <TBody>
          {data.permissions.map((p) => (
            <TR key={p.permission}>
              <TD><span className="font-medium">{p.label}</span><span className="block font-mono text-[10px] text-muted-foreground">{p.permission}</span></TD>
              {columns.map((c) => <TD key={c.key} className="text-center">{c.perms.has(p.permission) ? <Check className="mx-auto h-4 w-4 text-success" aria-label="granted" /> : <span className="text-muted-foreground/40">—</span>}</TD>)}
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  );
}

const CONDITION_FIELDS: Record<string, string[]> = { LEAVE: ['days'], EXPENSE: ['amount'], ATTENDANCE_REGULARIZATION: [], SEPARATION: [], JOB_REQUISITION: ['openings'] };

function PolicyEditor({ policy }: { policy: WorkflowPolicy }) {
  const update = useUpdatePolicy();
  const [steps, setSteps] = useState<PolicyStep[]>(policy.steps);
  const [active, setActive] = useState(policy.isActive);
  const dirty = JSON.stringify(steps) !== JSON.stringify(policy.steps) || active !== policy.isActive;
  const setStep = (i: number, patch: Partial<PolicyStep>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const fields = CONDITION_FIELDS[policy.type] ?? [];

  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><GitBranch className="h-4 w-4 text-primary" />{policy.name}</span>} description={policy.description} action={<Checkbox label="Active" checked={active} onChange={(e) => setActive(e.target.checked)} />} />
      <CardContent className="space-y-2">
        <div className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">Employee submits {WORKFLOW_LABELS[policy.type].toLowerCase()} request</div>
        {steps.map((s, i) => (
          <div key={i}>
            <ArrowDown className="mx-auto my-1 h-3.5 w-3.5 text-muted-foreground" />
            <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3 md:grid-cols-[1.2fr_1fr_1fr_1.4fr_32px]">
              <Input value={s.label} onChange={(e) => setStep(i, { label: e.target.value })} aria-label="Step label" />
              <Select value={s.approverType} onChange={(e) => setStep(i, { approverType: e.target.value as PolicyStep['approverType'], role: e.target.value === 'ROLE' ? (s.role ?? 'HR_ADMIN') : undefined })}
                options={[{ value: 'MANAGER', label: 'Reporting manager' }, { value: 'SKIP_LEVEL_MANAGER', label: "Manager's manager" }, { value: 'DEPARTMENT_HEAD', label: 'Department head' }, { value: 'ROLE', label: 'Anyone with role' }]} />
              {s.approverType === 'ROLE' ? <Select value={s.role} onChange={(e) => setStep(i, { role: e.target.value })} options={ROLES.filter((r) => r !== 'EMPLOYEE').map((r) => ({ value: r, label: humanize(r) }))} /> : <div />}
              {fields.length ? (
                <div className="flex items-center gap-1.5">
                  <Checkbox label="Only if" checked={!!s.condition} onChange={(e) => setStep(i, { condition: e.target.checked ? { field: fields[0], operator: 'gt', value: 0 } : undefined })} />
                  {s.condition && (
                    <>
                      <Select className="w-24" value={s.condition.field} onChange={(e) => setStep(i, { condition: { ...s.condition!, field: e.target.value } })} options={fields.map((f) => ({ value: f, label: f }))} />
                      <Select className="w-16" value={s.condition.operator} onChange={(e) => setStep(i, { condition: { ...s.condition!, operator: e.target.value as 'gt' } })} options={[{ value: 'gt', label: '>' }, { value: 'gte', label: '≥' }, { value: 'lt', label: '<' }, { value: 'lte', label: '≤' }]} />
                      <Input className="w-20" type="number" value={s.condition.value} onChange={(e) => setStep(i, { condition: { ...s.condition!, value: Number(e.target.value) } })} />
                    </>
                  )}
                </div>
              ) : <div />}
              <Button variant="ghost" size="icon-sm" onClick={() => setSteps(steps.filter((_, j) => j !== i))} aria-label="Remove step"><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        ))}
        <ArrowDown className="mx-auto my-1 h-3.5 w-3.5 text-muted-foreground" />
        <div className="rounded-lg border border-dashed border-success/40 bg-success-soft/40 px-3 py-2 text-xs text-success">Approved → record updated automatically</div>
      </CardContent>
      <CardFooter className="justify-between">
        <Button variant="outline" size="sm" onClick={() => setSteps([...steps, { label: 'HR approval', approverType: 'ROLE', role: 'HR_ADMIN' }])}><Plus className="h-3.5 w-3.5" /> Add step</Button>
        <Button size="sm" disabled={!dirty} loading={update.isPending} onClick={async () => { await update.mutateAsync({ type: policy.type, steps, isActive: active }); toast.success('Workflow updated — applies to new requests'); }}>Save changes</Button>
      </CardFooter>
    </Card>
  );
}

function WorkflowsTab() {
  const { data = [], isLoading } = usePolicies();
  if (isLoading) return <Skeleton className="h-64" />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Configure the approval chain for each business process. Steps whose approver can&apos;t be resolved (e.g. no manager) or who is the requester are skipped automatically; a chain with no approvers auto-approves.</p>
      <div className="grid gap-4 xl:grid-cols-2">{data.map((p) => <PolicyEditor key={p.id} policy={p} />)}</div>
      {!data.length && <EmptyState title="No workflow policies" />}
    </div>
  );
}

function CompanyTab() {
  const { data } = useSettings();
  if (!data) return <Skeleton className="h-64" />;
  return <CompanyForm initial={data} />;
}

function CompanyForm({ initial }: { initial: CompanySettings }) {
  const update = useUpdateSettings();
  const [s, setS] = useState<CompanySettings>(initial);
  const set = <K extends keyof CompanySettings>(k: K, v: CompanySettings[K]) => setS({ ...s, [k]: v });
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title="Company profile" />
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name"><Input value={s.companyName} onChange={(e) => set('companyName', e.target.value)} /></Field>
          <Field label="Legal name"><Input value={s.legalName ?? ''} onChange={(e) => set('legalName', e.target.value)} /></Field>
          <Field label="Website"><Input value={s.website ?? ''} onChange={(e) => set('website', e.target.value)} /></Field>
          <Field label="Email domain" hint="Used to generate work emails for new hires"><Input value={s.emailDomain} onChange={(e) => set('emailDomain', e.target.value)} /></Field>
          <Field label="Employee code prefix"><Input value={s.employeeCodePrefix} onChange={(e) => set('employeeCodePrefix', e.target.value)} /></Field>
          <Field label="Currency" hint="ISO 4217 code"><Input maxLength={3} value={s.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
          <Field label="Timezone"><Input value={s.timezone} onChange={(e) => set('timezone', e.target.value)} /></Field>
          <Field label="Fiscal year starts"><Select value={String(s.fiscalYearStartMonth)} onChange={(e) => set('fiscalYearStartMonth', Number(e.target.value))} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} /></Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Work policies" />
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium">Weekly off days</p>
            <div className="flex flex-wrap gap-2">
              {days.map((d) => (
                <button key={d} type="button" onClick={() => set('weeklyOffs', s.weeklyOffs.includes(d) ? s.weeklyOffs.filter((x) => x !== d) : [...s.weeklyOffs, d])}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium ${s.weeklyOffs.includes(d) ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted'}`}>{d}</button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Standard hours / day"><Input type="number" value={s.standardWorkHours} onChange={(e) => set('standardWorkHours', Number(e.target.value))} /></Field>
            <Field label="Probation (days)"><Input type="number" value={s.probationDays} onChange={(e) => set('probationDays', Number(e.target.value))} /></Field>
            <Field label="Notice period (days)"><Input type="number" value={s.noticePeriodDays} onChange={(e) => set('noticePeriodDays', Number(e.target.value))} /></Field>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium">Income tax slabs (annual, {s.currency})</p>
            <div className="space-y-2">
              {s.taxSlabs.map((t, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_90px_32px] items-center gap-2">
                  <Input type="number" value={t.from} onChange={(e) => set('taxSlabs', s.taxSlabs.map((x, j) => (j === i ? { ...x, from: Number(e.target.value) } : x)))} aria-label="From" />
                  <Input type="number" placeholder="No limit" value={t.to ?? ''} onChange={(e) => set('taxSlabs', s.taxSlabs.map((x, j) => (j === i ? { ...x, to: e.target.value === '' ? null : Number(e.target.value) } : x)))} aria-label="To" />
                  <Input type="number" value={t.ratePercent} onChange={(e) => set('taxSlabs', s.taxSlabs.map((x, j) => (j === i ? { ...x, ratePercent: Number(e.target.value) } : x)))} aria-label="Rate %" />
                  <Button variant="ghost" size="icon-sm" onClick={() => set('taxSlabs', s.taxSlabs.filter((_, j) => j !== i))} aria-label="Remove slab"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => set('taxSlabs', [...s.taxSlabs, { from: 0, to: null, ratePercent: 0 }])}><Plus className="h-3.5 w-3.5" /> Add slab</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="xl:col-span-2 flex justify-end">
        <Button loading={update.isPending} onClick={async () => {
          const editable: (keyof CompanySettings)[] = [
            'companyName', 'legalName', 'website', 'currency', 'timezone', 'dateFormat', 'fiscalYearStartMonth', 'weeklyOffs',
            'standardWorkHours', 'probationDays', 'noticePeriodDays', 'employeeCodePrefix', 'emailDomain', 'taxSlabs',
          ];
          await update.mutateAsync(Object.fromEntries(editable.map((k) => [k, s[k] ?? undefined])));
          toast.success('Company settings saved');
        }}>Save settings</Button>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { can } = useAccess();
  const tabs = [
    { value: 'users', label: 'Users & access', hidden: !can(PERMISSIONS.USER_MANAGE) },
    { value: 'custom-roles', label: 'Custom roles', hidden: !can(PERMISSIONS.USER_MANAGE) },
    { value: 'roles', label: 'Role matrix', hidden: !can(PERMISSIONS.USER_MANAGE) },
    { value: 'workflows', label: 'Approval workflows', hidden: !can(PERMISSIONS.WORKFLOW_MANAGE) },
    { value: 'company', label: 'Company', hidden: !can(PERMISSIONS.ORG_MANAGE) },
  ];
  const [tab, setTab] = useState(tabs.find((t) => !t.hidden)?.value ?? 'company');
  return (
    <>
      <PageHeader title="Settings" description="Administer access, business processes and company-wide configuration." actions={<Badge variant="primary"><ShieldCheck className="h-3 w-3" /> Changes are audited</Badge>} />
      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'users' && <UsersTab />}
      {tab === 'custom-roles' && <CustomRolesTab />}
      {tab === 'roles' && <RoleMatrix />}
      {tab === 'workflows' && <WorkflowsTab />}
      {tab === 'company' && <CompanyTab />}
    </>
  );
}

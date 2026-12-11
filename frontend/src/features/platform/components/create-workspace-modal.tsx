'use client';

import { CheckCircle2, Copy, Loader2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { errorMessage, humanize } from '@/lib/utils';
import { checkSlug, PLANS, useCreateWorkspace, type CreatedWorkspace, type CreateWorkspaceInput } from '../api';

const slugify = (v: string) => v.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CreateWorkspaceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateWorkspace();
  const [created, setCreated] = useState<CreatedWorkspace | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'taken'>('idle');
  const [f, setF] = useState({ name: '', slug: '', plan: 'GROWTH', seatLimit: '', industry: '', country: '', currency: 'USD', timezone: 'UTC', notes: '', adminFirstName: '', adminLastName: '', adminEmail: '', adminPassword: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const slug = slugTouched ? f.slug : slugify(f.name);

  useEffect(() => {
    if (slug.length < 3) return;
    let cancelled = false;
    const t = setTimeout(() => {
      setSlugState('checking');
      checkSlug(slug).then((r) => !cancelled && setSlugState(r.available ? 'ok' : 'taken')).catch(() => !cancelled && setSlugState('idle'));
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [slug]);

  const valid = f.name.trim().length >= 2 && slug.length >= 3 && slugState !== 'taken' && f.adminFirstName.trim() && f.adminLastName.trim() && EMAIL.test(f.adminEmail) && (!f.adminPassword || f.adminPassword.length >= 8);

  const close = () => { setCreated(null); onClose(); };

  if (created) {
    const text = `Workspace: ${created.workspace.name}\nSign in: ${window.location.origin}/login\nEmail: ${created.admin.email}\nTemporary password: ${created.admin.temporaryPassword}`;
    return (
      <Modal open={open} onClose={close} title="Workspace is ready" description="Share these sign-in details with the workspace admin. They must choose a new password at first sign-in."
        footer={<Button onClick={close}>Done</Button>}>
        <div className="flex items-center gap-3 rounded-lg bg-success-soft px-4 py-3 text-sm text-success"><CheckCircle2 className="h-5 w-5" /> {created.workspace.name} was created with its own isolated database.</div>
        <dl className="mt-4 space-y-2 rounded-lg bg-muted px-4 py-3 font-mono text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Email</dt><dd>{created.admin.email}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Password</dt><dd>{created.admin.temporaryPassword}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Careers site</dt><dd>/careers/{created.workspace.slug}</dd></div>
        </dl>
        <Button className="mt-3" variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(text); toast.success('Copied'); }}><Copy className="h-3.5 w-3.5" /> Copy sign-in details</Button>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={close} size="xl" title="New workspace" description="Each workspace is a separate organization with its own isolated database, users and settings."
      footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button disabled={!valid} loading={create.isPending} onClick={async () => {
        const body: CreateWorkspaceInput = {
          name: f.name.trim(), slug, plan: f.plan as CreateWorkspaceInput['plan'],
          seatLimit: f.seatLimit ? Number(f.seatLimit) : undefined,
          industry: f.industry || undefined, country: f.country || undefined, currency: f.currency || undefined, timezone: f.timezone || undefined, notes: f.notes || undefined,
          adminFirstName: f.adminFirstName.trim(), adminLastName: f.adminLastName.trim(), adminEmail: f.adminEmail.trim(), adminPassword: f.adminPassword || undefined,
        };
        try { setCreated(await create.mutateAsync(body)); toast.success('Workspace created'); } catch (e) { toast.error(errorMessage(e)); }
      }}>{create.isPending ? 'Creating database…' : 'Create workspace'}</Button></>}>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Organization</h3>
          <Field label="Organization name" required><Input value={f.name} onChange={set('name')} placeholder="Acme Corporation" autoFocus /></Field>
          <Field label="Workspace address" hint="Used for the public careers page: /careers/<address>">
            <div className="relative">
              <Input value={slug} onChange={(e) => { setSlugTouched(true); setF((s) => ({ ...s, slug: slugify(e.target.value) })); }} placeholder="acme" className="pr-9" />
              <span className="absolute top-2.5 right-3">
                {slugState === 'checking' && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                {slugState === 'ok' && slug.length >= 3 && <CheckCircle2 className="h-4 w-4 text-success" aria-label="Available" />}
                {slugState === 'taken' && <XCircle className="h-4 w-4 text-danger" aria-label="Taken" />}
              </span>
            </div>
            {slugState === 'taken' && <p className="mt-1 text-xs text-danger">This address is already taken.</p>}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Plan"><Select value={f.plan} onChange={set('plan')} options={PLANS.map((p) => ({ value: p, label: humanize(p) }))} /></Field>
            <Field label="Employee limit" hint="Empty = unlimited"><Input type="number" min={1} value={f.seatLimit} onChange={set('seatLimit')} placeholder="Unlimited" /></Field>
            <Field label="Industry"><Input value={f.industry} onChange={set('industry')} placeholder="Software" /></Field>
            <Field label="Country"><Input value={f.country} onChange={set('country')} placeholder="India" /></Field>
            <Field label="Currency" hint="ISO code"><Input maxLength={3} value={f.currency} onChange={(e) => setF((s) => ({ ...s, currency: e.target.value.toUpperCase() }))} /></Field>
            <Field label="Timezone"><Input value={f.timezone} onChange={set('timezone')} placeholder="Asia/Kolkata" /></Field>
          </div>
          <Field label="Internal notes"><Textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="Contract, contacts, anything for the platform team" /></Field>
        </section>
        <section className="space-y-4">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">First super admin</h3>
          <p className="text-xs text-muted-foreground">This person manages the workspace: employees, roles, custom roles and settings.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" required><Input value={f.adminFirstName} onChange={set('adminFirstName')} /></Field>
            <Field label="Last name" required><Input value={f.adminLastName} onChange={set('adminLastName')} /></Field>
          </div>
          <Field label="Work email" required hint="One email can belong to one workspace only"><Input type="email" value={f.adminEmail} onChange={set('adminEmail')} placeholder="admin@acme.com" /></Field>
          <Field label="Temporary password" hint="Leave empty to generate one. Min 8 characters with upper-case, lower-case and a number."><Input value={f.adminPassword} onChange={set('adminPassword')} placeholder="Generate automatically" /></Field>
          <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Included in every new workspace</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Approval workflows for leave, expenses, attendance, resignations and hiring</li>
              <li>Six standard leave types and a 9:00–18:00 shift</li>
              <li>Onboarding and offboarding checklists</li>
              <li>No sample employees or demo data</li>
            </ul>
          </div>
        </section>
      </div>
    </Modal>
  );
}

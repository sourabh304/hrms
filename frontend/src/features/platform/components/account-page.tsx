'use client';

import { KeyRound, ShieldCheck, UserCog } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/form-controls';
import { KeyValue, PageHeader, Skeleton } from '@/components/ui/misc';
import { errorMessage, formatDateTime } from '@/lib/utils';
import { useRootChangePassword, useRootSession, useRootUpdateName } from '../api';

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,}$/;

export function AccountPage() {
  const { data: root } = useRootSession();
  const change = useRootChangePassword();
  const rename = useRootUpdateName();
  const [name, setName] = useState<string | null>(null);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  if (!root) return <Skeleton className="h-64" />;
  const strong = STRONG.test(pw.newPassword);
  const matches = pw.newPassword === pw.confirm;

  return (
    <>
      <PageHeader title="Account & security" description="The root account manages every workspace. Keep its password long and private." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><UserCog className="h-4 w-4 text-primary" /> Profile</span>} />
          <CardContent className="space-y-4">
            <Field label="Display name"><Input value={name ?? root.name} onChange={(e) => setName(e.target.value)} /></Field>
            <dl className="grid grid-cols-2 gap-4">
              <KeyValue label="Email" value={root.email} />
              <KeyValue label="Last sign-in" value={root.lastLoginAt ? formatDateTime(root.lastLoginAt) : '—'} />
            </dl>
          </CardContent>
          <CardFooter>
            <Button disabled={!name || name === root.name || name.trim().length < 2} loading={rename.isPending} onClick={async () => { try { await rename.mutateAsync(name!.trim()); toast.success('Name updated'); setName(null); } catch (e) { toast.error(errorMessage(e)); } }}>Save</Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" /> Change password</span>} description="At least 10 characters with upper-case, lower-case and a number." />
          <CardContent className="space-y-4">
            <Field label="Current password"><Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
            <Field label="New password" error={pw.newPassword && !strong ? 'Too weak' : undefined}><Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
            <Field label="Confirm new password" error={pw.confirm && !matches ? 'Passwords do not match' : undefined}><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          </CardContent>
          <CardFooter>
            <Button disabled={!pw.currentPassword || !strong || !matches} loading={change.isPending} onClick={async () => {
              try { await change.mutateAsync({ currentPassword: pw.currentPassword, newPassword: pw.newPassword }); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '', confirm: '' }); } catch (e) { toast.error(errorMessage(e)); }
            }}>Change password</Button>
          </CardFooter>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> How root access works</span>} />
          <CardContent className="grid gap-4 text-sm text-muted-foreground md:grid-cols-3">
            <p><strong className="text-foreground">Isolation.</strong> Every workspace has its own database schema. People in one workspace can never see another workspace&apos;s data.</p>
            <p><strong className="text-foreground">Support access.</strong> &ldquo;Open&rdquo; signs you into a workspace as its super admin. The visit and every change are written to that workspace&apos;s audit log and to Platform activity.</p>
            <p><strong className="text-foreground">Forgot the password?</strong> Run <code className="rounded bg-muted px-1">npm run root:reset-password</code> on the server to issue a new temporary password.</p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

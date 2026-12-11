'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form-controls';
import { errorMessage } from '@/lib/utils';
import { useLogin, useRootSetup } from '../api';

const schema = z.object({
  email: z.email('Enter a valid work email'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const [setupEmail, setSetupEmail] = useState<string | null>(null);

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await login.mutateAsync(values);
    if (result.kind === 'root-setup') {
      setSetupEmail(result.email);
      return;
    }
    const next = params.get('next');
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
    if (result.kind === 'root') {
      router.replace(safeNext?.startsWith('/platform') ? safeNext : '/platform');
    } else {
      router.replace(safeNext && !safeNext.startsWith('/platform') ? safeNext : '/dashboard');
    }
  });

  if (setupEmail) return <RootSetupForm email={setupEmail} onBack={() => setSetupEmail(null)} />;

  return (
    <div className="glass-panel content-enter w-full max-w-[28rem] rounded-2xl border border-border px-5 py-7 sm:p-9">
      <h1 className="text-[2rem] leading-tight font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Sign in to your Segue HRMS workspace.</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <Field label="Work email" error={form.formState.errors.email?.message} htmlFor="email">
          <Input id="email" type="email" autoComplete="username" placeholder="you@company.com" className="h-11" aria-invalid={!!form.formState.errors.email} {...form.register('email')} />
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message} htmlFor="password">
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className="h-11 pr-10"
              aria-invalid={!!form.formState.errors.password}
              {...form.register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        {login.error && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {errorMessage(login.error)}
          </div>
        )}

        <Button type="submit" size="lg" loading={login.isPending} className="w-full">
          Sign in <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-8 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">Use the email your administrator gave you. You are taken to your organization&apos;s workspace automatically.</p>
    </div>
  );
}

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,}$/;

const setupSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    password: z.string().regex(STRONG, 'At least 10 characters with upper-case, lower-case and a number'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });

/** Shown the first time the root email is used: choose the root password. */
function RootSetupForm({ email, onBack }: { email: string; onBack: () => void }) {
  const router = useRouter();
  const setup = useRootSetup();
  const [show, setShow] = useState(false);
  const form = useForm({ resolver: zodResolver(setupSchema), defaultValues: { name: '', password: '', confirm: '' } });

  const onSubmit = form.handleSubmit(async (values) => {
    await setup.mutateAsync({ email, password: values.password, name: values.name || undefined });
    router.replace('/platform');
  });

  return (
    <div className="glass-panel content-enter w-full max-w-[28rem] rounded-2xl border border-border px-5 py-7 sm:p-9">
      <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <ShieldCheck className="size-5" aria-hidden />
      </div>
      <h1 className="mt-4 text-[2rem] leading-tight font-semibold tracking-tight">Create your password</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        First sign-in for the platform root account <strong className="text-foreground">{email}</strong>. Choose the password you will use from now on.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <Field label="Your name (optional)" error={form.formState.errors.name?.message} htmlFor="setup-name">
          <Input id="setup-name" autoComplete="name" placeholder="Platform Admin" className="h-11" {...form.register('name')} />
        </Field>
        <Field label="New password" error={form.formState.errors.password?.message} htmlFor="setup-password">
          <div className="relative">
            <Input id="setup-password" type={show ? 'text' : 'password'} autoComplete="new-password" className="h-11 pr-10" aria-invalid={!!form.formState.errors.password} {...form.register('password')} />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Field label="Confirm password" error={form.formState.errors.confirm?.message} htmlFor="setup-confirm">
          <Input id="setup-confirm" type={show ? 'text' : 'password'} autoComplete="new-password" className="h-11" aria-invalid={!!form.formState.errors.confirm} {...form.register('confirm')} />
        </Field>
        <p className="text-xs leading-5 text-muted-foreground">At least 10 characters, with upper-case, lower-case and a number.</p>

        {setup.error && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {errorMessage(setup.error)}
          </div>
        )}

        <Button type="submit" size="lg" loading={setup.isPending} className="w-full">
          Create password and continue <ArrowRight className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Button>
      </form>
    </div>
  );
}

'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Briefcase, CheckCircle2, MapPin, Search } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/brand';
import { BrandText, Shimmer, Spotlight } from '@/components/fx';
import { Badge } from '@/components/ui/badge';
import { Button, LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/form-controls';
import { EmptyState, PageLoader } from '@/components/ui/misc';
import type { Job } from '@/features/recruitment/api';
import { publicGet, publicPost } from '@/lib/api-client';
import { humanize, timeAgo } from '@/lib/utils';

function useCompany(workspace: string) {
  return useQuery({ queryKey: ['careers', workspace, 'company'], queryFn: () => publicGet<{ name: string; slug: string }>(workspace, '/careers/company'), retry: false });
}

function Shell({ workspace, children }: { workspace?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="glass-panel glass-overlay sticky top-0 z-30 border-b border-border bg-card/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href={workspace ? `/careers/${workspace}` : '/careers'}><Logo /></Link>
          <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground">Employee sign in</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
    </div>
  );
}

/** /careers without a company: ask for the company's careers address. */
export function CareersFinder() {
  const router = useRouter();
  const [slug, setSlug] = useState('');
  const clean = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  return (
    <Shell>
      <Card className="mx-auto max-w-md p-8 text-center">
        <Briefcase className="mx-auto h-8 w-8 text-primary" />
        <h1 className="mt-4 text-xl font-semibold">Find a company&apos;s careers page</h1>
        <p className="mt-2 text-sm text-muted-foreground">Enter the company&apos;s workspace address, for example <code className="rounded bg-muted px-1">acme-corp</code>.</p>
        <form className="mt-6 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (clean) router.push(`/careers/${clean}`); }}>
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="company-address" aria-label="Company address" />
          <Button type="submit" disabled={!clean}>Open</Button>
        </form>
      </Card>
    </Shell>
  );
}

export function CareersList({ workspace }: { workspace: string }) {
  const company = useCompany(workspace);
  const { data = [], isLoading } = useQuery({ queryKey: ['careers', workspace], queryFn: () => publicGet<Job[]>(workspace, '/careers/jobs'), enabled: company.isSuccess });
  const [q, setQ] = useState('');
  const jobs = data.filter((j) => `${j.title} ${j.department?.name} ${j.location?.city}`.toLowerCase().includes(q.toLowerCase()));

  if (company.isError) return <Shell><EmptyState title="Careers page not found" description="Check the address with the company." action={<LinkButton href="/careers" variant="outline">Search again</LinkButton>} /></Shell>;

  return (
    <Shell workspace={workspace}>
      <div className="relative mb-10 overflow-hidden rounded-lg bg-sidebar px-8 py-14 text-white">
        <div className="relative">
        <div className="text-sm">
          <Shimmer onDark>{`Careers at ${company.data?.name ?? '…'}`}</Shimmer>
        </div>
        <h1 className="mt-4 max-w-xl text-4xl leading-tight font-semibold tracking-tight">
          Do the <BrandText>best work of your career</BrandText> with us.
        </h1>
        <p className="mt-3 max-w-xl text-sm text-sidebar-foreground/80">Browse our open positions and apply in a few minutes.</p>
        <div className="relative mt-7 max-w-md">
          <Search className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
          <Input className="h-11 pl-9 shadow-lg" placeholder="Search roles, teams or cities" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        </div>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">{jobs.length} open position{jobs.length === 1 ? '' : 's'}</p>
      {isLoading && <PageLoader />}
      <div className="space-y-3">
        {jobs.map((j, i) => (
          <motion.div key={j.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.4 }}>
          <Link href={`/careers/${workspace}/${j.id}`} className="group block">
            <Spotlight>
            <div className="relative z-[2] flex items-center justify-between gap-4 p-5">
              <div>
                <p className="font-semibold">{j.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{j.department?.name}</span>
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{j.location?.city}, {j.location?.country}</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant="primary">{humanize(j.workMode)}</Badge>
                <Badge>{humanize(j.employmentType)}</Badge>
                <ArrowRight className="h-4 w-4 -translate-x-1 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:text-primary group-hover:opacity-100" />
              </div>
            </div>
            </Spotlight>
          </Link>
          </motion.div>
        ))}
      </div>
      {!isLoading && !jobs.length && <Card><EmptyState icon={Briefcase} title="No open roles match your search" /></Card>}
    </Shell>
  );
}

export function CareerDetail({ workspace, id }: { workspace: string; id: string }) {
  const { data: job, isLoading, error } = useQuery({ queryKey: ['careers', workspace, id], queryFn: () => publicGet<Job>(workspace, `/careers/jobs/${id}`) });
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', phone: '', linkedinUrl: '', resumeUrl: '', experienceYears: '', coverLetter: '' });
  const apply = useMutation({
    mutationFn: () =>
      publicPost<{ message: string }>(workspace, `/careers/jobs/${id}/apply`, {
        firstName: f.firstName,
        lastName: f.lastName,
        email: f.email,
        phone: f.phone || undefined,
        linkedinUrl: f.linkedinUrl || undefined,
        resumeUrl: f.resumeUrl || undefined,
        experienceYears: f.experienceYears ? Number(f.experienceYears) : undefined,
        coverLetter: f.coverLetter || undefined,
      }),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  if (isLoading) return <Shell workspace={workspace}><PageLoader /></Shell>;
  if (error || !job) return <Shell workspace={workspace}><EmptyState title="This position is no longer available" action={<LinkButton href={`/careers/${workspace}`} variant="outline">See all roles</LinkButton>} /></Shell>;

  return (
    <Shell workspace={workspace}>
      <Link href={`/careers/${workspace}`} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All roles</Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{job.department?.name} · {job.location?.city}, {job.location?.country} · {humanize(job.workMode)} · posted {job.postedAt ? timeAgo(job.postedAt) : 'recently'}</p>
          <div className="mt-8 space-y-6 text-sm leading-relaxed">
            <section><h2 className="mb-2 font-semibold">About the role</h2><p className="whitespace-pre-line text-muted-foreground">{job.description}</p></section>
            {job.requirements && (
              <section><h2 className="mb-2 font-semibold">What you&apos;ll bring</h2>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">{job.requirements.split('\n').filter(Boolean).map((r) => <li key={r}>{r}</li>)}</ul>
              </section>
            )}
            {!!job.skills?.length && <div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s} variant="primary">{s}</Badge>)}</div>}
          </div>
        </div>
        <Card className="h-fit p-6">
          {apply.isSuccess ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
              <p className="mt-3 font-semibold">Application received</p>
              <p className="mt-1 text-sm text-muted-foreground">{apply.data.message}</p>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); apply.mutate(); }}>
              <p className="font-semibold">Apply for this role</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="First name" required><Input required value={f.firstName} onChange={set('firstName')} /></Field>
                <Field label="Last name" required><Input required value={f.lastName} onChange={set('lastName')} /></Field>
              </div>
              <Field label="Email" required><Input type="email" required value={f.email} onChange={set('email')} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Phone"><Input value={f.phone} onChange={set('phone')} /></Field>
                <Field label="Years of experience"><Input type="number" min={0} value={f.experienceYears} onChange={set('experienceYears')} /></Field>
              </div>
              <Field label="LinkedIn URL"><Input type="url" value={f.linkedinUrl} onChange={set('linkedinUrl')} /></Field>
              <Field label="Résumé link" hint="Google Drive, Dropbox or personal site"><Input type="url" value={f.resumeUrl} onChange={set('resumeUrl')} /></Field>
              <Field label="Cover letter"><Textarea rows={4} value={f.coverLetter} onChange={set('coverLetter')} /></Field>
              {apply.error && <p className="text-sm text-danger">{apply.error.message}</p>}
              <Button type="submit" className="w-full" loading={apply.isPending}>Submit application</Button>
              <p className="text-center text-[11px] text-muted-foreground">By applying you agree to our candidate privacy notice.</p>
            </form>
          )}
        </Card>
      </div>
    </Shell>
  );
}

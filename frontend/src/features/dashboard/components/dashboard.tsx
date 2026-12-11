'use client';

import { Briefcase, CalendarDays, CalendarPlus, CalendarX2, Clock3, HandHeart, LifeBuoy, TrendingDown, UserCheck, Users, Wallet } from 'lucide-react';
import { useState } from 'react';
import { TrendChart } from '@/components/charts';
import { Button, LinkButton } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { StatCard } from '@/components/ui/misc';
import { useWorkforceAnalytics } from '@/features/analytics/api';
import { ClockCard } from '@/features/attendance/components/clock-card';
import { useAccess } from '@/features/auth/api';
import { PERMISSIONS } from '@/features/auth/types';
import { ApplyLeaveModal } from '@/features/leave/components/apply-leave-modal';
import { BalanceCards } from '@/features/leave/components/balance-cards';
import {
  AcknowledgmentsWidget,
  AnnouncementsWidget,
  ApprovalsWidget,
  CelebrationsWidget,
  DashboardLink,
  GoalsWidget,
  HolidaysWidget,
  MyTasksWidget,
  TeamTodayWidget,
} from './widgets';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function WorkforceSnapshot() {
  const { data } = useWorkforceAnalytics();
  if (!data) return null;
  const s = data.summary;
  return (
    <section aria-labelledby="workforce-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="workforce-heading" className="text-lg font-semibold tracking-tight">Workforce overview</h2>
        <DashboardLink href="/analytics" label="Full analytics" />
      </div>
      <div className="grid gap-4 @min-[66rem]:grid-cols-[1.2fr_1fr]">
        <div className="grid gap-3 @min-[21rem]:grid-cols-2 @min-[34rem]:grid-cols-3">
          <StatCard label="Headcount" value={s.headcount} hint={`+${s.newHiresThisMonth} this month`} icon={Users} />
          <StatCard label="Present today" value={s.presentToday} hint={`${s.headcount ? Math.round((s.presentToday / s.headcount) * 100) : 0}% of workforce`} icon={UserCheck} tone="success" />
          <StatCard label="On leave today" value={s.onLeaveToday} icon={CalendarX2} tone="info" />
          <StatCard label="Open positions" value={s.openPositions} icon={Briefcase} tone="primary" />
          <StatCard label="Attrition (12m)" value={`${s.attritionRate12m}%`} hint={`${s.onNotice} serving notice`} icon={TrendingDown} tone="warning" />
          <StatCard label="Pending approvals" value={s.pendingApprovals} hint="Across the organization" icon={Clock3} tone="danger" />
        </div>
        <Card className="min-w-0">
          <CardHeader title="Headcount trend" description="Employees on payroll at each month end · Last 12 months" />
          <CardContent className="px-3 pb-3 sm:px-4">
            <TrendChart data={data.trend} xKey="month" yKey="headcount" name="Headcount" height={190} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

export function Dashboard() {
  const { user, can, isManager } = useAccess();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const hasProfile = Boolean(user?.employee);
  const firstName = user?.employee?.firstName ?? (user?.isPlatformSupport ? 'admin' : 'there');

  return (
    <div className="@container space-y-7">
      <header className="flex flex-col gap-4 border-b border-border pb-5 @min-[55rem]:flex-row @min-[55rem]:items-center @min-[55rem]:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance">{greeting()}, {firstName}</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        {hasProfile && <div className="grid grid-cols-2 gap-2 @min-[30rem]:flex @min-[30rem]:flex-wrap" role="group" aria-label="Quick actions">
          <Button onClick={() => setLeaveOpen(true)}><CalendarPlus className="h-4 w-4" /> Time off</Button>
          <LinkButton href="/expenses?new=1" variant="outline"><Wallet className="h-4 w-4" /> Expense</LinkButton>
          <LinkButton href="/helpdesk?new=1" variant="outline"><LifeBuoy className="h-4 w-4" /> Ask HR</LinkButton>
          <LinkButton href="/engagement?kudos=1" variant="outline"><HandHeart className="h-4 w-4" /> Give kudos</LinkButton>
        </div>}
      </header>

      {hasProfile ? <>
      <AcknowledgmentsWidget />

      <div className="grid gap-4 @min-[46rem]:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <ClockCard />
        <Card>
          <CardHeader title="Leave balance" description={`${new Date().getFullYear()} entitlement`} action={<DashboardLink href="/leave" label="Manage leave" />} />
          <CardContent>
            <BalanceCards compact />
          </CardContent>
        </Card>
      </div>
      </> : (
        <Card>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {user?.isPlatformSupport
                ? 'You are viewing this workspace as platform support. Personal widgets (attendance, leave, tasks) are hidden because this account has no employee profile here.'
                : 'Your account is not linked to an employee profile yet, so personal widgets are hidden. Ask an HR admin to link it.'}
            </p>
          </CardContent>
        </Card>
      )}

      {can(PERMISSIONS.ANALYTICS_VIEW) && <WorkforceSnapshot />}

      {(hasProfile || isManager) && <section aria-labelledby="activity-heading" className="space-y-3">
        <h2 id="activity-heading" className="text-lg font-semibold tracking-tight">{isManager ? 'Team and personal activity' : 'My work'}</h2>
        <div className="grid gap-4 @min-[40rem]:grid-cols-2">
          {isManager && <ApprovalsWidget />}
          {isManager && <TeamTodayWidget />}
          {hasProfile && <MyTasksWidget />}
          {hasProfile && <GoalsWidget />}
        </div>
      </section>}

      <section aria-labelledby="updates-heading" className="space-y-3">
        <h2 id="updates-heading" className="text-lg font-semibold tracking-tight">Company updates</h2>
        <div className="grid gap-4 @min-[54rem]:grid-cols-3">
          <AnnouncementsWidget />
          <CelebrationsWidget />
          <HolidaysWidget />
        </div>
      </section>

      {hasProfile && <ApplyLeaveModal open={leaveOpen} onClose={() => setLeaveOpen(false)} />}
    </div>
  );
}

import { BarChart3, Banknote, Inbox, Users } from 'lucide-react';
import { Logo } from '@/components/brand';
import Image from 'next/image';

const PHOTOS = [
  { file: 'handshake', alt: 'Two people shaking hands across a desk' },
  { file: 'conversation', alt: 'A colleague listening during an interview' },
  { file: 'team-meeting', alt: 'Three colleagues meeting around a conference table' },
  { file: 'planning', alt: 'Colleagues discussing a plan beside a laptop' },
  { file: 'interview', alt: 'An interviewer taking notes during a conversation' },
];

const HIGHLIGHTS = [
  { icon: Users, title: 'People & talent', text: 'Recruitment, onboarding and employee development.' },
  { icon: Inbox, title: 'Approvals', text: 'One inbox for leave, expenses and hiring requests.' },
  { icon: Banknote, title: 'Payroll', text: 'Salary structures, deductions and payroll runs.' },
  { icon: BarChart3, title: 'Workforce analytics', text: 'Headcount, attrition and engagement trends.' },
];

const STATS = [
  ['25', 'Integrated modules'],
  ['8', 'Role-based workspaces'],
  ['5', 'Approval workflows'],
];

export function LoginShowcase() {
  return (
    <section aria-labelledby="workspace-title" className="glass-panel order-last flex min-w-0 flex-col border-border bg-primary-soft/60 lg:order-first lg:border-r">
      <div className="flex flex-1 flex-col px-6 py-5 lg:p-8 xl:px-12">
        <div className="hidden lg:block"><Logo /></div>
        <div className="mx-auto my-auto w-full max-w-xl lg:mx-0 lg:py-7">
          <h2 id="workspace-title" className="text-xl font-semibold tracking-tight text-primary lg:text-5xl">
            People operations
          </h2>
          <div className="mt-4 grid aspect-[2.5] grid-cols-4 grid-rows-2 gap-1.5 overflow-hidden rounded-lg">
            {PHOTOS.map(({ file, alt }, index) => (
              <div key={file} className={index === 0 ? 'relative col-span-2 row-span-2' : 'relative'}>
                <Image src={`/landing/${file}.webp`} alt={alt} fill unoptimized className="object-cover" />
              </div>
            ))}
          </div>
          <ul className="mt-6 hidden grid-cols-2 gap-x-8 gap-y-4 lg:grid">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="border-t border-primary/20 pt-4">
                <Icon aria-hidden className="mb-3 size-5 text-primary" strokeWidth={1.6} />
                <p className="text-sm font-semibold text-foreground">{title}</p>
                <p className="mt-1 max-w-56 text-[13px] leading-5 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <dl className="hidden grid-cols-3 divide-x divide-input border-t border-input pt-5 lg:grid">
          {STATS.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end px-4 first:pl-0 last:pr-0">
              <dt className="mt-1 text-xs text-muted-foreground">{label}</dt>
              <dd className="tabular text-2xl leading-none font-semibold tracking-tight text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <footer className="hidden border-t border-border px-10 py-4 text-xs text-muted-foreground lg:block xl:px-14">
        © {new Date().getFullYear()} Segue. All rights reserved.
      </footer>
    </section>
  );
}

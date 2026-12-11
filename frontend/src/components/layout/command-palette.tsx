'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, CornerDownLeft, Search, User } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '@/components/ui/misc';
import { useAccess } from '@/features/auth/api';
import type { LookupEmployee } from '@/features/employees/types';
import { get } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { NAVIGATION } from './nav-config';
import { WorkspaceDialog } from './workspace-dialog';

interface Result {
  key: string;
  label: string;
  hint: string;
  href: string;
  person?: LookupEmployee;
  icon?: (typeof NAVIGATION)[number]['items'][number]['icon'];
}

/** ⌘K / Ctrl+K global search across pages and people. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { user } = useAccess();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const q = query.trim();
  const { data: people = [], isFetching } = useQuery({
    queryKey: ['lookup', q],
    queryFn: () => get<LookupEmployee[]>('/employees/lookup', { search: q }),
    enabled: q.length >= 2,
    staleTime: 60_000,
  });

  const results = useMemo<Result[]>(() => {
    const perms = user?.permissions ?? [];
    const pages = NAVIGATION.flatMap((s) => s.items.map((i) => ({ ...i, section: s.title })))
      .filter((i) => !i.anyOf || i.anyOf.some((p) => perms.includes(p)))
      .filter((i) => !q || `${i.label} ${i.keywords ?? ''}`.toLowerCase().includes(q.toLowerCase()))
      .slice(0, q ? 6 : 8)
      .map((i) => ({ key: i.href, label: i.label, hint: i.section, href: i.href, icon: i.icon }));
    const persons = people.slice(0, 6).map((p) => ({
      key: p.id,
      label: p.fullName,
      hint: [p.designation, p.employeeCode].filter(Boolean).join(' · '),
      href: `/employees/${p.id}`,
      person: p,
    }));
    return [...persons, ...pages];
  }, [q, people, user]);

  const selected = Math.min(active, results.length - 1);
  useEffect(() => {
    listRef.current?.children[selected]?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const go = (r?: Result) => {
    if (!r) return;
    onClose();
    router.push(r.href);
  };

  return (
    <WorkspaceDialog label="Search workspace" onClose={onClose} className="px-3 pt-[8dvh] sm:px-4 sm:pt-[12dvh]">
      <div className="glass-panel glass-overlay mx-auto flex max-h-[80dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl motion-safe:transition-[translate,opacity] motion-safe:duration-150 motion-safe:ease-out motion-safe:starting:translate-y-1 motion-safe:starting:opacity-0">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            role="combobox"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls="workspace-search-results"
            aria-activedescendant={selected >= 0 ? `workspace-result-${selected}` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive(Math.max(0, Math.min(selected + 1, results.length - 1)));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive(Math.max(selected - 1, 0));
              }
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) go(results[selected]);
            }}
            placeholder="Search people and pages…"
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            aria-label="Search people and pages"
          />
          <button onClick={onClose} className="cursor-pointer rounded border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted" aria-label="Close search">Esc</button>
        </div>
        <ul ref={listRef} id="workspace-search-results" role="listbox" aria-label="Search results" className="scrollbar-thin min-h-0 max-h-96 overflow-y-auto overscroll-contain p-2 empty:p-0">
          {results.map((r, i) => (
            <li
              key={r.key}
              role="option"
              id={`workspace-result-${i}`}
              aria-selected={i === selected}
              onMouseMove={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(r)}
              className={cn('flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left', i === selected && 'bg-primary-soft')}
            >
              {r.person ? (
                <Avatar name={r.person.fullName} src={r.person.avatarUrl} size="xs" />
              ) : r.icon ? (
                <r.icon className="h-4 w-4 text-muted-foreground" />
              ) : (
                <User className="h-4 w-4" />
              )}
              <span className="flex-1 truncate text-sm">{r.label}</span>
              <span className="max-w-[38%] truncate text-xs text-muted-foreground">{r.hint}</span>
              <CornerDownLeft aria-hidden className={cn('size-3.5 shrink-0 text-muted-foreground', i !== selected && 'invisible')} />
            </li>
          ))}
        </ul>
        {results.length === 0 && <p role="status" className="px-3 py-8 text-center text-sm text-muted-foreground">{isFetching ? 'Searching…' : `No results for “${q}”`}</p>}
        <div aria-hidden className="hidden items-center gap-4 border-t border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground sm:flex">
          <span className="flex items-center gap-1"><ArrowUp className="size-3" /><ArrowDown className="size-3" /> Navigate</span>
          <span className="flex items-center gap-1"><CornerDownLeft className="size-3" /> Open</span>
        </div>
      </div>
    </WorkspaceDialog>
  );
}

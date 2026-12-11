'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RootProfile } from '@/features/auth/types';
import { api, get, patch, post } from '@/lib/api-client';

export type WorkspaceStatus = 'ACTIVE' | 'SUSPENDED';
export type WorkspacePlan = 'STARTER' | 'GROWTH' | 'ENTERPRISE';
export const PLANS: WorkspacePlan[] = ['STARTER', 'GROWTH', 'ENTERPRISE'];

export interface WorkspaceStats {
  employees: number;
  employeesByStatus: Record<string, number>;
  users: number;
  activeUsers: number;
  departments: number;
  pendingApprovals: number;
  openTickets: number;
  joinersLast30: number;
  exitsLast30: number;
  lastActivityAt: string | null;
  joinsByMonth: Record<string, number>;
}

export interface Workspace {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  slug: string;
  status: WorkspaceStatus;
  plan: WorkspacePlan;
  seatLimit: number | null;
  industry: string | null;
  country: string | null;
  contactName: string | null;
  contactEmail: string | null;
  notes: string | null;
  suspendedAt: string | null;
  lastActivityAt: string | null;
  stats: WorkspaceStats | null;
}

export interface PlatformActivity {
  id: string;
  createdAt: string;
  actorEmail: string;
  action: string;
  workspaceId: string | null;
  workspaceName: string | null;
  details: Record<string, unknown> | null;
  ip: string | null;
}

export interface Overview {
  totals: {
    workspaces: number;
    active: number;
    suspended: number;
    newThisMonth: number;
    employees: number;
    users: number;
    activeUsers: number;
    pendingApprovals: number;
    openTickets: number;
    joinersLast30: number;
    exitsLast30: number;
    unhealthy: number;
  };
  workspaceGrowth: { month: string; created: number; total: number }[];
  hiring: { month: string; joiners: number }[];
  byPlan: { name: string; value: number }[];
  byIndustry: { name: string; value: number }[];
  byCountry: { name: string; value: number }[];
  workspaces: Workspace[];
  recentActivity: PlatformActivity[];
}

export interface WorkspaceDetail extends Workspace {
  admins: { id: string; email: string; name: string; isActive: boolean; lastLoginAt: string | null; mustChangePassword: boolean }[];
  settings: { companyName: string; currency: string; timezone: string; emailDomain: string; employeeCodePrefix: string } | null;
  departments: { name: string; value: number }[];
  recentAudit: { id: string; createdAt: string; userEmail: string | null; action: string; resource: string; statusCode: number }[];
  platformActivity: PlatformActivity[];
}

export interface CreateWorkspaceInput {
  name: string;
  slug?: string;
  plan?: WorkspacePlan;
  seatLimit?: number | null;
  industry?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  notes?: string;
  adminFirstName: string;
  adminLastName: string;
  adminEmail: string;
  adminPassword?: string;
}

export interface CreatedWorkspace {
  workspace: Workspace;
  admin: { email: string; employeeCode: string; temporaryPassword: string };
}

const KEY = ['platform'] as const;

export const useRootSession = () =>
  useQuery({ queryKey: [...KEY, 'me'], queryFn: () => get<RootProfile>('/platform/auth/me'), retry: false, staleTime: 5 * 60_000 });

export const useOverview = () => useQuery({ queryKey: [...KEY, 'overview'], queryFn: () => get<Overview>('/platform/overview'), refetchInterval: 60_000 });

export const useWorkspaces = () => useQuery({ queryKey: [...KEY, 'workspaces'], queryFn: () => get<Workspace[]>('/platform/workspaces') });

export const useWorkspace = (id: string) =>
  useQuery({ queryKey: [...KEY, 'workspaces', id], queryFn: () => get<WorkspaceDetail>(`/platform/workspaces/${id}`) });

export const useActivity = (query: { page: number; workspaceId?: string; action?: string }) =>
  useQuery({
    queryKey: [...KEY, 'activity', query],
    queryFn: () => get<{ data: PlatformActivity[]; meta: { total: number; page: number; totalPages: number } }>('/platform/activity', { limit: 25, ...query }),
  });

export const checkSlug = (slug: string) => get<{ slug: string; available: boolean }>('/platform/workspaces/slug-available', { slug });

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KEY });
}

export function useCreateWorkspace() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (body: CreateWorkspaceInput) => post<CreatedWorkspace>('/platform/workspaces', body), onSuccess: invalidate });
}

export function useUpdateWorkspace() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, ...body }: Partial<Workspace> & { id: string }) => patch<Workspace>(`/platform/workspaces/${id}`, body), onSuccess: invalidate });
}

export function useSetWorkspaceStatus() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: WorkspaceStatus }) => patch<Workspace>(`/platform/workspaces/${id}/status`, { status }), onSuccess: invalidate });
}

export function useDeleteWorkspace() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, confirmSlug }: { id: string; confirmSlug: string }) => api(`/platform/workspaces/${id}`, { method: 'DELETE', body: { confirmSlug } }), onSuccess: invalidate });
}

export function useAddAdmin() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; firstName: string; lastName: string; email: string }) =>
      post<{ email: string; promoted: boolean; temporaryPassword?: string }>(`/platform/workspaces/${id}/admins`, body),
    onSuccess: invalidate,
  });
}

export function useResetAdmin() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, userId }: { id: string; userId: string }) => post<{ email: string; temporaryPassword: string }>(`/platform/workspaces/${id}/admins/${userId}/reset-password`),
    onSuccess: invalidate,
  });
}

/** Open a workspace as its super admin, then go to its dashboard. */
export function useEnterWorkspace() {
  return useMutation({
    mutationFn: (id: string) => post<{ workspace: { name: string } }>(`/platform/workspaces/${id}/enter`),
    // A full page load, so nothing cached from the platform console leaks into the workspace view.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    onSuccess: () => window.location.assign('/dashboard'),
  });
}

export function useRootLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => post('/platform/auth/logout'),
    onSettled: () => {
      qc.clear();
      window.location.replace('/login');
    },
  });
}

export function useRootChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) => post('/platform/auth/change-password', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'me'] }),
  });
}

export function useRootUpdateName() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => patch<RootProfile>('/platform/auth/me', { name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'me'] }),
  });
}

/** Labels for platform log actions. */
export const ACTION_LABELS: Record<string, string> = {
  ROOT_SIGN_IN: 'Signed in',
  ROOT_SETUP: 'Set up the root account',
  ROOT_PASSWORD_CHANGED: 'Changed root password',
  WORKSPACE_CREATED: 'Created workspace',
  WORKSPACE_UPDATED: 'Updated workspace',
  WORKSPACE_SUSPENDED: 'Suspended workspace',
  WORKSPACE_ACTIVATED: 'Reactivated workspace',
  WORKSPACE_DELETED: 'Deleted workspace',
  ADMIN_ADDED: 'Added workspace admin',
  ADMIN_PASSWORD_RESET: 'Reset admin password',
  SUPPORT_ACCESS: 'Opened workspace (support)',
};

export const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });

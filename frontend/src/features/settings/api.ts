'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Permission, Role } from '@/features/auth/types';
import type { EmployeeMini } from '@/features/employees/types';
import { del, get, patch, post, type Paginated } from '@/lib/api-client';

export interface UserAccount {
  id: string;
  email: string;
  roles: Role[];
  customRoles: CustomRole[];
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  employee: EmployeeMini | null;
}

export interface CustomRole {
  id: string;
  name: string;
  description: string | null;
  color: string;
  inheritsRoles: Role[];
  permissions: Permission[];
  isActive: boolean;
  userCount?: number;
}

export interface PermissionInfo {
  permission: Permission;
  group: string;
  label: string;
  description: string;
}

export interface RolesOverview {
  builtIn: { role: Role; description: string; permissions: Permission[] }[];
  custom: CustomRole[];
  permissions: PermissionInfo[];
}

export type CustomRoleInput = Pick<CustomRole, 'name' | 'description' | 'color' | 'inheritsRoles' | 'permissions' | 'isActive'>;

export const useUsers = (query: { page: number; search?: string; role?: string; customRoleId?: string }) =>
  useQuery({ queryKey: ['users', query], queryFn: () => get<Paginated<UserAccount>>('/users', { limit: 15, ...query }), placeholderData: keepPreviousData });

export const useRoles = () => useQuery({ queryKey: ['users', 'roles'], queryFn: () => get<RolesOverview>('/roles') });

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['users'] });
}

export function useUpdateRoles() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, roles, customRoleIds }: { id: string; roles: Role[]; customRoleIds: string[] }) => patch(`/users/${id}/roles`, { roles, customRoleIds }), onSuccess: invalidate });
}

export function useSetUserStatus() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => patch(`/users/${id}/status`, { isActive }), onSuccess: invalidate });
}

export function useResetPassword() {
  return useMutation({ mutationFn: (id: string) => post<{ temporaryPassword: string }>(`/users/${id}/reset-password`) });
}

export function useSaveCustomRole() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...body }: CustomRoleInput & { id?: string }) => (id ? patch<CustomRole>(`/roles/custom/${id}`, body) : post<CustomRole>('/roles/custom', body)),
    onSuccess: invalidate,
  });
}

export function useDeleteCustomRole() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (id: string) => del(`/roles/custom/${id}`), onSuccess: invalidate });
}

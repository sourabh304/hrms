/**
 * Role-based access control model.
 *
 * Every authenticated user gets employee self-service by default. Roles grant
 * additional permissions; team-level (manager) access is derived from the
 * reporting hierarchy at query time rather than from a permission.
 */
export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  HR_ADMIN = 'HR_ADMIN',
  PAYROLL_ADMIN = 'PAYROLL_ADMIN',
  RECRUITER = 'RECRUITER',
  FINANCE = 'FINANCE',
  IT_ADMIN = 'IT_ADMIN',
  MANAGER = 'MANAGER',
  EMPLOYEE = 'EMPLOYEE',
}

export enum Permission {
  EMPLOYEE_READ = 'employee:read',
  EMPLOYEE_WRITE = 'employee:write',
  ORG_MANAGE = 'org:manage',
  ATTENDANCE_MANAGE = 'attendance:manage',
  LEAVE_MANAGE = 'leave:manage',
  PAYROLL_MANAGE = 'payroll:manage',
  RECRUITMENT_MANAGE = 'recruitment:manage',
  ONBOARDING_MANAGE = 'onboarding:manage',
  OFFBOARDING_MANAGE = 'offboarding:manage',
  PERFORMANCE_MANAGE = 'performance:manage',
  LEARNING_MANAGE = 'learning:manage',
  EXPENSE_MANAGE = 'expense:manage',
  ASSET_MANAGE = 'asset:manage',
  HELPDESK_MANAGE = 'helpdesk:manage',
  ANNOUNCEMENT_MANAGE = 'announcement:manage',
  ENGAGEMENT_MANAGE = 'engagement:manage',
  DOCUMENT_MANAGE = 'document:manage',
  ANALYTICS_VIEW = 'analytics:view',
  AUDIT_VIEW = 'audit:view',
  USER_MANAGE = 'user:manage',
  WORKFLOW_MANAGE = 'workflow:manage',
  ROLE_MANAGE = 'role:manage',
}

const ALL_PERMISSIONS = Object.values(Permission);

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.SUPER_ADMIN]: ALL_PERMISSIONS,
  [Role.HR_ADMIN]: ALL_PERMISSIONS.filter((p) => p !== Permission.AUDIT_VIEW && p !== Permission.ROLE_MANAGE),
  [Role.PAYROLL_ADMIN]: [
    Permission.EMPLOYEE_READ,
    Permission.PAYROLL_MANAGE,
    Permission.ANALYTICS_VIEW,
  ],
  [Role.RECRUITER]: [
    Permission.EMPLOYEE_READ,
    Permission.RECRUITMENT_MANAGE,
    Permission.ONBOARDING_MANAGE,
  ],
  [Role.FINANCE]: [
    Permission.EMPLOYEE_READ,
    Permission.EXPENSE_MANAGE,
    Permission.ANALYTICS_VIEW,
  ],
  [Role.IT_ADMIN]: [
    Permission.EMPLOYEE_READ,
    Permission.ASSET_MANAGE,
    Permission.HELPDESK_MANAGE,
  ],
  [Role.MANAGER]: [Permission.EMPLOYEE_READ],
  [Role.EMPLOYEE]: [Permission.EMPLOYEE_READ],
};

export function permissionsForRoles(roles: Role[]): Permission[] {
  const set = new Set<Permission>();
  for (const role of roles) {
    for (const p of ROLE_PERMISSIONS[role] ?? []) set.add(p);
  }
  return [...set];
}

/** Human-readable catalog used by the roles & permissions admin screens. */
export const PERMISSION_CATALOG: { permission: Permission; group: string; label: string; description: string }[] = [
  { permission: Permission.EMPLOYEE_READ, group: 'People', label: 'View employee directory', description: 'See the employee directory and work profiles.' },
  { permission: Permission.EMPLOYEE_WRITE, group: 'People', label: 'Manage employees', description: 'Add employees, edit job and personal details, see bank details.' },
  { permission: Permission.ORG_MANAGE, group: 'People', label: 'Manage organization', description: 'Departments, designations, locations, holidays and company settings.' },
  { permission: Permission.ATTENDANCE_MANAGE, group: 'Time', label: 'Manage attendance', description: 'Shifts, everyone\'s timesheets and attendance corrections.' },
  { permission: Permission.LEAVE_MANAGE, group: 'Time', label: 'Manage leave', description: 'Leave types, balances and everyone\'s leave requests.' },
  { permission: Permission.PAYROLL_MANAGE, group: 'Pay', label: 'Run payroll', description: 'Salary structures, payroll runs and all payslips.' },
  { permission: Permission.EXPENSE_MANAGE, group: 'Pay', label: 'Manage expenses', description: 'See all expense claims and mark them reimbursed.' },
  { permission: Permission.RECRUITMENT_MANAGE, group: 'Talent', label: 'Manage recruitment', description: 'Job openings, candidates, interviews and offers.' },
  { permission: Permission.ONBOARDING_MANAGE, group: 'Talent', label: 'Manage onboarding', description: 'Onboarding templates and new-hire journeys.' },
  { permission: Permission.OFFBOARDING_MANAGE, group: 'Talent', label: 'Manage offboarding', description: 'Resignations, exit interviews and clearance.' },
  { permission: Permission.PERFORMANCE_MANAGE, group: 'Talent', label: 'Manage performance', description: 'Review cycles, calibration and company goals.' },
  { permission: Permission.LEARNING_MANAGE, group: 'Talent', label: 'Manage learning', description: 'Course catalog and training assignments.' },
  { permission: Permission.ASSET_MANAGE, group: 'Operations', label: 'Manage assets', description: 'Asset inventory and assignments.' },
  { permission: Permission.HELPDESK_MANAGE, group: 'Operations', label: 'Manage helpdesk', description: 'Work on HR and IT tickets.' },
  { permission: Permission.DOCUMENT_MANAGE, group: 'Operations', label: 'Manage documents', description: 'Publish policies and see all uploaded files.' },
  { permission: Permission.ANNOUNCEMENT_MANAGE, group: 'Engagement', label: 'Manage announcements', description: 'Publish company announcements.' },
  { permission: Permission.ENGAGEMENT_MANAGE, group: 'Engagement', label: 'Manage engagement', description: 'Pulse surveys and eNPS results.' },
  { permission: Permission.ANALYTICS_VIEW, group: 'Insights', label: 'View analytics', description: 'Headcount, attrition, leave and payroll reports.' },
  { permission: Permission.AUDIT_VIEW, group: 'Insights', label: 'View audit logs', description: 'Every change made in the workspace.' },
  { permission: Permission.USER_MANAGE, group: 'Administration', label: 'Manage users', description: 'User accounts, role assignment and password resets.' },
  { permission: Permission.WORKFLOW_MANAGE, group: 'Administration', label: 'Manage approval workflows', description: 'Edit approval chains for each business process.' },
  { permission: Permission.ROLE_MANAGE, group: 'Administration', label: 'Manage custom roles', description: 'Create and edit custom roles. Super admins only by default.' },
];

/** Built-in roles with a short description for the admin screens. */
export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  [Role.SUPER_ADMIN]: 'Full access to everything in the workspace.',
  [Role.HR_ADMIN]: 'All HR modules, users and settings. No audit logs or custom roles.',
  [Role.PAYROLL_ADMIN]: 'Payroll runs, salary structures and payslips.',
  [Role.RECRUITER]: 'Hiring pipeline and onboarding of new hires.',
  [Role.FINANCE]: 'Expense verification and reimbursement.',
  [Role.IT_ADMIN]: 'Assets and IT helpdesk tickets.',
  [Role.MANAGER]: 'Approvals and reports for their team (from the reporting line).',
  [Role.EMPLOYEE]: 'Self-service: profile, attendance, leave, payslips, expenses.',
};

/** Effective roles and permissions from built-in roles plus active custom roles. */
export function effectiveAccess(user: {
  roles: Role[];
  customRoles?: { isActive: boolean; inheritsRoles: Role[]; permissions: Permission[] }[] | null;
}): { roles: Role[]; permissions: Permission[] } {
  const custom = (user.customRoles ?? []).filter((r) => r.isActive);
  const roles = [...new Set([...user.roles, ...custom.flatMap((r) => r.inheritsRoles)])];
  const permissions = new Set(permissionsForRoles(roles));
  for (const r of custom) for (const p of r.permissions) permissions.add(p);
  return { roles, permissions: [...permissions] };
}

/**
 * Starter configuration every new workspace gets, so it works on day one:
 * leave types, a default shift and onboarding/offboarding checklists.
 * This is configuration, not demo data: there are no sample employees or records.
 */
export const DEFAULT_SHIFT = {
  name: 'General',
  code: 'GEN',
  startTime: '09:00',
  endTime: '18:00',
  graceMinutes: 15,
  breakMinutes: 60,
  isDefault: true,
};

export const DEFAULT_LEAVE_TYPES = [
  { code: 'AL', name: 'Annual Leave', annualQuota: 20, isPaid: true, carryForward: true, maxCarryForward: 5, color: '#6366f1', description: 'Planned vacation and personal time off.' },
  { code: 'SL', name: 'Sick Leave', annualQuota: 10, isPaid: true, color: '#ef4444', description: 'Illness or medical appointments.' },
  { code: 'CL', name: 'Casual Leave', annualQuota: 6, isPaid: true, color: '#f59e0b', maxConsecutiveDays: 3, description: 'Short, unplanned personal needs.' },
  { code: 'PL', name: 'Parental Leave', annualQuota: 30, isPaid: true, allowHalfDay: false, color: '#ec4899', description: 'Birth or adoption of a child.' },
  { code: 'BL', name: 'Bereavement Leave', annualQuota: 5, isPaid: true, allowHalfDay: false, color: '#64748b', description: 'Loss of an immediate family member.' },
  { code: 'LWP', name: 'Leave Without Pay', annualQuota: 0, isPaid: false, color: '#94a3b8', description: 'Unpaid leave; deducted from payroll as loss of pay.' },
];

export const DEFAULT_ONBOARDING_TASKS = [
  { title: 'Send welcome email and offer documents', category: 'Pre-boarding', assignee: 'HR', dueOffsetDays: -5 },
  { title: 'Provision laptop and peripherals', category: 'IT Setup', assignee: 'IT', dueOffsetDays: -2 },
  { title: 'Create email and system accounts', category: 'IT Setup', assignee: 'IT', dueOffsetDays: 0 },
  { title: 'Verify identity and employment documents', category: 'Compliance', assignee: 'HR', dueOffsetDays: 0 },
  { title: 'Assign an onboarding buddy', category: 'Team', assignee: 'MANAGER', dueOffsetDays: 0 },
  { title: 'Complete personal profile and bank details', category: 'Self-service', assignee: 'EMPLOYEE', dueOffsetDays: 1 },
  { title: 'Acknowledge company policies', category: 'Compliance', assignee: 'EMPLOYEE', dueOffsetDays: 3 },
  { title: 'Enroll in payroll and benefits', category: 'Payroll', assignee: 'FINANCE', dueOffsetDays: 5 },
  { title: 'Agree 30-60-90 day goals', category: 'Team', assignee: 'MANAGER', dueOffsetDays: 10 },
  { title: '30-day check-in', category: 'Engagement', assignee: 'HR', dueOffsetDays: 30 },
];

export const DEFAULT_OFFBOARDING_TASKS = [
  { title: 'Prepare knowledge-transfer plan', category: 'Handover', assignee: 'MANAGER', dueOffsetDays: -14 },
  { title: 'Complete exit interview', category: 'Exit', assignee: 'EMPLOYEE', dueOffsetDays: -5 },
  { title: 'Collect laptop, badge and peripherals', category: 'Assets', assignee: 'IT', dueOffsetDays: 0 },
  { title: 'Revoke system and building access', category: 'Security', assignee: 'IT', dueOffsetDays: 0 },
  { title: 'Process full and final settlement', category: 'Payroll', assignee: 'FINANCE', dueOffsetDays: 7 },
  { title: 'Issue experience and relieving letters', category: 'Documents', assignee: 'HR', dueOffsetDays: 7 },
];

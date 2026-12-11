-- Segue HRMS: remove old single-company demo data from the public schema.
-- Leaves platform tables (workspaces, workspace_members, root_admins, platform_audit_logs) and all ws_* schemas alone.

-- STEP 1: preview (read-only)
SELECT table_name,
       (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', table_name), false, true, '')))[1]::text::int AS row_count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- STEP 2: cleanup (run as one transaction)
BEGIN;

DROP TABLE IF EXISTS
  public.announcements,
  public.approval_requests,
  public.approval_steps,
  public.asset_assignments,
  public.assets,
  public.attendance_records,
  public.attendance_regularizations,
  public.audit_logs,
  public.candidates,
  public.company_settings,
  public.courses,
  public.custom_roles,
  public.departments,
  public.designations,
  public.document_acknowledgments,
  public.documents,
  public.employees,
  public.employment_events,
  public.enrollments,
  public.expense_claims,
  public.feedback,
  public.goals,
  public.holidays,
  public.interviews,
  public.job_applications,
  public.job_openings,
  public.journey_tasks,
  public.journey_templates,
  public.journeys,
  public.kudos,
  public.leave_balances,
  public.leave_requests,
  public.leave_types,
  public.locations,
  public.notifications,
  public.payroll_runs,
  public.payslips,
  public.performance_reviews,
  public.review_cycles,
  public.salary_structures,
  public.separations,
  public.shifts,
  public.stored_files,
  public.survey_responses,
  public.surveys,
  public.ticket_comments,
  public.tickets,
  public.users,
  public.workflow_policies,
  public.user_custom_roles
CASCADE;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT ty.typname FROM pg_type ty JOIN pg_namespace n ON n.oid = ty.typnamespace
    WHERE n.nspname = 'public' AND ty.typtype = 'e' AND ty.typname LIKE '%\_enum'
      AND ty.typname LIKE ANY (ARRAY['announcements\_%', 'approval_requests\_%', 'approval_steps\_%', 'asset_assignments\_%', 'assets\_%', 'attendance_records\_%', 'attendance_regularizations\_%', 'audit_logs\_%', 'candidates\_%', 'company_settings\_%', 'courses\_%', 'custom_roles\_%', 'departments\_%', 'designations\_%', 'document_acknowledgments\_%', 'documents\_%', 'employees\_%', 'employment_events\_%', 'enrollments\_%', 'expense_claims\_%', 'feedback\_%', 'goals\_%', 'holidays\_%', 'interviews\_%', 'job_applications\_%', 'job_openings\_%', 'journey_tasks\_%', 'journey_templates\_%', 'journeys\_%', 'kudos\_%', 'leave_balances\_%', 'leave_requests\_%', 'leave_types\_%', 'locations\_%', 'notifications\_%', 'payroll_runs\_%', 'payslips\_%', 'performance_reviews\_%', 'review_cycles\_%', 'salary_structures\_%', 'separations\_%', 'shifts\_%', 'stored_files\_%', 'survey_responses\_%', 'surveys\_%', 'ticket_comments\_%', 'tickets\_%', 'users\_%', 'workflow_policies\_%', 'user_custom_roles\_%'])
  LOOP
    EXECUTE format('DROP TYPE IF EXISTS public.%I CASCADE', t);
  END LOOP;
END $$;

COMMIT;

-- STEP 3: check (should list only platform tables, or nothing before db:sync)
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1;

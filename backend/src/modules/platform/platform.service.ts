import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { In, Not, Repository } from 'typeorm';
import { Role } from '../../common/auth/roles.js';
import { addDays, todayISO } from '../../common/utils/dates.js';
import { TenantConnections } from '../../tenancy/tenant-connections.service.js';
import { requireTenant } from '../../tenancy/tenant-context.js';
import { WorkspaceDirectory } from '../../tenancy/workspace-directory.service.js';
import { Shift } from '../attendance/entities/shift.entity.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { EmployeesService } from '../employees/employees.service.js';
import { Employee, EmployeeStatus, EMPLOYED_STATUSES } from '../employees/entities/employee.entity.js';
import { Ticket, TicketStatus } from '../helpdesk/entities/ticket.entity.js';
import { LeaveType } from '../leave/entities/leave-type.entity.js';
import { JourneyTemplate, JourneyType } from '../onboarding/entities/journey-template.entity.js';
import { CompanySettings } from '../organization/entities/company-settings.entity.js';
import { Department } from '../organization/entities/department.entity.js';
import { OrganizationService } from '../organization/organization.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { ApprovalRequest } from '../workflow/entities/approval-request.entity.js';
import { RequestStatus } from '../workflow/workflow.types.js';
import { WorkflowService } from '../workflow/workflow.service.js';
import {
  AddWorkspaceAdminDto,
  CreateWorkspaceDto,
  PlatformActivityQueryDto,
  UpdateWorkspaceDto,
} from './dto/platform.dto.js';
import { PlatformAuditLog } from './entities/platform-audit-log.entity.js';
import { Workspace, WorkspaceStatus } from './entities/workspace.entity.js';
import { RootAuthService, type RootPrincipal } from './root-auth.service.js';
import {
  DEFAULT_LEAVE_TYPES,
  DEFAULT_OFFBOARDING_TASKS,
  DEFAULT_ONBOARDING_TASKS,
  DEFAULT_SHIFT,
} from './workspace-defaults.js';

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
  /** Employees joined per month, oldest first, for the last 12 months (YYYY-MM). */
  joinsByMonth: Record<string, number>;
}

const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'workspace';

const lastMonths = (n: number) => {
  const out: string[] = [];
  const d = new Date();
  d.setUTCDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(m.toISOString().slice(0, 7));
  }
  return out;
};

const tempPassword = () => `Welcome-${randomBytes(5).toString('hex')}A1`;

/** Root console: create, inspect and manage workspaces. */
@Injectable()
export class PlatformService {
  private readonly logger = new Logger(PlatformService.name);

  constructor(
    @InjectRepository(Workspace) private readonly workspaces: Repository<Workspace>,
    @InjectRepository(PlatformAuditLog) private readonly activity: Repository<PlatformAuditLog>,
    private readonly connections: TenantConnections,
    private readonly directory: WorkspaceDirectory,
    private readonly rootAuth: RootAuthService,
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly employees: EmployeesService,
    private readonly org: OrganizationService,
    private readonly workflow: WorkflowService,
  ) {}

  // ── Read ─────────────────────────────────────────────

  async getOrFail(id: string) {
    const ws = await this.workspaces.findOne({ where: { id } });
    if (!ws) throw new NotFoundException('Workspace not found');
    return ws;
  }

  /** Live numbers from inside a workspace. Never throws: a broken workspace shows as null. */
  async statsFor(ws: Workspace): Promise<WorkspaceStats | null> {
    try {
      return await this.connections.run(ws, async () => {
        const ds = requireTenant().dataSource;
        const since30 = addDays(todayISO(), -30);
        const months = lastMonths(12);
        const [byStatusRows, users, activeUsers, departments, pendingApprovals, openTickets, joiners, exits, lastAudit, joinRows] =
          await Promise.all([
            ds.getRepository(Employee).createQueryBuilder('e').select('e.status', 'status').addSelect('COUNT(e.id)', 'n').groupBy('e.status').getRawMany<{ status: string; n: string }>(),
            ds.getRepository(User).count({ where: { isPlatformSupport: false } }),
            ds.getRepository(User).count({ where: { isPlatformSupport: false, isActive: true } }),
            ds.getRepository(Department).count(),
            ds.getRepository(ApprovalRequest).count({ where: { status: RequestStatus.PENDING } }),
            ds.getRepository(Ticket).count({ where: { status: Not(In([TicketStatus.RESOLVED, TicketStatus.CLOSED])) } }),
            ds.getRepository(Employee).createQueryBuilder('e').where('e.dateOfJoining >= :d', { d: since30 }).getCount(),
            ds.getRepository(Employee).createQueryBuilder('e').where('e.dateOfExit >= :d', { d: since30 }).getCount(),
            ds.getRepository(AuditLog).find({ order: { createdAt: 'DESC' }, take: 1, select: { id: true, createdAt: true } }),
            ds.getRepository(Employee).createQueryBuilder('e').select('e.dateOfJoining', 'd').where('e.dateOfJoining >= :d', { d: `${months[0]}-01` }).getRawMany<{ d: string | Date }>(),
          ]);
        const employeesByStatus = Object.fromEntries(byStatusRows.map((r) => [r.status, Number(r.n)]));
        const joinsByMonth = Object.fromEntries(months.map((m) => [m, 0]));
        for (const r of joinRows) {
          const key = (r.d instanceof Date ? r.d.toISOString() : String(r.d)).slice(0, 7);
          if (key in joinsByMonth) joinsByMonth[key]++;
        }
        return {
          employees: EMPLOYED_STATUSES.reduce((sum, s) => sum + (employeesByStatus[s] ?? 0), 0),
          employeesByStatus,
          users,
          activeUsers,
          departments,
          pendingApprovals,
          openTickets,
          joinersLast30: joiners,
          exitsLast30: exits,
          lastActivityAt: lastAudit[0]?.createdAt?.toISOString() ?? ws.lastActivityAt?.toISOString() ?? null,
          joinsByMonth,
        };
      });
    } catch (err) {
      this.logger.warn(`Stats for workspace ${ws.slug} failed: ${(err as Error).message}`);
      return null;
    }
  }

  async list() {
    const all = await this.workspaces.find({ order: { createdAt: 'DESC' } });
    const stats = await Promise.all(all.map((w) => this.statsFor(w)));
    return all.map((w, i) => ({ ...w, stats: stats[i] }));
  }

  /** Everything the root dashboard shows on its home page. */
  async overview() {
    const list = await this.list();
    const months = lastMonths(12);
    const sum = (f: (s: WorkspaceStats) => number) => list.reduce((n, w) => n + (w.stats ? f(w.stats) : 0), 0);
    const thisMonth = months[months.length - 1];

    const workspaceGrowth = months.map((m) => ({
      month: m,
      created: list.filter((w) => w.createdAt.toISOString().slice(0, 7) === m).length,
      total: list.filter((w) => w.createdAt.toISOString().slice(0, 7) <= m).length,
    }));
    const hiring = months.map((m) => ({ month: m, joiners: sum((s) => s.joinsByMonth[m] ?? 0) }));
    const countBy = (key: (w: Workspace) => string | null) => {
      const map = new Map<string, number>();
      for (const w of list) {
        const k = key(w) || 'Not set';
        map.set(k, (map.get(k) ?? 0) + 1);
      }
      return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    };

    return {
      totals: {
        workspaces: list.length,
        active: list.filter((w) => w.status === WorkspaceStatus.ACTIVE).length,
        suspended: list.filter((w) => w.status === WorkspaceStatus.SUSPENDED).length,
        newThisMonth: list.filter((w) => w.createdAt.toISOString().slice(0, 7) === thisMonth).length,
        employees: sum((s) => s.employees),
        users: sum((s) => s.users),
        activeUsers: sum((s) => s.activeUsers),
        pendingApprovals: sum((s) => s.pendingApprovals),
        openTickets: sum((s) => s.openTickets),
        joinersLast30: sum((s) => s.joinersLast30),
        exitsLast30: sum((s) => s.exitsLast30),
        unhealthy: list.filter((w) => !w.stats).length,
      },
      workspaceGrowth,
      hiring,
      byPlan: countBy((w) => w.plan),
      byIndustry: countBy((w) => w.industry),
      byCountry: countBy((w) => w.country),
      workspaces: list,
      recentActivity: await this.activity.find({ order: { createdAt: 'DESC' }, take: 12 }),
    };
  }

  /** One workspace with its live stats, admins, departments and latest audit entries. */
  async detail(id: string) {
    const ws = await this.getOrFail(id);
    const stats = await this.statsFor(ws);
    const inside = await this.connections
      .run(ws, async () => {
        const ds = requireTenant().dataSource;
        const [admins, settings, departments, recentAudit] = await Promise.all([
          ds
            .getRepository(User)
            .createQueryBuilder('u')
            .leftJoinAndSelect('u.employee', 'e')
            .where('u.isPlatformSupport = :s', { s: false })
            .andWhere('u.roles LIKE :r', { r: `%${Role.SUPER_ADMIN}%` })
            .orderBy('u.createdAt', 'ASC')
            .getMany(),
          ds.getRepository(CompanySettings).find({ take: 1 }),
          ds
            .getRepository(Employee)
            .createQueryBuilder('e')
            .leftJoin('e.department', 'd')
            .select("COALESCE(d.name, 'No department')", 'name')
            .addSelect('COUNT(e.id)', 'value')
            .where('e.status IN (:...st)', { st: EMPLOYED_STATUSES })
            .groupBy('d.name')
            .getRawMany<{ name: string; value: string }>(),
          ds.getRepository(AuditLog).find({ order: { createdAt: 'DESC' }, take: 15 }),
        ]);
        return {
          admins: admins
            .filter((u) => u.roles.includes(Role.SUPER_ADMIN))
            .map((u) => ({
              id: u.id,
              email: u.email,
              name: u.employee ? `${u.employee.firstName} ${u.employee.lastName}` : u.email,
              isActive: u.isActive,
              lastLoginAt: u.lastLoginAt,
              mustChangePassword: u.mustChangePassword,
            })),
          settings: settings[0] ?? null,
          departments: departments.map((d) => ({ name: d.name, value: Number(d.value) })).sort((a, b) => b.value - a.value),
          recentAudit: recentAudit.map(({ payload, ...rest }) => rest),
        };
      })
      .catch((err: Error) => {
        this.logger.warn(`Detail for ${ws.slug} failed: ${err.message}`);
        return { admins: [], settings: null, departments: [], recentAudit: [] };
      });
    const activity = await this.activity.find({ where: { workspaceId: id }, order: { createdAt: 'DESC' }, take: 15 });
    return { ...ws, stats, ...inside, platformActivity: activity };
  }

  async activityLog(query: PlatformActivityQueryDto) {
    const qb = this.activity
      .createQueryBuilder('a')
      .orderBy('a.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);
    if (query.workspaceId) qb.andWhere('a.workspaceId = :w', { w: query.workspaceId });
    if (query.action) qb.andWhere('a.action = :a', { a: query.action });
    const [data, total] = await qb.getManyAndCount();
    return { data, meta: { total, page: query.page, limit: query.limit, totalPages: Math.max(1, Math.ceil(total / query.limit)) } };
  }

  async slugAvailable(slug: string) {
    return { slug, available: !(await this.workspaces.exists({ where: { slug: slug.toLowerCase() } })) };
  }

  // ── Create ───────────────────────────────────────────

  /**
   * Provision a workspace: platform record, its own schema with all tables, starter
   * configuration and the first super admin. Rolls back everything if any step fails.
   */
  async create(dto: CreateWorkspaceDto, root: RootPrincipal, ip: string | null) {
    const slug = (dto.slug ?? slugify(dto.name)).toLowerCase();
    if (await this.workspaces.exists({ where: { slug } })) throw new ConflictException(`The address "${slug}" is already taken`);
    const adminEmail = dto.adminEmail.trim().toLowerCase();
    if (await this.rootAuth.isRootEmail(adminEmail)) throw new BadRequestException('The admin email cannot be the root account email');
    if (await this.directory.workspaceIdFor(adminEmail)) throw new BadRequestException('This email already has an account in another workspace');

    const dbKey = `ws_${randomBytes(6).toString('hex')}`;
    const ws = await this.workspaces.save(
      this.workspaces.create({
        name: dto.name.trim(),
        slug,
        dbKey,
        plan: dto.plan,
        seatLimit: dto.seatLimit ?? null,
        industry: dto.industry?.trim() || null,
        country: dto.country?.trim() || null,
        contactName: `${dto.adminFirstName} ${dto.adminLastName}`.trim(),
        contactEmail: adminEmail,
        notes: dto.notes?.trim() || null,
      }),
    );

    try {
      await this.connections.createSchema(dbKey);
      const password = dto.adminPassword ?? tempPassword();
      const admin = await this.connections.run(ws, async () => {
        await this.seedConfiguration(dto, adminEmail);
        const employee = await this.createAdmin({ firstName: dto.adminFirstName, lastName: dto.adminLastName, email: adminEmail }, password);
        // Templates last, so the first admin is not put through an onboarding journey.
        await this.seedJourneyTemplates();
        return employee;
      });
      await this.rootAuth.log(root, 'WORKSPACE_CREATED', ws, { slug, plan: ws.plan, admin: adminEmail }, ip);
      return {
        workspace: ws,
        admin: { email: adminEmail, employeeCode: admin.employeeCode, temporaryPassword: password, mustChangePassword: true },
      };
    } catch (err) {
      this.logger.error(`Provisioning ${slug} failed: ${(err as Error).message}`);
      await this.connections.dropSchema(dbKey).catch(() => undefined);
      await this.directory.removeWorkspace(ws.id).catch(() => undefined);
      await this.workspaces.delete(ws.id);
      this.connections.invalidate(ws);
      throw err;
    }
  }

  /** Company settings, approval workflows, shift and leave types. */
  private async seedConfiguration(dto: CreateWorkspaceDto, adminEmail: string) {
    const ds = requireTenant().dataSource;
    const settings = await this.org.getSettings();
    const prefix = dto.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'EMP';
    await ds.getRepository(CompanySettings).update(settings.id, {
      companyName: dto.name.trim(),
      emailDomain: adminEmail.split('@')[1] ?? settings.emailDomain,
      employeeCodePrefix: prefix,
      ...(dto.currency ? { currency: dto.currency.toUpperCase() } : {}),
      ...(dto.timezone ? { timezone: dto.timezone } : {}),
    });
    await this.workflow.ensureDefaultPolicies();
    const shifts = ds.getRepository(Shift);
    if (!(await shifts.count())) await shifts.save(shifts.create(DEFAULT_SHIFT));
    const leaveTypes = ds.getRepository(LeaveType);
    if (!(await leaveTypes.count())) await leaveTypes.save(DEFAULT_LEAVE_TYPES.map((t) => leaveTypes.create(t)));
  }

  private async seedJourneyTemplates() {
    const ds = requireTenant().dataSource;
    const templates = ds.getRepository(JourneyTemplate);
    if (!(await templates.count())) {
      await templates.save([
        templates.create({ name: 'Standard Onboarding', type: JourneyType.ONBOARDING, isDefault: true, description: 'New hire journey from pre-boarding to the 30-day check-in.', tasks: DEFAULT_ONBOARDING_TASKS as never }),
        templates.create({ name: 'Standard Offboarding', type: JourneyType.OFFBOARDING, isDefault: true, description: 'Exit clearance from knowledge transfer to relieving letter.', tasks: DEFAULT_OFFBOARDING_TASKS as never }),
      ]);
    }
  }

  /** Employee profile + super admin login, inside the current workspace. */
  private async createAdmin(input: { firstName: string; lastName: string; email: string }, password: string) {
    const employee = await this.employees.create(
      {
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        workEmail: input.email,
        dateOfJoining: todayISO(),
        status: EmployeeStatus.ACTIVE,
      },
      null,
    );
    await this.users.createAccount({
      email: input.email,
      password,
      roles: [Role.SUPER_ADMIN, Role.EMPLOYEE],
      employeeId: employee.id,
      mustChangePassword: true,
    });
    return employee;
  }

  // ── Update ───────────────────────────────────────────

  async update(id: string, dto: UpdateWorkspaceDto, root: RootPrincipal, ip: string | null) {
    const ws = await this.getOrFail(id);
    const before = { ...ws };
    Object.assign(ws, dto);
    if (dto.name) ws.name = dto.name.trim();
    const saved = await this.workspaces.save(ws);
    this.connections.invalidate(saved);
    const changed = Object.keys(dto).filter((k) => (before as Record<string, unknown>)[k] !== (saved as unknown as Record<string, unknown>)[k]);
    await this.rootAuth.log(root, 'WORKSPACE_UPDATED', saved, { changed }, ip);
    return saved;
  }

  async setStatus(id: string, status: WorkspaceStatus, root: RootPrincipal, ip: string | null) {
    const ws = await this.getOrFail(id);
    if (ws.status === status) return ws;
    ws.status = status;
    ws.suspendedAt = status === WorkspaceStatus.SUSPENDED ? new Date() : null;
    const saved = await this.workspaces.save(ws);
    this.connections.invalidate(saved);
    await this.rootAuth.log(root, status === WorkspaceStatus.SUSPENDED ? 'WORKSPACE_SUSPENDED' : 'WORKSPACE_ACTIVATED', saved, null, ip);
    return saved;
  }

  async remove(id: string, confirmSlug: string, root: RootPrincipal, ip: string | null) {
    const ws = await this.getOrFail(id);
    if (confirmSlug.trim().toLowerCase() !== ws.slug) throw new BadRequestException('Type the workspace address exactly to confirm');
    await this.connections.dropSchema(ws.dbKey);
    await this.directory.removeWorkspace(ws.id);
    await this.workspaces.delete(ws.id);
    this.connections.invalidate(ws);
    await this.rootAuth.log(root, 'WORKSPACE_DELETED', { id: ws.id, name: ws.name }, { slug: ws.slug }, ip);
  }

  // ── Admins ───────────────────────────────────────────

  async resetAdminPassword(id: string, userId: string, root: RootPrincipal, ip: string | null) {
    const ws = await this.getOrFail(id);
    const result = await this.connections.run(ws, async () => {
      const user = await requireTenant().dataSource.getRepository(User).findOne({ where: { id: userId, isPlatformSupport: false } });
      if (!user) throw new NotFoundException('User not found');
      await this.users.setActive(user.id, true);
      return { email: user.email, ...(await this.users.resetPassword(user.id)) };
    });
    await this.rootAuth.log(root, 'ADMIN_PASSWORD_RESET', ws, { email: result.email }, ip);
    return result;
  }

  async addAdmin(id: string, dto: AddWorkspaceAdminDto, root: RootPrincipal, ip: string | null) {
    const ws = await this.getOrFail(id);
    const email = dto.email.trim().toLowerCase();
    if (await this.rootAuth.isRootEmail(email)) throw new BadRequestException('The admin email cannot be the root account email');
    const password = tempPassword();
    const result = await this.connections.run(ws, async () => {
      const repo = requireTenant().dataSource.getRepository(User);
      const existing = await repo.findOne({ where: { email } });
      if (existing) {
        // Promote an existing user instead of creating a duplicate.
        existing.roles = [...new Set([...existing.roles, Role.SUPER_ADMIN])];
        existing.isActive = true;
        await repo.save(existing);
        return { email, promoted: true as const };
      }
      await this.createAdmin({ firstName: dto.firstName, lastName: dto.lastName, email }, password);
      return { email, promoted: false as const, temporaryPassword: password };
    });
    await this.rootAuth.log(root, 'ADMIN_ADDED', ws, { email, promoted: result.promoted }, ip);
    return result;
  }

  // ── Support access ───────────────────────────────────

  /** Sign the root account into a workspace as a super admin. Logged on both sides. */
  async enter(id: string, root: RootPrincipal, ip: string | null) {
    const ws = await this.getOrFail(id);
    const tokens = await this.connections.run(
      ws,
      async () => {
        const t = await this.auth.supportSession(root.email);
        await requireTenant()
          .dataSource.getRepository(AuditLog)
          .save({
            userEmail: `${root.email} (platform support)`,
            action: 'SUPPORT_ACCESS',
            resource: 'platform',
            method: 'POST',
            path: '/platform/support-access',
            statusCode: 200,
            ip: ip?.slice(0, 60) ?? null,
          });
        return t;
      },
      root.email,
    );
    await this.rootAuth.log(root, 'SUPPORT_ACCESS', ws, null, ip);
    return { tokens, workspace: { id: ws.id, name: ws.name, slug: ws.slug } };
  }
}

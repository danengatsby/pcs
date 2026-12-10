import { Prisma } from "../../generated/prisma/client.js";
import { readFile } from "node:fs/promises";
import { prisma } from "../../lib/prisma.js";
import type { AdminTerritoryScope } from "../../lib/adminAuthorization.js";
import { buildMembershipScopeWhere } from "../members/adminDashboard.repository.js";
import type { ExecutiveTargetKey } from "./executiveDashboard.schema.js";

export type ExecutiveSummarySnapshot = {
  applicationsTotal: number;
  applicationsLast30Days: number;
  contactedTotal: number;
  uncontactedCases: number;
  membersTotal: number;
  overdueCases: number;
  activeOrganizations: number;
  countiesWithoutResponsible: number;
};

export type ExecutiveTrendRow = {
  month: string;
  applications: number;
  contacted: number;
  members: number;
};

export type ExecutiveCountyRow = {
  county: string;
  applications: number;
  contacted: number;
  members: number;
  organizers: number;
  overdue: number;
  hasResponsible: boolean;
};

export type ExecutiveWorkflowRow = {
  status: string;
  count: number;
};

export type ExecutiveTargetRow = {
  key: ExecutiveTargetKey;
  label: string;
  targetValue: number;
  unit: "percent" | "count";
  direction: "at_least" | "at_most";
  updatedAt: string;
};

type SummarySqlRow = {
  applicationsTotal: bigint | number;
  applicationsLast30Days: bigint | number;
  contactedTotal: bigint | number;
  uncontactedCases: bigint | number;
  membersTotal: bigint | number;
  overdueCases: bigint | number;
};

type TrendSqlRow = {
  month: Date;
  applications: bigint | number;
  contacted: bigint | number;
  members: bigint | number;
};

type CountySqlRow = {
  county: string;
  applications: bigint | number;
  contacted: bigint | number;
  members: bigint | number;
  organizers: bigint | number;
  overdue: bigint | number;
};

type CountyResponsibilitySqlRow = {
  county: string;
};

type WorkflowSqlRow = {
  status: string;
  count: bigint | number;
};

function toNumber(value: bigint | number | null | undefined): number {
  return typeof value === "bigint" ? Number(value) : Number(value ?? 0);
}

function memberCondition(): Prisma.Sql {
  return Prisma.sql`mr.status = 'active'`;
}

function contactedCondition(): Prisma.Sql {
  return Prisma.sql`(
    v.workflow_status IN ('contactat', 'activ')
    OR v.last_contact_at IS NOT NULL
  )`;
}

function uncontactedCondition(): Prisma.Sql {
  return Prisma.sql`(
    v.last_contact_at IS NULL
    AND v.workflow_status NOT IN ('contactat', 'activ')
  )`;
}

function overdueCondition(now: Date, untouchedThreshold: Date): Prisma.Sql {
  return Prisma.sql`(
    v.workflow_status <> 'activ'
    AND (
      (v.workflow_status = 'nou' AND v.created_at < ${untouchedThreshold})
      OR (v.follow_up_at IS NOT NULL AND v.follow_up_at < ${now})
      OR (v.reminder_at IS NOT NULL AND v.reminder_at < ${now})
    )
  )`;
}

export function executiveScopeCondition(scope: AdminTerritoryScope): Prisma.Sql {
  if (scope.national) {
    return Prisma.sql`TRUE`;
  }
  const organizationCondition = scope.organizationIds.length > 0
    ? Prisma.sql`mr.organization_id IN (${Prisma.join(scope.organizationIds)})`
    : Prisma.sql`FALSE`;
  const geographicConditions: Prisma.Sql[] = [];
  if (scope.countyNames.length > 0) {
    geographicConditions.push(Prisma.sql`LOWER(BTRIM(v.county)) IN (${Prisma.join(
      scope.countyNames.map((county) => county.trim().toLocaleLowerCase("ro-RO"))
    )})`);
  }
  for (const territory of scope.localities) {
    geographicConditions.push(Prisma.sql`(
      LOWER(BTRIM(v.county)) = ${territory.countyName.trim().toLocaleLowerCase("ro-RO")}
      AND LOWER(BTRIM(v.locality)) = ${territory.locality.trim().toLocaleLowerCase("ro-RO")}
    )`);
  }
  const geographicCondition = geographicConditions.length > 0
    ? Prisma.sql`(${Prisma.join(geographicConditions, " OR ")})`
    : Prisma.sql`FALSE`;
  return Prisma.sql`(
    ${organizationCondition}
    OR (mr.organization_id IS NULL AND ${geographicCondition})
  )`;
}

function countyScopeCondition(scope: AdminTerritoryScope): Prisma.Sql {
  if (scope.national) {
    return Prisma.sql`TRUE`;
  }

  const countyIds = [...new Set([
    ...scope.countyIds,
    ...scope.localities.map((territory) => territory.countyId),
  ])];
  if (countyIds.length > 0) {
    return Prisma.sql`c.id IN (${Prisma.join(countyIds)})`;
  }
  if (scope.countyNames.length > 0) {
    return Prisma.sql`LOWER(BTRIM(c.name)) IN (${Prisma.join(
      scope.countyNames.map((county) => county.trim().toLocaleLowerCase("ro-RO"))
    )})`;
  }
  return Prisma.sql`FALSE`;
}

export async function readExecutiveDashboardSnapshot(
  scope: AdminTerritoryScope,
  now = new Date()
): Promise<{
  summary: ExecutiveSummarySnapshot;
  trends: ExecutiveTrendRow[];
  counties: ExecutiveCountyRow[];
  workflow: ExecutiveWorkflowRow[];
  targets: ExecutiveTargetRow[];
  countiesWithoutResponsible: string[];
}> {
  const untouchedThreshold = new Date(now.getTime() - 48 * 60 * 60 * 1000);
  const trendStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const contacted = contactedCondition();
  const uncontacted = uncontactedCondition();
  const member = memberCondition();
  const overdue = overdueCondition(now, untouchedThreshold);
  const scoped = executiveScopeCondition(scope);
  const scopedCounties = countyScopeCondition(scope);

  const [summaryRows, trendRows, countyRows, workflowRows, activeOrganizations, targets, countiesWithoutResponsible] = await Promise.all([
    prisma.$queryRaw<SummarySqlRow[]>(Prisma.sql`
      SELECT
        COUNT(*) AS "applicationsTotal",
        COUNT(*) FILTER (WHERE v.created_at >= ${new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)}) AS "applicationsLast30Days",
        COUNT(*) FILTER (WHERE ${contacted}) AS "contactedTotal",
        COUNT(*) FILTER (WHERE ${uncontacted}) AS "uncontactedCases",
        COUNT(*) FILTER (WHERE ${member}) AS "membersTotal",
        COUNT(*) FILTER (WHERE ${overdue}) AS "overdueCases"
      FROM volunteers v
      LEFT JOIN membership_records mr
        ON mr.volunteer_id = v.id OR LOWER(mr.email) = LOWER(v.email)
      WHERE ${scoped}
    `),
    prisma.$queryRaw<TrendSqlRow[]>(Prisma.sql`
      WITH months AS (
        SELECT generate_series(
          date_trunc('month', ${trendStart}::timestamptz),
          date_trunc('month', ${now}::timestamptz),
          INTERVAL '1 month'
        ) AS month
      )
      SELECT
        months.month,
        COUNT(v.id) FILTER (WHERE ${scoped}) AS applications,
        COUNT(v.id) FILTER (WHERE ${scoped} AND ${contacted}) AS contacted,
        COUNT(v.id) FILTER (WHERE ${scoped} AND ${member}) AS members
      FROM months
      LEFT JOIN volunteers v
        ON v.created_at >= months.month
        AND v.created_at < months.month + INTERVAL '1 month'
      LEFT JOIN membership_records mr
        ON mr.volunteer_id = v.id OR LOWER(mr.email) = LOWER(v.email)
      GROUP BY months.month
      ORDER BY months.month ASC
    `),
    prisma.$queryRaw<CountySqlRow[]>(Prisma.sql`
      SELECT
        v.county,
        COUNT(*) AS applications,
        COUNT(*) FILTER (WHERE ${contacted}) AS contacted,
        COUNT(*) FILTER (WHERE ${member}) AS members,
        COUNT(*) FILTER (
          WHERE ${member}
            AND membership_user.role IN ('CONSILIER', 'SECRETAR', 'VICEPRESEDINTE', 'PRESEDINTE')
        ) AS organizers,
        COUNT(*) FILTER (WHERE ${overdue}) AS overdue
      FROM volunteers v
      LEFT JOIN membership_records mr
        ON mr.volunteer_id = v.id OR LOWER(mr.email) = LOWER(v.email)
      LEFT JOIN users membership_user ON membership_user.id = mr.user_id
      WHERE BTRIM(v.county) <> '' AND ${scoped}
      GROUP BY v.county
      ORDER BY applications DESC, v.county ASC
    `),
    prisma.$queryRaw<WorkflowSqlRow[]>(Prisma.sql`
      SELECT v.workflow_status AS status, COUNT(*) AS count
      FROM volunteers v
      LEFT JOIN membership_records mr
        ON mr.volunteer_id = v.id OR LOWER(mr.email) = LOWER(v.email)
      WHERE ${scoped}
      GROUP BY workflow_status
      ORDER BY workflow_status ASC
    `),
    prisma.organization.count({
      where: {
        status: "active",
        ...(!scope.national ? { id: { in: scope.organizationIds } } : {}),
      },
    }),
    prisma.executiveTarget.findMany({
      orderBy: {
        createdAt: "asc",
      },
      select: {
        key: true,
        label: true,
        targetValue: true,
        unit: true,
        direction: true,
        updatedAt: true,
      },
    }),
    prisma.$queryRaw<CountyResponsibilitySqlRow[]>(Prisma.sql`
      SELECT c.name AS county
      FROM counties c
      WHERE ${scopedCounties}
        AND NOT EXISTS (
          SELECT 1
          FROM organization_territories ot
          JOIN organizations o
            ON o.id = ot.organization_id
           AND o.status IN ('forming', 'active')
          JOIN organization_leadership_mandates olm
            ON olm.organization_id = o.id
           AND olm.status = 'active'
           AND olm.started_at <= ${now}::date
           AND (olm.ended_at IS NULL OR olm.ended_at >= ${now}::date)
          WHERE ot.county_id = c.id
            AND ot.territory_type IN ('county', 'locality')
        )
      ORDER BY c.name ASC
    `),
  ]);

  const summaryRow = summaryRows[0];

  return {
    summary: {
      applicationsTotal: toNumber(summaryRow?.applicationsTotal),
      applicationsLast30Days: toNumber(summaryRow?.applicationsLast30Days),
      contactedTotal: toNumber(summaryRow?.contactedTotal),
      uncontactedCases: toNumber(summaryRow?.uncontactedCases),
      membersTotal: toNumber(summaryRow?.membersTotal),
      overdueCases: toNumber(summaryRow?.overdueCases),
      activeOrganizations,
      countiesWithoutResponsible: countiesWithoutResponsible.length,
    },
    trends: trendRows.map((row) => ({
      month: row.month.toISOString().slice(0, 10),
      applications: toNumber(row.applications),
      contacted: toNumber(row.contacted),
      members: toNumber(row.members),
    })),
    counties: countyRows.map((row) => ({
      county: row.county,
      applications: toNumber(row.applications),
      contacted: toNumber(row.contacted),
      members: toNumber(row.members),
      organizers: toNumber(row.organizers),
      overdue: toNumber(row.overdue),
      hasResponsible: !countiesWithoutResponsible.some((county) => county.county === row.county),
    })),
    workflow: workflowRows.map((row) => ({
      status: row.status,
      count: toNumber(row.count),
    })),
    targets: targets.map((target) => ({
      key: target.key as ExecutiveTargetKey,
      label: target.label,
      targetValue: Number(target.targetValue),
      unit: target.unit as ExecutiveTargetRow["unit"],
      direction: target.direction as ExecutiveTargetRow["direction"],
      updatedAt: target.updatedAt.toISOString(),
    })),
    countiesWithoutResponsible: countiesWithoutResponsible.map((row) => row.county),
  };
}

export async function updateExecutiveTarget(input: {
  key: ExecutiveTargetKey;
  targetValue: number;
  updatedBy: bigint;
}): Promise<{
  previousTargetValue: number;
  target: ExecutiveTargetRow;
} | null> {
  const existing = await prisma.executiveTarget.findUnique({
    where: { key: input.key },
  });

  if (!existing) {
    return null;
  }

  const updated = await prisma.executiveTarget.update({
    where: { key: input.key },
    data: {
      targetValue: input.targetValue,
      updatedBy: input.updatedBy,
      updatedAt: new Date(),
    },
  });

  return {
    previousTargetValue: Number(existing.targetValue),
    target: {
      key: updated.key as ExecutiveTargetKey,
      label: updated.label,
      targetValue: Number(updated.targetValue),
      unit: updated.unit as ExecutiveTargetRow["unit"],
      direction: updated.direction as ExecutiveTargetRow["direction"],
      updatedAt: updated.updatedAt.toISOString(),
    },
  };
}

export type ExecutiveOperationsSnapshot = {
  people: {
    medianFirstContactHours: number | null;
    firstContactSampleSize: number;
    activeMembers: number;
    suspendedMembers: number;
    unassignedCases: number;
    unassignedMemberships: number;
  };
  organizations: {
    activeBranches: number;
    uncoveredCounties: number;
    mandatesExpiring: { days30: number; days60: number; days90: number };
    mandates: Array<{ organizationId: string; organizationName: string; responsibleName: string; positionTitle: string; dueDate: string }>;
    objectives: Array<{
      id: string;
      organizationId: string;
      organizationName: string;
      title: string;
      dueDate: string;
      status: string;
      responsibleName: string | null;
    }>;
  };
  mobilization: {
    plannedActions: number;
    completedActions: number;
    participants: number;
    attended: number;
    attendanceTracked: number;
    attendanceRate: number;
    pendingReports: number;
    nextActions: Array<{ id: string; title: string; startsAt: string | null; coordinator: string | null; nextStep: string }>;
  };
  resources: {
    fiscalYear: number;
    budgetIncome: string;
    budgetExpense: string;
    budgetIncomeSet: boolean;
    budgetExpenseSet: boolean;
    confirmedIncome: string;
    confirmedExpense: string;
    pendingApprovals: number;
    missingDocumentReferences: number;
  };
  governance: {
    privacy: { visible: boolean; open: number; overdue: number; dueWithin90Days: number };
    arbitration: { open: number; overdue: number; dueWithin90Days: number };
    congresses: { upcoming90Days: number; draftOrUnvalidated: number };
    backup: {
      lastVerifiedBackupAt: string | null;
      lastVerifiedRestoreAt: string | null;
      offsiteStatus: "unknown";
    };
  };
};

type MedianContactRow = { medianHours: number | null; sampleSize: bigint | number };
type MoneyRow = { income: bigint | number | null; expense: bigint | number | null };
type BudgetRow = MoneyRow & { incomeRows: bigint | number; expenseRows: bigint | number };
type ActionSummaryRow = {
  planned: bigint | number;
  completed: bigint | number;
  participants: bigint | number;
  attended: bigint | number;
  attendanceTracked: bigint | number;
  pendingReports: bigint | number;
};
type MandateExpiryRow = { days30: bigint | number; days60: bigint | number; days90: bigint | number };
type MandateExpiringRow = { organizationId: string; organizationName: string; responsibleName: string; positionTitle: string; dueDate: Date };

function amountAsDecimal(value: bigint | number | null | undefined): string {
  const cents = typeof value === "bigint" ? value : BigInt(Math.trunc(Number(value ?? 0)));
  const absolute = cents < 0n ? -cents : cents;
  return `${cents < 0n ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
}

function opsScope(scope: AdminTerritoryScope): Prisma.OrganizationWhereInput {
  return scope.national ? {} : { id: { in: scope.organizationIds } };
}

function safeTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    return null;
  }
  return new Date(value).toISOString();
}

async function readBackupDashboardStatus(): Promise<ExecutiveOperationsSnapshot["governance"]["backup"]> {
  const statusPath = process.env.PCS_OPS_STATUS_FILE || "/var/www/pcp-v2/.ops/backup-status.json";
  try {
    const raw = JSON.parse(await readFile(statusPath, "utf8")) as Record<string, unknown>;
    return {
      lastVerifiedBackupAt: safeTimestamp(raw.lastVerifiedBackupAt),
      lastVerifiedRestoreAt: safeTimestamp(raw.lastVerifiedRestoreAt),
      offsiteStatus: "unknown",
    };
  } catch {
    return { lastVerifiedBackupAt: null, lastVerifiedRestoreAt: null, offsiteStatus: "unknown" };
  }
}

export async function readExecutiveOperationsSnapshot(
  scope: AdminTerritoryScope,
  now = new Date(),
): Promise<ExecutiveOperationsSnapshot> {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const days = (count: number) => new Date(now.getTime() + count * 86_400_000);
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const nextYearStart = new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 1));
  const orgWhere = opsScope(scope);
  const memberScope = buildMembershipScopeWhere(scope);
  const volunteerScope = executiveScopeCondition(scope);
  const orgIdsSql = scope.organizationIds.length ? Prisma.join(scope.organizationIds) : Prisma.sql`NULL`;
  const countyIds = [...new Set([...scope.countyIds, ...scope.localities.map((item) => item.countyId)])];
  const countyIdsSql = countyIds.length ? Prisma.join(countyIds) : Prisma.sql`NULL`;
  const actionScopeFor = (alias: "action" | "a") => Prisma.sql`(${scope.national} OR ${Prisma.raw(`${alias}.organization_id`)} IN (${orgIdsSql}) OR EXISTS (
    SELECT 1 FROM mobilization_action_counties mac
    WHERE mac.action_id = ${Prisma.raw(`${alias}.id`)} AND mac.county_id IN (${countyIdsSql})
  ))`;
  const openArbitrationStatuses = ["submitted", "response_due", "hearing", "appealed"];

  const [
    medianContactRows,
    activeMembers,
    suspendedMembers,
    unassignedMemberships,
    unassignedCasesRows,
    activeBranches,
    countiesWithoutResponsible,
    mandateExpirations,
    mandatesExpiringRows,
    objectives,
    actionSummaryRows,
    nextActions,
    budgetRows,
    actualRows,
    pendingApprovals,
    missingReferences,
    privacyOpen,
    privacyOverdue,
    privacyDue,
    arbitrationOpen,
    arbitrationOverdue,
    arbitrationDue,
    appealsOpen,
    appealsOverdue,
    appealsDue,
    congressUpcoming,
    congressNeedsProcedure,
    backup,
  ] = await Promise.all([
    prisma.$queryRaw<MedianContactRow[]>(Prisma.sql`
      WITH scoped_volunteers AS (
        SELECT DISTINCT ON (v.id) v.id, v.created_at, v.first_contact_at
        FROM volunteers v
        LEFT JOIN membership_records mr ON mr.volunteer_id = v.id OR LOWER(mr.email) = LOWER(v.email)
        WHERE ${volunteerScope} AND v.first_contact_at IS NOT NULL AND v.is_demo = FALSE
        ORDER BY v.id, mr.id NULLS FIRST
      )
      SELECT percentile_cont(0.5) WITHIN GROUP (
        ORDER BY EXTRACT(EPOCH FROM (first_contact_at - created_at)) / 3600.0
      ) AS "medianHours", COUNT(*) AS "sampleSize"
      FROM scoped_volunteers
      WHERE first_contact_at >= created_at
    `),
    prisma.membershipRecord.count({ where: { AND: [memberScope, { isDemo: false }, { status: "active" }] } }),
    prisma.membershipRecord.count({ where: { AND: [memberScope, { isDemo: false }, { status: "suspended" }] } }),
    prisma.membershipRecord.count({ where: { AND: [memberScope, { isDemo: false }, { organizationId: null }, { approvalOrganizationId: null }, { status: { notIn: ["terminated"] } }] } }),
    prisma.volunteer.count({ where: { AND: [
      { isDemo: false },
      { ownerUserId: null },
      { workflowStatus: { in: ["nou", "validat", "contactat"] } },
      ...(!scope.national ? [{ OR: [
        ...(scope.organizationIds.length ? [{ membershipRecord: { is: { organizationId: { in: scope.organizationIds } } } }] : []),
        { membershipRecord: { is: null }, OR: [
          ...(scope.countyNames.length ? [{ county: { in: scope.countyNames, mode: "insensitive" as const } }] : []),
          ...scope.localities.map((territory) => ({ county: { equals: territory.countyName, mode: "insensitive" as const }, locality: { equals: territory.locality, mode: "insensitive" as const } })),
        ] },
      ] }] : []),
    ] } }),
    prisma.organization.count({ where: { ...orgWhere, isDemo: false, status: "active", level: { not: "national" } } }),
    prisma.$queryRaw<CountyResponsibilitySqlRow[]>(Prisma.sql`
      SELECT c.name AS county
      FROM counties c
      WHERE ${countyScopeCondition(scope)}
        AND NOT EXISTS (
          SELECT 1 FROM organization_territories ot
          JOIN organizations o ON o.id = ot.organization_id AND o.status = 'active' AND o.is_demo = FALSE
          JOIN organization_leadership_mandates olm ON olm.organization_id = o.id
            AND olm.status = 'active' AND olm.is_demo = FALSE AND olm.started_at <= ${today}::date
            AND (olm.ended_at IS NULL OR olm.ended_at >= ${today}::date)
          WHERE ot.county_id = c.id AND ot.territory_type IN ('county', 'locality')
        )
      ORDER BY c.name ASC
    `),
    prisma.$queryRaw<MandateExpiryRow[]>(Prisma.sql`
      SELECT
        COUNT(DISTINCT m.id) FILTER (WHERE expiry.expires_on BETWEEN ${today}::date AND (${today}::date + 30)) AS "days30",
        COUNT(DISTINCT m.id) FILTER (WHERE expiry.expires_on BETWEEN ${today}::date AND (${today}::date + 60)) AS "days60",
        COUNT(DISTINCT m.id) FILTER (WHERE expiry.expires_on BETWEEN ${today}::date AND (${today}::date + 90)) AS "days90"
      FROM organization_leadership_mandates m
      JOIN organizations o ON o.id = m.organization_id AND o.status IN ('forming', 'active') AND o.is_demo = FALSE
      LEFT JOIN organization_mandate_decisions d ON d.id = m.decision_id
      CROSS JOIN LATERAL (SELECT LEAST(COALESCE(m.ended_at, 'infinity'::date), COALESCE(d.expires_on, 'infinity'::date)) AS expires_on) expiry
      WHERE m.status = 'active' AND m.is_demo = FALSE AND m.started_at <= ${today}::date
        AND (${scope.national} OR m.organization_id IN (${orgIdsSql}))
    `),
    prisma.$queryRaw<MandateExpiringRow[]>(Prisma.sql`
      SELECT m.organization_id AS "organizationId", o.name AS "organizationName", m.full_name AS "responsibleName",
        m.position_title AS "positionTitle", expiry.expires_on AS "dueDate"
      FROM organization_leadership_mandates m
      JOIN organizations o ON o.id = m.organization_id AND o.status IN ('forming', 'active') AND o.is_demo = FALSE
      LEFT JOIN organization_mandate_decisions d ON d.id = m.decision_id
      CROSS JOIN LATERAL (SELECT LEAST(COALESCE(m.ended_at, 'infinity'::date), COALESCE(d.expires_on, 'infinity'::date)) AS expires_on) expiry
      WHERE m.status = 'active' AND m.is_demo = FALSE AND m.started_at <= ${today}::date
        AND expiry.expires_on BETWEEN ${today}::date AND (${today}::date + 90)
        AND (${scope.national} OR m.organization_id IN (${orgIdsSql}))
      ORDER BY expiry.expires_on ASC, m.organization_id ASC, m.id ASC LIMIT 12
    `),
    prisma.organizationObjective.findMany({
      where: { isDemo: false, status: { in: ["planned", "in_progress", "at_risk"] }, dueDate: { lte: days(90) }, organization: { ...orgWhere, status: { in: ["forming", "active"] } } },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }], take: 10,
      select: { id: true, organizationId: true, title: true, dueDate: true, status: true, responsibleUser: { select: { fullName: true } }, organization: { select: { name: true } } },
    }),
    prisma.$queryRaw<ActionSummaryRow[]>(Prisma.sql`
      SELECT
        COUNT(*) FILTER (WHERE action.status IN ('draft', 'open') AND action.starts_at >= ${now}) AS planned,
        COUNT(*) FILTER (WHERE action.status = 'closed' AND COALESCE(action.ends_at, action.starts_at) >= ${new Date(now.getTime() - 90 * 86_400_000)} AND COALESCE(action.ends_at, action.starts_at) <= ${now}) AS completed,
        (SELECT COUNT(*) FROM mobilization_participants p JOIN mobilization_actions a ON a.id = p.action_id WHERE ${actionScopeFor("a")} AND a.is_demo = FALSE AND p.is_demo = FALSE) AS participants,
        (SELECT COUNT(*) FROM mobilization_participants p JOIN mobilization_actions a ON a.id = p.action_id WHERE ${actionScopeFor("a")} AND a.is_demo = FALSE AND p.is_demo = FALSE AND p.attendance_status = 'present') AS attended,
        (SELECT COUNT(*) FROM mobilization_participants p JOIN mobilization_actions a ON a.id = p.action_id WHERE ${actionScopeFor("a")} AND a.is_demo = FALSE AND p.is_demo = FALSE AND p.attendance_status IN ('present', 'absent', 'excused')) AS "attendanceTracked",
        (SELECT COUNT(*) FROM mobilization_participants p JOIN mobilization_actions a ON a.id = p.action_id WHERE ${actionScopeFor("a")} AND a.is_demo = FALSE AND p.is_demo = FALSE AND p.status = 'reported' AND (p.reviewed_at IS NULL OR p.reported_at > p.reviewed_at)) AS "pendingReports"
      FROM mobilization_actions action WHERE ${actionScopeFor("action")} AND action.is_demo = FALSE
    `),
    prisma.$queryRaw<Array<{ id: string; title: string; startsAt: Date | null; coordinator: string | null; nextStep: string }>>(Prisma.sql`
      SELECT action.id::text AS id, action.title, action.starts_at AS "startsAt",
        users.full_name AS coordinator, COALESCE(NULLIF(action.objective, ''), NULLIF(action.summary, ''), 'Stabilește responsabilul și obiectivul măsurabil.') AS "nextStep"
      FROM mobilization_actions action LEFT JOIN users ON users.id = action.coordinator_user_id
      WHERE ${actionScopeFor("action")} AND action.is_demo = FALSE AND action.status IN ('draft', 'open')
        AND (action.starts_at IS NULL OR action.starts_at >= ${now})
      ORDER BY action.starts_at ASC NULLS LAST, action.id ASC LIMIT 6
    `),
    prisma.$queryRaw<BudgetRow[]>(Prisma.sql`
      SELECT
        COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'income'), 0) AS income,
        COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'expense'), 0) AS expense,
        COUNT(*) FILTER (WHERE kind = 'income') AS "incomeRows",
        COUNT(*) FILTER (WHERE kind = 'expense') AS "expenseRows"
      FROM treasury_budgets
      WHERE fiscal_year = ${now.getUTCFullYear()} AND (${scope.national} OR organization_id IN (${orgIdsSql}))
    `),
    prisma.$queryRaw<MoneyRow[]>(Prisma.sql`
      SELECT
        COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'income'), 0) AS income,
        COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'expense'), 0) AS expense
      FROM treasury_entries
      WHERE status = 'posted' AND occurred_on >= ${yearStart}::date AND occurred_on < ${nextYearStart}::date
        AND (${scope.national} OR organization_id IN (${orgIdsSql}))
    `),
    prisma.treasuryEntry.count({ where: { status: "draft", ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } }),
    prisma.$queryRaw<Array<{ count: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*) AS count FROM treasury_entries
      WHERE status = 'posted' AND BTRIM(reference) = '' AND occurred_on >= ${yearStart}::date AND occurred_on < ${nextYearStart}::date
        AND (${scope.national} OR organization_id IN (${orgIdsSql}))
    `),
    scope.national ? prisma.dataSubjectRequest.count({ where: { status: { notIn: ["fulfilled", "refused", "withdrawn"] } } }) : Promise.resolve(0),
    scope.national ? prisma.dataSubjectRequest.count({ where: { status: { notIn: ["fulfilled", "refused", "withdrawn"] }, responseDueAt: { lt: now } } }) : Promise.resolve(0),
    scope.national ? prisma.dataSubjectRequest.count({ where: { status: { notIn: ["fulfilled", "refused", "withdrawn"] }, responseDueAt: { gte: now, lte: days(90) } } }) : Promise.resolve(0),
    prisma.arbitrationCase.count({ where: { status: { in: openArbitrationStatuses }, ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } }),
    prisma.arbitrationCase.count({ where: { status: { in: openArbitrationStatuses }, responseDueAt: { lt: now }, ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } }),
    prisma.arbitrationCase.count({ where: { status: { in: openArbitrationStatuses }, responseDueAt: { gte: now, lte: days(90) }, ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } }),
    prisma.arbitrationAppeal.count({ where: { status: { in: ["submitted", "admissible"] }, case: { ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } } }),
    prisma.arbitrationAppeal.count({ where: { status: { in: ["submitted", "admissible"] }, dueAt: { lt: now }, case: { ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } } }),
    prisma.arbitrationAppeal.count({ where: { status: { in: ["submitted", "admissible"] }, dueAt: { gte: now, lte: days(90) }, case: { ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } } }),
    prisma.congress.count({ where: { startsAt: { gte: now, lte: days(90) }, status: { in: ["draft", "open"] }, ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } }),
    prisma.congress.count({ where: { OR: [{ status: "draft" }, { status: "closed", validatedAt: null }], ...(scope.national ? {} : { organizationId: { in: scope.organizationIds } }) } }),
    readBackupDashboardStatus(),
  ]);

  const medianRow = medianContactRows[0];
  const actions = actionSummaryRows[0];
  const mandateExpiry = mandateExpirations[0];
  const budgets = budgetRows[0];
  const actuals = actualRows[0];
  const participants = toNumber(actions?.participants);
  const attended = toNumber(actions?.attended);
  const attendanceTracked = toNumber(actions?.attendanceTracked);

  return {
    people: {
      medianFirstContactHours: medianRow && medianRow.medianHours !== null
        ? Math.round(medianRow.medianHours * 10) / 10
        : null,
      firstContactSampleSize: toNumber(medianRow?.sampleSize),
      activeMembers,
      suspendedMembers,
      unassignedCases: unassignedCasesRows,
      unassignedMemberships,
    },
    organizations: {
      activeBranches,
      uncoveredCounties: countiesWithoutResponsible.length,
      mandatesExpiring: { days30: toNumber(mandateExpiry?.days30), days60: toNumber(mandateExpiry?.days60), days90: toNumber(mandateExpiry?.days90) },
      mandates: mandatesExpiringRows.map((item) => ({
        ...item,
        dueDate: item.dueDate.toISOString().slice(0, 10),
      })),
      objectives: objectives.map((item) => ({
        id: item.id.toString(), organizationId: item.organizationId, organizationName: item.organization.name,
        title: item.title, dueDate: item.dueDate.toISOString().slice(0, 10), status: item.status,
        responsibleName: item.responsibleUser?.fullName ?? null,
      })),
    },
    mobilization: {
      plannedActions: toNumber(actions?.planned),
      completedActions: toNumber(actions?.completed),
      participants,
      attended,
      attendanceTracked,
      attendanceRate: attendanceTracked > 0 ? Math.round((attended / attendanceTracked) * 1000) / 10 : 0,
      pendingReports: toNumber(actions?.pendingReports),
      nextActions: nextActions.map((item) => ({ ...item, startsAt: item.startsAt?.toISOString() ?? null })),
    },
    resources: {
      fiscalYear: now.getUTCFullYear(),
      budgetIncome: amountAsDecimal(budgets?.income), budgetExpense: amountAsDecimal(budgets?.expense),
      confirmedIncome: amountAsDecimal(actuals?.income), confirmedExpense: amountAsDecimal(actuals?.expense),
      pendingApprovals,
      budgetIncomeSet: toNumber(budgets?.incomeRows) > 0,
      budgetExpenseSet: toNumber(budgets?.expenseRows) > 0,
      missingDocumentReferences: toNumber(missingReferences[0]?.count),
    },
    governance: {
      privacy: { visible: scope.national, open: privacyOpen, overdue: privacyOverdue, dueWithin90Days: privacyDue },
      arbitration: { open: arbitrationOpen + appealsOpen, overdue: arbitrationOverdue + appealsOverdue, dueWithin90Days: arbitrationDue + appealsDue },
      congresses: { upcoming90Days: congressUpcoming, draftOrUnvalidated: congressNeedsProcedure },
      backup,
    },
  };
}

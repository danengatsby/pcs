export type ExecutiveTargetKey =
  | 'contact_rate'
  | 'member_conversion_rate'
  | 'overdue_cases'
  | 'active_organizations'

export type ExecutiveDashboardSummary = {
  applicationsTotal: number
  applicationsLast30Days: number
  contactedTotal: number
  uncontactedCases: number
  membersTotal: number
  contactRate: number
  memberConversionRate: number
  overdueCases: number
  activeOrganizations: number
  countiesWithoutResponsible: number
}

export type ExecutiveTrend = {
  month: string
  applications: number
  contacted: number
  members: number
}

export type ExecutiveCounty = {
  county: string
  applications: number
  contacted: number
  members: number
  organizers: number
  overdue: number
  hasResponsible: boolean
}

export type ExecutiveWorkflow = {
  status: 'nou' | 'validat' | 'contactat' | 'activ'
  count: number
}

export type ExecutiveObjective = {
  key: ExecutiveTargetKey
  label: string
  targetValue: number
  currentValue: number
  unit: 'percent' | 'count'
  direction: 'at_least' | 'at_most'
  status: 'achieved' | 'on_track' | 'at_risk'
  progressPercent: number
  updatedAt: string
}

export type ExecutiveOperations = {
  people: {
    medianFirstContactHours: number | null
    firstContactSampleSize: number
    activeMembers: number
    suspendedMembers: number
    unassignedCases: number
    unassignedMemberships: number
  }
  organizations: {
    activeBranches: number
    uncoveredCounties: number
    mandatesExpiring: { days30: number; days60: number; days90: number }
    mandates: Array<{ organizationId: string; organizationName: string; responsibleName: string; positionTitle: string; dueDate: string }>
    objectives: Array<{
      id: string
      organizationId: string
      organizationName: string
      title: string
      dueDate: string
      status: string
      responsibleName: string | null
    }>
  }
  mobilization: {
    plannedActions: number
    completedActions: number
    participants: number
    attended: number
    attendanceTracked: number
    attendanceRate: number
    pendingReports: number
    nextActions: Array<{ id: string; title: string; startsAt: string | null; coordinator: string | null; nextStep: string }>
  }
  resources: {
    fiscalYear: number
    budgetIncome: string
    budgetExpense: string
    budgetIncomeSet: boolean
    budgetExpenseSet: boolean
    confirmedIncome: string
    confirmedExpense: string
    pendingApprovals: number
    missingDocumentReferences: number
  }
  governance: {
    privacy: { visible: boolean; open: number; overdue: number; dueWithin90Days: number }
    arbitration: { open: number; overdue: number; dueWithin90Days: number }
    congresses: { upcoming90Days: number; draftOrUnvalidated: number }
    backup: { lastVerifiedBackupAt: string | null; lastVerifiedRestoreAt: string | null; offsiteStatus: 'unknown' }
  }
}

export type ExecutiveDashboardData = {
  generatedAt: string
  operations?: ExecutiveOperations
  summary: ExecutiveDashboardSummary
  trends: ExecutiveTrend[]
  counties: ExecutiveCounty[]
  workflow: ExecutiveWorkflow[]
  countiesWithoutResponsible: string[]
  objectives: ExecutiveObjective[]
  definitions: {
    contactRate: string
    memberConversionRate: string
    overdueCases: string
    activeOrganizations: string
    uncontactedCases: string
    countiesWithoutResponsible: string
    trends: string
    firstContactMedian?: string
  }
  access?: {
    scope: string
    national: boolean
    financeRead?: boolean
  }
}

export type ExecutiveTargetUpdateResponse = {
  message: string
  target: {
    key: ExecutiveTargetKey
    label: string
    targetValue: number
    unit: ExecutiveObjective['unit']
    direction: ExecutiveObjective['direction']
    updatedAt: string
  }
}

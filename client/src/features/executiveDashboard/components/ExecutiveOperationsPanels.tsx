import { Link } from 'react-router-dom'
import type { ExecutiveDashboardSummary, ExecutiveOperations } from '../types'

const number = (value: number) => new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 }).format(value)
const date = (value: string | null) => value
  ? new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: value.includes('T') ? 'short' : undefined }).format(new Date(value))
  : 'Fără date înregistrate'
const money = (value: string) => new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'RON' }).format(Number(value))

function Metric({ label, value, note, alert = false }: { label: string; value: string | number; note?: string; alert?: boolean }) {
  return <article className={`card executive-dashboard__summary-card${alert ? ' is-alert' : ''}`}>
    <div className="hero-kicker">{label}</div><strong>{value}</strong>{note ? <p>{note}</p> : null}
  </article>
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <header className="panel__header"><div><div className="panel__title">{title}</div><p className="muted">{subtitle}</p></div></header>
}

function BudgetMeasure({ label, budgetSet, planned, actual }: { label: string; budgetSet: boolean; planned: string; actual: string }) {
  const plannedValue = Number(planned)
  const actualValue = Number(actual)
  const progress = budgetSet && plannedValue > 0 ? Math.min(100, Math.round((actualValue / plannedValue) * 100)) : 0
  const utilization = budgetSet && plannedValue > 0 ? `${number((actualValue / plannedValue) * 100)}%` : 'Nedefinită'
  return <div>
    <h3>{label}</h3>
    <p>Buget: <strong>{budgetSet ? money(planned) : 'Neînregistrat'}</strong></p>
    <p>Confirmat: <strong>{money(actual)}</strong> · Execuție: <strong>{utilization}</strong></p>
    {budgetSet && plannedValue > 0 ? <div className="executive-dashboard__progress" aria-label={`Execuție buget ${label}: ${utilization}`}><span style={{ width: `${progress}%` }} /></div> : null}
  </div>
}

export function ExecutiveOperationsPanels({
  operations,
  summary,
  canReadFinance,
}: {
  operations: ExecutiveOperations
  summary: ExecutiveDashboardSummary
  canReadFinance: boolean
}) {
  const people = operations.people
  const organizations = operations.organizations
  const mobilization = operations.mobilization
  const resources = operations.resources
  const governance = operations.governance
  const currentYear = resources.fiscalYear

  return <>
    <section className="admin-section" id="dashboard-people">
      <h2>Membri și voluntari</h2>
      <div className="executive-dashboard__summary">
        <Metric label="Cereri noi · 30 zile" value={number(summary.applicationsLast30Days)} />
        <Metric label="Mediană până la primul contact" value={people.medianFirstContactHours === null ? 'Fără date' : `${number(people.medianFirstContactHours)} ore`} note={people.medianFirstContactHours === null ? 'Istoricul vechi nu poate fi dedus.' : `Calculată din ${number(people.firstContactSampleSize)} dosare cu primul contact consemnat.`} />
        <Metric label="Dosare întârziate" value={number(summary.overdueCases)} alert={summary.overdueCases > 0} />
        <Metric label="Conversie cerere–membru" value={`${number(summary.memberConversionRate)}%`} />
        <Metric label="Membri activi" value={number(people.activeMembers)} />
        <Metric label="Membri suspendați" value={number(people.suspendedMembers)} alert={people.suspendedMembers > 0} />
        <Metric label="Dosare fără responsabil" value={number(people.unassignedCases)} alert={people.unassignedCases > 0} />
        <Metric label="Membri fără repartizare" value={number(people.unassignedMemberships)} alert={people.unassignedMemberships > 0} />
      </div>
      <p><Link className="text-link" to="/admin/volunteers">Deschide dosarele de voluntari →</Link></p>
    </section>

    <section className="admin-section" id="dashboard-organizations">
      <h2>Organizații</h2>
      <div className="executive-dashboard__summary">
        <Metric label="Filiale active" value={number(organizations.activeBranches)} />
        <Metric label="Județe fără responsabil" value={number(organizations.uncoveredCounties)} alert={organizations.uncoveredCounties > 0} />
        <Metric label="Mandate · ≤30 zile" value={number(organizations.mandatesExpiring.days30)} alert={organizations.mandatesExpiring.days30 > 0} />
        <Metric label="Mandate · ≤60 zile" value={number(organizations.mandatesExpiring.days60)} alert={organizations.mandatesExpiring.days60 > 0} />
        <Metric label="Mandate · ≤90 zile" value={number(organizations.mandatesExpiring.days90)} alert={organizations.mandatesExpiring.days90 > 0} />
      </div>
      <section className="panel">
        <SectionTitle title="Mandate cu termen în 90 de zile" subtitle="Se folosește cel mai apropiat termen dintre data de încheiere a mandatului și expirarea hotărârii." />
        <div className="panel__body">
          {organizations.mandates.length ? <ul className="executive-dashboard__ops-list">{organizations.mandates.map((mandate) => (
            <li key={`${mandate.organizationId}:${mandate.responsibleName}:${mandate.positionTitle}`}>
              <span><strong>{mandate.positionTitle} · {mandate.responsibleName}</strong><small><Link to={`/admin/organizations?selected=${encodeURIComponent(mandate.organizationId)}`}>{mandate.organizationName}</Link></small></span>
              <span>Termen: {date(mandate.dueDate)}</span>
            </li>
          ))}</ul> : <p className="muted">Nu există mandate cu termen în următoarele 90 de zile.</p>}
        </div>
      </section>
      <section className="panel">
        <SectionTitle title="Obiective și termene apropiate" subtitle="Sunt afișate obiectivele active cu termen în următoarele 90 de zile, împreună cu responsabilul înregistrat." />
        <div className="panel__body">
          {organizations.objectives.length ? <ul className="executive-dashboard__ops-list">{organizations.objectives.map((objective) => (
            <li key={objective.id}>
              <span><strong><Link to={`/admin/organizations?selected=${encodeURIComponent(objective.organizationId)}#objective-${encodeURIComponent(objective.id)}`}>{objective.title}</Link></strong><small>{objective.organizationName} · Responsabil: {objective.responsibleName ?? 'Neatribuit'}</small></span>
              <span className={objective.dueDate < new Date().toISOString().slice(0, 10) ? 'is-overdue' : ''}>Termen: {date(objective.dueDate)}</span>
            </li>
          ))}</ul> : <p className="muted">Nu există obiective active cu termen în următoarele 90 de zile.</p>}
          <Link className="text-link" to="/admin/organizations">Deschide registrul organizațional →</Link>
        </div>
      </section>
    </section>

    <section className="admin-section" id="dashboard-mobilization">
      <h2>Mobilizare</h2>
      <div className="executive-dashboard__summary">
        <Metric label="Acțiuni planificate" value={number(mobilization.plannedActions)} />
        <Metric label="Acțiuni realizate · 90 zile" value={number(mobilization.completedActions)} />
        <Metric label="Participanți înregistrați" value={number(mobilization.participants)} />
        <Metric label="Participare consemnată" value={`${number(mobilization.attendanceRate)}%`} note={`${number(mobilization.attended)} prezențe din ${number(mobilization.attendanceTracked)} situații închise; ${number(mobilization.participants)} participanți înregistrați.`} />
        <Metric label="Rapoarte restante" value={number(mobilization.pendingReports)} alert={mobilization.pendingReports > 0} />
      </div>
      <section className="panel">
        <SectionTitle title="Următorii pași" subtitle="Acțiunile viitoare sau încă deschise, după dată." />
        <div className="panel__body">
          {mobilization.nextActions.length ? <ul className="executive-dashboard__ops-list">{mobilization.nextActions.map((action) => (
            <li key={action.id}>
              <span><strong><Link to={`/admin/mobilization?action=${encodeURIComponent(action.id)}`}>{action.title}</Link></strong><small>Responsabil: {action.coordinator ?? 'Neatribuit'} · Pas: {action.nextStep}</small></span>
              <span>{date(action.startsAt)}</span>
            </li>
          ))}</ul> : <p className="muted">Nu sunt acțiuni viitoare înregistrate.</p>}
          <Link className="text-link" to="/admin/mobilization">Deschide mobilizarea →</Link>
        </div>
      </section>
    </section>

    <section className="admin-section" id="dashboard-resources">
      <h2>Resurse · buget {currentYear}</h2>
      <section className="panel">
        <SectionTitle title="Buget și execuție" subtitle="Execuția include numai operațiunile confirmate din anul curent." />
        <div className="panel__body">
          <div className="executive-dashboard__budget-grid">
            <BudgetMeasure label="Încasări" budgetSet={resources.budgetIncomeSet} planned={resources.budgetIncome} actual={resources.confirmedIncome} />
            <BudgetMeasure label="Cheltuieli" budgetSet={resources.budgetExpenseSet} planned={resources.budgetExpense} actual={resources.confirmedExpense} />
          </div>
          <p className="muted">Execuția este suma operațiunilor confirmate din {currentYear}. Planul adună bugetele înregistrate în aria autorizată; registrul nu modelează încă alocările între bugetul central și filialele sale.</p>
          <div className="executive-dashboard__summary">
            <Metric label="Aprobări în așteptare" value={number(resources.pendingApprovals)} alert={resources.pendingApprovals > 0} />
            <Metric label="Referințe justificative lipsă" value={number(resources.missingDocumentReferences)} alert={resources.missingDocumentReferences > 0} note="Se verifică referința textuală; registrul nu are încă atașamente justificative." />
          </div>
          {canReadFinance ? <Link className="text-link" to="/admin/treasury">Deschide trezoreria și bugetele →</Link> : <p className="muted">Editarea bugetelor este disponibilă rolului cu acces financiar.</p>}
        </div>
      </section>
    </section>

    <section className="admin-section" id="dashboard-governance">
      <h2>Guvernanță și continuitate</h2>
      <div className="executive-dashboard__summary">
        {governance.privacy.visible ? <>
          <Metric label="Cereri GDPR deschise" value={number(governance.privacy.open)} />
          <Metric label="Termene GDPR depășite" value={number(governance.privacy.overdue)} alert={governance.privacy.overdue > 0} />
          <Metric label="Termene GDPR · 90 zile" value={number(governance.privacy.dueWithin90Days)} />
        </> : <Metric label="Termene GDPR" value="Arie națională" note="Numărătorile sunt vizibile numai în aria națională." />}
        <Metric label="Dosare și contestații active" value={number(governance.arbitration.open)} />
        <Metric label="Termene de arbitraj depășite" value={number(governance.arbitration.overdue)} alert={governance.arbitration.overdue > 0} />
        <Metric label="Congrese în următoarele 90 zile" value={number(governance.congresses.upcoming90Days)} />
        <Metric label="Congrese cu procedură restantă" value={number(governance.congresses.draftOrUnvalidated)} alert={governance.congresses.draftOrUnvalidated > 0} />
      </div>
      <section className="panel">
        <SectionTitle title="Copii de siguranță și restaurare" subtitle="Datele provin din ultima execuție a scripturilor locale de backup și restaurare. Starea off-host nu este încă verificată automat." />
        <div className="panel__body executive-dashboard__backup-status">
          <p>Ultimul backup criptat verificat: <strong>{date(governance.backup.lastVerifiedBackupAt)}</strong></p>
          <p>Ultima restaurare izolată verificată: <strong>{date(governance.backup.lastVerifiedRestoreAt)}</strong></p>
          <p>Copie off-host: <strong>Neverificată în aplicație</strong></p>
        </div>
      </section>
    </section>
  </>
}

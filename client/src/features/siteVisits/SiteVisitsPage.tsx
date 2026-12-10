import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Select } from '@components'
import { apiGet } from '@lib/http'
import './siteVisits.css'

type SiteVisit = {
  id: string
  ipAddress: string
  countryCode: string | null
  pages: string[]
  registered: boolean
  registeredAt: string | null
  firstVisitedAt: string
  lastVisitedAt: string
}

async function readSiteVisits(): Promise<SiteVisit[]> {
  const result = await apiGet<SiteVisit[]>('/api/admin/site-visits', { auth: true })
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}

function displayCountry(countryCode: string | null): string {
  if (!countryCode) return 'Necunoscută'
  try { return new Intl.DisplayNames(['ro'], { type: 'region' }).of(countryCode) ?? countryCode }
  catch { return countryCode }
}

function displayDate(value: string): string {
  return new Date(value).toLocaleString('ro-RO')
}

export function SiteVisitsPage() {
  const [signupFilter, setSignupFilter] = useState('all')
  const query = useQuery({ queryKey: ['admin', 'site-visits'], queryFn: readSiteVisits })
  const rows = (query.data ?? []).filter((row) => signupFilter === 'all' || String(row.registered) === signupFilter)

  return <section className="site-visits">
    <header className="site-visits__header">
      <div>
        <span className="admin-workspace__eyebrow">Audiență</span>
        <h1>Vizite site</h1>
        <p>Vizitele apar numai după acordul pentru statistici. Registrul activ păstrează datele cel mult 15 zile; copiile de siguranță urmează politica separată. Locația este aproximativă și poate lipsi dacă infrastructura nu furnizează țara. „Înscriere” marchează formularul public de aderare trimis în aceeași sesiune de navigare.</p>
      </div>
      <Button disabled={query.isFetching} onClick={() => void query.refetch()}>Reîncarcă</Button>
    </header>

    <div className="site-visits__filters">
      <Select label="Înscriere" value={signupFilter} onChange={(event) => setSignupFilter(event.target.value)} options={[
        { value: 'all', label: 'Toate sesiunile' },
        { value: 'true', label: 'Cu înscriere' },
        { value: 'false', label: 'Fără înscriere' },
      ]} />
      <span className="muted">Afișate: {rows.length} · maximum 250 sesiuni recente</span>
    </div>

    {query.isPending ? <p role="status">Se încarcă vizitele…</p> : null}
    {query.isError ? <p role="alert">{query.error.message}</p> : null}
    {!query.isPending && !query.isError && rows.length === 0 ? <p className="muted">Nu există vizite înregistrate în perioada de retenție pentru filtrul selectat.</p> : null}

    {rows.length > 0 ? <div className="site-visits__table-wrap">
      <table className="site-visits__table">
        <thead><tr><th>IP</th><th>Locație aproximativă</th><th>Pagini vizitate</th><th>Înscriere</th><th>Ultima vizită</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td><code>{row.ipAddress}</code></td>
          <td>{displayCountry(row.countryCode)}</td>
          <td><ul>{row.pages.map((page) => <li key={page}><code>{page}</code></li>)}</ul></td>
          <td><span className={row.registered ? 'site-visits__signup site-visits__signup--yes' : 'site-visits__signup'}>{row.registered ? 'Da' : 'Nu'}</span>{row.registeredAt ? <small>{displayDate(row.registeredAt)}</small> : null}</td>
          <td><time dateTime={row.lastVisitedAt}>{displayDate(row.lastVisitedAt)}</time></td>
        </tr>)}</tbody>
      </table>
    </div> : null}
  </section>
}

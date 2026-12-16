import { useQuery } from '@tanstack/react-query'
import { Button } from '@components'
import { apiGetEnvelope } from '@lib/http'
import './siteVisits.css'

type SiteVisit = {
  id: string
  ipAddress: string
  countryCode: string | null
  pages: string[]
  firstVisitedAt: string
  lastVisitedAt: string
}

type PublicVisits = { today: number; last15Days: number; total: number }

async function readSiteVisits() {
  const result = await apiGetEnvelope<SiteVisit[], { publicVisits: PublicVisits }>('/api/admin/site-visits', { auth: true })
  if (!result.ok) throw new Error(result.error.message)
  return { sessions: result.data, totals: result.meta?.publicVisits }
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
  const query = useQuery({ queryKey: ['admin', 'site-visits'], queryFn: readSiteVisits })
  const totals = query.data?.totals
  const rows = query.data?.sessions ?? []

  return <section className="site-visits">
    <header className="site-visits__header">
      <div>
        <span className="admin-workspace__eyebrow">Audiență</span>
        <h1>Vizite site</h1>
      </div>
      <Button disabled={query.isFetching} onClick={() => void query.refetch()}>Reîncarcă</Button>
    </header>

    {query.isPending ? <p role="status">Se încarcă vizitele…</p> : null}
    {query.isError ? <p role="alert">{query.error.message}</p> : null}

    <section className="site-visits__summary" aria-labelledby="public-visits-title">
      <h2 id="public-visits-title">Accesări publice</h2>
      {totals ? <dl className="site-visits__totals">
        <div><dt>Total de la activare</dt><dd>{totals.total.toLocaleString('ro-RO')}</dd></div>
        <div><dt>Astăzi</dt><dd>{totals.today.toLocaleString('ro-RO')}</dd></div>
        <div><dt>Ultimele 15 zile</dt><dd>{totals.last15Days.toLocaleString('ro-RO')}</dd></div>
      </dl> : query.isSuccess ? <p>Contorul nu este disponibil momentan.</p> : null}
      <p>Numărăm fiecare deschidere sau reîncărcare a unei pagini publice, inclusiv fără acord pentru statistici.
        Aceeași persoană poate genera mai multe accesări. Zilele se calculează după ora României.</p>
    </section>

    <div className="site-visits__summary">
      <h2>Sesiuni cu acord pentru statistici</h2>
      <p>Registrul activ păstrează sesiunile cel mult 15 zile de la prima vizită. Copiile de siguranță au o politică separată.
        Țara este aproximativă și poate lipsi. Aceste statistici nu sunt asociate cu un cont sau cu trimiterea unei cereri.</p>
      <p className="muted">Afișate: {rows.length} · maximum 250 de sesiuni recente</p>
    </div>

    {query.isSuccess && rows.length === 0 ? <p className="muted">Nu există sesiuni cu acord pentru filtrul selectat.</p> : null}

    {rows.length > 0 ? <div className="site-visits__table-wrap">
      <table className="site-visits__table">
        <thead><tr><th>IP</th><th>Țară aproximativă</th><th>Pagini vizitate</th><th>Ultima vizită</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td><code>{row.ipAddress}</code></td>
          <td>{displayCountry(row.countryCode)}</td>
          <td><ul>{row.pages.map((page) => <li key={page}><code>{page}</code></li>)}</ul></td>
          <td><time dateTime={row.lastVisitedAt}>{displayDate(row.lastVisitedAt)}</time></td>
        </tr>)}</tbody>
      </table>
    </div> : null}
  </section>
}

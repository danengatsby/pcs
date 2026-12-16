import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { apiGetEnvelope } from '@lib/http'

type Entry = { id: string; type: 'income' | 'expense'; source: string; year: number; amount: number }
type FinanceMeta = {
  total: number
  governance: {
    enabled: boolean
    message?: string
    legalStatus?: string
    dpoStatus?: string
    updatedAt?: string | null
  }
}
const money = new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'RON' })
const dateFormat = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'long', timeZone: 'Europe/Bucharest' })
const limit = 20

function reviewStatusLabel(status: string | undefined): string {
  switch (status) {
    case 'approved': return 'Avizat'
    case 'pending': return 'În așteptare'
    case 'rejected': return 'Respins'
    case 'changes_required': return 'Necesită modificări'
    default: return 'Necomunicat'
  }
}

function formatUpdatedAt(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date)
}

export function PublicFinance() {
  const [offset, setOffset] = useState(0)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['public-finance', offset],
    queryFn: async () => {
      const result = await apiGetEnvelope<Entry[], FinanceMeta>(`/api/finance?limit=${limit}&offset=${offset}`)
      if (!result.ok || !result.meta?.governance || !Array.isArray(result.data)) throw new Error('Registru indisponibil')
      return { rows: result.data, ...result.meta }
    },
    retry: false,
  })

  return (
    <section className="pcs-feature" id="finante" aria-labelledby="finance-heading">
      <div className="hero-kicker">Registru public</div>
      <h2 id="finance-heading">Transparență financiară</h2>
      {isPending ? <p role="status">Se verifică disponibilitatea raportărilor…</p> : isError ? (
        <p role="alert">Registrul nu a putut fi consultat. <button className="btn" onClick={() => void refetch()}>Reîncearcă</button></p>
      ) : data?.governance.enabled === true ? (
        <>
          {formatUpdatedAt(data.governance.updatedAt) ? (
            <p className="finance-status-updated">Starea registrului a fost actualizată la {formatUpdatedAt(data.governance.updatedAt)}.</p>
          ) : null}
          {data.rows.length === 0 ? <p>Nu sunt înregistrări publicate pentru această pagină.</p> : (
            <ul className="pcs-ledger">
              {data.rows.map(row => (
                <li key={row.id}><span>{row.year} · {row.type === 'income' ? 'Venit' : 'Cheltuială'} · {row.source}</span>
                  <strong>{money.format(row.amount)}</strong></li>
              ))}
            </ul>
          )}
          <div className="hero-actions">
            {offset > 0 && <button className="btn" onClick={() => setOffset(offset - limit)}>Anterior</button>}
            {offset + limit < data.total && <button className="btn" onClick={() => setOffset(offset + limit)}>Următor</button>}
          </div>
        </>
      ) : (
        <>
          <p><strong>Publicarea raportărilor financiare este în așteptarea avizelor.</strong></p>
          <p>Publicarea necesită verificarea juridică și avizul responsabilului cu protecția datelor.
            Până atunci, sumele încasate și cheltuite nu sunt afișate.</p>
          {data?.governance ? (
            <div className="finance-review-status" aria-label="Stadiul verificărilor">
              <p>Verificare juridică: <strong>{reviewStatusLabel(data.governance.legalStatus)}</strong></p>
              <p>Protecția datelor: <strong>{reviewStatusLabel(data.governance.dpoStatus)}</strong></p>
              {formatUpdatedAt(data.governance.updatedAt) ? (
                <p>Stadiu actualizat la <time dateTime={data.governance.updatedAt ?? undefined}>{formatUpdatedAt(data.governance.updatedAt)}</time>.</p>
              ) : <p>Data ultimei actualizări nu este publicată.</p>}
              <p>Data activării registrului nu este publicată.</p>
              <p>Responsabilul actualizării și data următoarei raportări nu sunt publicate.</p>
            </div>
          ) : null}
        </>
      )}
      <div className="hero-actions">
        <Link className="text-link" to="/documente/legea-334">Reguli privind finanțarea</Link>
        <Link className="text-link" to="/contact#coordonate">Solicită informații financiare</Link>
      </div>
    </section>
  )
}

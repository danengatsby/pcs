import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Input, Select } from '@components'
import { apiGet } from '@lib/http'
import type { PrivacyRequestType } from '@features/profile/api/privacyRequests'
import { createManualPrivacyRequest, prepareAccessExport, updateAdminPrivacyRequest } from './api/privacyRequests'
import type { AdminPrivacyRequest } from './api/privacyRequests'

const typeLabels: Record<PrivacyRequestType, string> = {
  access: 'Acces și copie a datelor', rectification: 'Rectificare', erasure: 'Ștergere',
  restriction: 'Restricționare', portability: 'Portabilitate', objection: 'Opoziție', consent_withdrawal: 'Retragere consimțământ',
}
const statusLabels: Record<string, string> = {
  received: 'Înregistrată', identity_check: 'Verificarea identității', in_review: 'În analiză',
  on_hold: 'Suspendată', fulfilled: 'Soluționată', refused: 'Respinsă', withdrawn: 'Retrasă',
}
const requestTypes = Object.entries(typeLabels).map(([value, label]) => ({ value, label }))
const deliveryChannels = [
  { value: 'secure_email', label: 'Email securizat' },
  { value: 'authenticated_portal', label: 'Portal autentificat' },
  { value: 'post', label: 'Poștă' },
  { value: 'in_person', label: 'Predare personală' },
  { value: 'other', label: 'Alt canal documentat' },
]

async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: { message: string } }>): Promise<T> {
  const response = await result
  if (!response.ok) throw new Error(response.error.message)
  return response.data
}

function RequestCard({ row, onUpdate, onExport, busy }: {
  row: AdminPrivacyRequest
  onUpdate: (input: { identityVerified?: boolean; status?: string; holdReason?: string; handlingSummary?: string; responseSummary?: string; responseDelivered?: boolean; responseDeliveryChannel?: 'secure_email' | 'authenticated_portal' | 'post' | 'in_person' | 'other'; extendResponseDeadline?: boolean; extensionReason?: string }) => Promise<void>
  onExport: () => Promise<void>
  busy: boolean
}) {
  const [holdReason, setHoldReason] = useState(row.holdReason)
  const [handlingSummary, setHandlingSummary] = useState(row.handlingSummary)
  const [responseSummary, setResponseSummary] = useState(row.responseSummary)
  const [deliveryChannel, setDeliveryChannel] = useState<'secure_email' | 'authenticated_portal' | 'post' | 'in_person' | 'other' | ''>('')
  const [deliveryConfirmed, setDeliveryConfirmed] = useState(false)
  const [identityConfirmed, setIdentityConfirmed] = useState(false)
  const [extensionReason, setExtensionReason] = useState('')
  const [extensionConfirmed, setExtensionConfirmed] = useState(false)
  const canClose = ['in_review', 'on_hold'].includes(row.status)
  return <article className="card admin-workspace__panel">
    <header className="admin-register__record-header"><div><span className="admin-workspace__eyebrow">{typeLabels[row.requestType]}</span><h2>Solicitare #{row.id}</h2></div><span className="admin-register__status">{statusLabels[row.status] ?? row.status}</span></header>
    <dl className="admin-register__facts">
      <div><dt>Persoană</dt><dd>{row.subjectName} · {row.subjectEmail}</dd></div>
      <div><dt>Identitate</dt><dd>{row.identityStatus === 'verified' ? `Confirmată (${row.identityMethod ?? 'metodă neprecizată'})` : 'Neverificată'}</dd></div>
      <div><dt>Termen de răspuns</dt><dd>{new Date(row.responseDueAt).toLocaleDateString('ro-RO')}</dd></div>
      <div><dt>Primire</dt><dd>{new Date(row.createdAt).toLocaleDateString('ro-RO')}</dd></div>
    </dl>
    {row.requestDetails && <p><strong>Detalii primite:</strong> {row.requestDetails}</p>}
    {row.responseExtensionNotifiedAt && row.responseExtensionReason && <p><strong>Prelungire notificată la {new Date(row.responseExtensionNotifiedAt).toLocaleDateString('ro-RO')}:</strong> {row.responseExtensionReason}</p>}
    {row.holdReason && <p><strong>Motiv hold:</strong> {row.holdReason}</p>}
    {row.handlingSummary && <p><strong>Verificări și acțiuni consemnate:</strong> {row.handlingSummary}</p>}
    {row.responseSummary && <p><strong>Rezumat pentru persoană:</strong> {row.responseSummary}</p>}
    {row.responseDeliveredAt && <p><strong>Răspuns transmis:</strong> {new Date(row.responseDeliveredAt).toLocaleString('ro-RO')} · {deliveryChannels.find((channel) => channel.value === row.responseDeliveryChannel)?.label ?? row.responseDeliveryChannel}</p>}
    {row.requestType === 'access' && row.responseExportChecksum && <p><strong>Checksum export:</strong> <code>{row.responseExportChecksum}</code></p>}
    {!['fulfilled', 'refused', 'withdrawn'].includes(row.status) && <div className="stack-12">
      {!row.responseExtensionNotifiedAt && <form className="card admin-workspace__panel stack-12" onSubmit={(event) => {
        event.preventDefault()
        void onUpdate({ extendResponseDeadline: true, extensionReason })
      }}>
        <h3>Prelungirea termenului</h3>
        <p className="muted">Prelungirea se înregistrează doar după ce persoana a fost notificată printr-un canal sigur. Termenul nou este calculat la trei luni de la primirea inițială.</p>
        <label className="field"><span>Motivul prelungirii</span><textarea rows={2} minLength={5} maxLength={500} required value={extensionReason} onChange={(event) => setExtensionReason(event.target.value)} /></label>
        <label><input type="checkbox" checked={extensionConfirmed} onChange={(event) => setExtensionConfirmed(event.target.checked)} /> Am notificat persoana înainte de termenul inițial și i-am comunicat motivul prelungirii.</label>
        <Button type="submit" disabled={busy || !extensionConfirmed}>Înregistrează notificarea și termenul nou</Button>
      </form>}
      {row.status === 'received' && row.identityStatus === 'pending' && <Button disabled={busy} onClick={() => void onUpdate({ status: 'identity_check' })}>Începe verificarea identității</Button>}
      {row.status === 'received' && row.identityStatus === 'verified' && <Button variant="primary" disabled={busy} onClick={() => void onUpdate({ status: 'in_review' })}>Începe analiza</Button>}
      {row.status === 'identity_check' && row.identityStatus === 'pending' && <>
        <label><input type="checkbox" checked={identityConfirmed} onChange={(event) => setIdentityConfirmed(event.target.checked)} /> Am verificat identitatea printr-un canal/document de încredere, fără să atașez aici copii ale actelor.</label>
        <Button variant="primary" disabled={busy || !identityConfirmed} onClick={() => void onUpdate({ identityVerified: true, status: 'in_review' })}>Confirmă identitatea și începe analiza</Button>
      </>}
      {row.status === 'identity_check' && row.identityStatus === 'verified' && <Button variant="primary" disabled={busy} onClick={() => void onUpdate({ status: 'in_review' })}>Începe analiza</Button>}
      {row.status === 'in_review' && row.identityStatus === 'verified' && row.requestType === 'access' && <Button disabled={busy} onClick={() => void onExport()}>Pregătește export pentru revizuire</Button>}
      {canClose && <>
        <form className="admin-register__actions" onSubmit={(event) => { event.preventDefault(); void onUpdate({ status: 'on_hold', holdReason }) }}>
          <Input label="Motivul și temeiul unui hold" value={holdReason} maxLength={500} required onChange={(event) => setHoldReason(event.target.value)} />
          <Button disabled={busy}>Pune în hold</Button>
        </form>
        <form className="stack-12" onSubmit={(event) => {
          event.preventDefault()
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
          const status = submitter?.value === 'refused' ? 'refused' : 'fulfilled'
          void onUpdate({ status, handlingSummary, responseSummary, responseDelivered: true, responseDeliveryChannel: deliveryChannel || undefined })
        }}>
          <label>Verificări și acțiuni efectuate (intern)<textarea value={handlingSummary} minLength={5} maxLength={1500} required rows={3} onChange={(event) => setHandlingSummary(event.target.value)} placeholder="Surse verificate, date rectificate/șterse, excepții păstrate și motivul lor." /></label>
          <label>Rezumatul răspunsului transmis persoanei<textarea value={responseSummary} minLength={5} maxLength={1000} required rows={3} onChange={(event) => setResponseSummary(event.target.value)} /><small>Notează pe scurt ce i-ai comunicat; nu include notele interne sau datele terților.</small></label>
          <Select label="Canalul de transmitere" value={deliveryChannel} required onChange={(event) => setDeliveryChannel(event.target.value as typeof deliveryChannel)} options={deliveryChannels} placeholder="Alege canalul folosit" />
          <label><input type="checkbox" required checked={deliveryConfirmed} onChange={(event) => setDeliveryConfirmed(event.target.checked)} /> Confirm că am transmis răspunsul persoanei prin canalul selectat.</label>
          <div className="admin-register__actions"><Button type="submit" name="status" value="fulfilled" variant="primary" disabled={busy || !deliveryConfirmed || !deliveryChannel}>Marchează soluționată</Button><Button type="submit" name="status" value="refused" disabled={busy || !deliveryConfirmed || !deliveryChannel}>Marchează respinsă</Button></div>
        </form>
      </>}
      {row.status === 'on_hold' && <Button disabled={busy} onClick={() => void onUpdate({ status: 'in_review' })}>Reia analiza</Button>}
    </div>}
  </article>
}

export function PrivacyRequestsPage() {
  const client = useQueryClient()
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const query = useQuery({
    queryKey: ['admin', 'privacy-requests', status],
    queryFn: async () => {
      const suffix = status ? `?status=${encodeURIComponent(status)}` : ''
      return unwrap(apiGet<AdminPrivacyRequest[]>(`/api/admin/privacy/requests${suffix}`, { auth: true }))
    },
  })
  const create = useMutation({
    mutationFn: (input: { subjectName: string; subjectEmail: string; requestType: PrivacyRequestType; requestDetails: string }) => unwrap(createManualPrivacyRequest(input)),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['admin', 'privacy-requests'] }) },
  })
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { identityVerified?: boolean; status?: string; holdReason?: string; responseSummary?: string; extendResponseDeadline?: boolean; extensionReason?: string } }) => unwrap(updateAdminPrivacyRequest(id, input)),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['admin', 'privacy-requests'] }) },
  })

  async function submitIntake(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(''); setError('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await create.mutateAsync({ subjectName: String(form.get('subjectName')), subjectEmail: String(form.get('subjectEmail')), requestType: String(form.get('requestType')) as PrivacyRequestType, requestDetails: String(form.get('requestDetails') ?? '') })
      formElement.reset(); setNotice('Solicitarea a fost înregistrată cu identitate neverificată. Nu accesa datele până la verificarea identității.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Solicitarea nu a putut fi înregistrată.') }
  }

  async function download(row: AdminPrivacyRequest) {
    setError(''); setNotice('')
    try {
      const payload = await unwrap(prepareAccessExport(row.id))
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = `gdpr-access-${row.id}.json`; link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice(`Exportul solicitării #${row.id} este pregătit pentru revizuire și transmitere securizată.`)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Exportul nu a putut fi pregătit.') }
  }

  const busy = create.isPending || update.isPending
  return <section className="admin-register">
    <header><div><h1>Solicitări privind datele personale</h1><p>Registru național cu acces limitat. Verifică identitatea și analizează fiecare sursă înainte de răspuns; exporturile pot conține note și informații despre terți. Pachetul JSON nu este transmis automat persoanei.</p></div><Button disabled={query.isFetching} onClick={() => void query.refetch()}>Reîncarcă</Button></header>
    <form className="card admin-workspace__panel stack-12" onSubmit={(event) => void submitIntake(event)}>
      <h2>Înregistrează o solicitare primită în afara contului</h2>
      <p className="muted">Introdu numele, emailul, dreptul solicitat și o descriere scurtă dacă este necesară. Nu atașa acte sau documente; toate cererile pornesc cu identitatea neverificată.</p>
      <Input name="subjectName" label="Numele persoanei" required minLength={2} maxLength={160} />
      <Input name="subjectEmail" label="Emailul de răspuns" type="email" required maxLength={180} />
      <Select name="requestType" label="Drept solicitat" options={requestTypes} />
      <label className="field"><span>Detalii relevante pentru solicitare (opțional)</span><textarea name="requestDetails" maxLength={1000} rows={2} /></label>
      <Button type="submit" variant="primary" disabled={busy}>Înregistrează în așteptarea verificării</Button>
    </form>
    <div className="admin-register__actions"><Select label="Filtrează starea" value={status} onChange={(event) => setStatus(event.target.value)} options={[{ value: '', label: 'Toate' }, ...Object.entries(statusLabels).map(([value, label]) => ({ value, label }))]} /></div>
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    {create.isError && <p role="alert">{create.error.message}</p>}{update.isError && <p role="alert">{update.error.message}</p>}
    {query.isPending ? <p role="status">Se încarcă registrul…</p> : query.isError ? <p role="alert">{query.error.message}</p> : query.data.length ? <div className="admin-register__list">{query.data.map((row) => <RequestCard key={row.id} row={row} busy={busy} onUpdate={async (input) => { setError(''); try { await update.mutateAsync({ id: row.id, input }) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Modificarea nu a putut fi salvată.') } }} onExport={() => download(row)} />)}</div> : <p>Nu sunt solicitări pentru filtrul curent.</p>}
  </section>
}

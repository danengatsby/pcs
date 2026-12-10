import { useState, type FormEvent } from 'react'
import { Button, Input, Select } from '@components'
import { createPublicPrivacyRequest, type PrivacyRequestType } from '@features/profile/api/privacyRequests'

const options: Array<{ value: PrivacyRequestType; label: string }> = [
  { value: 'access', label: 'Acces și copie a datelor' },
  { value: 'rectification', label: 'Rectificarea datelor' },
  { value: 'erasure', label: 'Ștergerea datelor' },
  { value: 'restriction', label: 'Restricționarea prelucrării' },
  { value: 'portability', label: 'Portabilitatea datelor' },
  { value: 'objection', label: 'Opoziție la prelucrare' },
  { value: 'consent_withdrawal', label: 'Retragerea consimțământului' },
]

export function PrivacyRightsForm() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<{ reference: string; responseDueAt: string } | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true); setError(''); setReceipt(null)
    try {
      const response = await createPublicPrivacyRequest({
        subjectName: String(data.get('subjectName')),
        subjectEmail: String(data.get('subjectEmail')),
        requestType: String(data.get('requestType')) as PrivacyRequestType,
        requestDetails: String(data.get('requestDetails') ?? ''),
      })
      if (!response.ok) { setError(response.error.message); return }
      setReceipt({ reference: response.data.reference, responseDueAt: response.data.responseDueAt })
      form.reset()
    } catch { setError('Solicitarea nu a putut fi trimisă. Încearcă din nou mai târziu.') }
    finally { setBusy(false) }
  }

  return <div className="card contact-card">
    <form className="stack-12" onSubmit={(event) => void submit(event)}>
      <Input name="subjectName" label="Nume complet" required minLength={2} maxLength={160} autoComplete="name" />
      <Input name="subjectEmail" label="Email pentru corespondență" type="email" required maxLength={180} autoComplete="email" />
      <Select name="requestType" label="Drept exercitat" options={options} />
      <label className="field"><span>Ce date sau înregistrare privește solicitarea? (opțional)</span><textarea name="requestDetails" maxLength={1000} rows={3} /><small>La rectificare, indică pe scurt câmpul și corectura cerută.</small></label>
      <p className="muted">Nu trimite acte de identitate sau documente în formular. Limitează descrierea la informația necesară; evită date sensibile suplimentare. Cererea nu confirmă identitatea și nu deschide accesul la dosare până la verificarea manuală.</p>
      <Button type="submit" variant="primary" loading={busy}>Trimite solicitarea</Button>
      {error && <p className="alert error" role="alert">{error}</p>}
      {receipt && <p className="alert" role="status">Solicitarea #{receipt.reference} a fost înregistrată. Termenul inițial de răspuns: {new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium' }).format(new Date(receipt.responseDueAt))}. Personalul poate cere informații suplimentare pentru verificarea identității.</p>}
    </form>
  </div>
}

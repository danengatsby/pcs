import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button, Input } from '@components'
import { apiPost } from '@lib/http'
import { clearPasswordResetToken, readPasswordResetToken } from '@lib/passwordResetToken'

type ResetMessage = { message: string }

export function PasswordResetRequestPage(): JSX.Element {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function requestReset(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await apiPost<ResetMessage>('/api/auth/password-reset/request', { email: email.trim() })
    if (result.ok) setSent(true)
    else setError(result.error.message)
    setBusy(false)
  }

  return <div className="signin-page">
    <section className="card contact-card signin-page__card">
      <h1>Resetare parolă</h1>
      {sent ? <>
        <p role="status">Dacă există un cont cu această adresă, vei primi un email cu linkul de resetare.</p>
        <p><Link to="/auth/signin">Înapoi la autentificare</Link></p>
      </> : <form className="signin-form" onSubmit={event => { void requestReset(event) }}>
        <p>Introdu adresa de email folosită la înscriere. Dacă există un cont, trimitem acolo un link unic.</p>
        <Input id="password-reset-email" label="Email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required disabled={busy} />
        {error ? <div className="alert error" role="alert">{error}</div> : null}
        <Button type="submit" disabled={busy}>{busy ? 'Se trimite...' : 'Trimite linkul'}</Button>
        <p><Link to="/auth/signin">Înapoi la autentificare</Link></p>
      </form>}
    </section>
  </div>
}

export function PasswordResetCompletePage(): JSX.Element {
  const [token] = useState(readPasswordResetToken)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [complete, setComplete] = useState(false)
  const [error, setError] = useState(token ? '' : 'Deschide linkul complet de resetare primit pe email sau solicită unul nou.')

  async function completeReset(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (busy || !token) return
    if (password !== confirmation) {
      setError('Parolele nu coincid.')
      return
    }
    setBusy(true)
    setError('')
    const result = await apiPost<ResetMessage>('/api/auth/password-reset/complete', { token, password })
    if (result.ok) {
      clearPasswordResetToken()
      setPassword('')
      setConfirmation('')
      setComplete(true)
    } else setError(result.error.message)
    setBusy(false)
  }

  return <div className="signin-page">
    <section className="card contact-card signin-page__card">
      <h1>Alege o parolă nouă</h1>
      {complete ? <>
        <p role="status">Parola a fost schimbată. Te poți autentifica acum.</p>
        <p><Link to="/auth/signin">Autentificare</Link></p>
      </> : token ? <form className="signin-form" onSubmit={event => { void completeReset(event) }}>
        <Input id="password-reset-new" label="Parolă nouă" type="password" autoComplete="new-password" minLength={6} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} required disabled={busy} hint="Minimum 6 caractere, cu cel puțin o literă și o cifră." />
        <Input id="password-reset-confirm" label="Confirmă parola" type="password" autoComplete="new-password" minLength={6} maxLength={128} value={confirmation} onChange={event => setConfirmation(event.target.value)} required disabled={busy} />
        {error ? <div className="alert error" role="alert">{error}</div> : null}
        <Button type="submit" disabled={busy}>{busy ? 'Se schimbă parola...' : 'Schimbă parola'}</Button>
      </form> : <>
        <div className="alert error" role="alert">{error}</div>
        <p><Link to="/auth/password-reset">Solicită un link nou</Link></p>
      </>}
    </section>
  </div>
}

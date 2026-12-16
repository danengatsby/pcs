import { useState } from 'react'
import { Link } from 'react-router-dom'
import { publicContactEmail } from '@features/contact/publicContactEmail'

export function LocalProposal() {
  const [place, setPlace] = useState('')
  const [issue, setIssue] = useState('')
  const [idea, setIdea] = useState('')
  const ready = place.trim() && issue.trim() && idea.trim()
  const message = [place.trim(), issue.trim(), idea.trim()].join('\n\n')
  const mailto = `mailto:${publicContactEmail}?subject=${encodeURIComponent('Propunere locală – ' + place.trim())}&body=${encodeURIComponent(message)}`

  return (
    <section id="propunere" className="pcs-feature" aria-labelledby="proposal-title">
      <div className="hero-kicker">Participare fără cont</div>
      <h2 id="proposal-title">Propune o îmbunătățire în localitatea ta</h2>
      <p>De exemplu, verifică dacă orarul transportului permite accesul la un centru de zi.
        <Link className="text-link" to="/blog#centre-de-zi"> Vezi ghidul de verificare.</Link></p>
      <p>Completează cele trei câmpuri fără date personale sau medicale.
        Textul rămâne în acest browser până alegi să îl trimiți prin e-mail.</p>
      <div className="pcs-proposal">
        <label className="field">Județ și localitate
          <input value={place} maxLength={90} onChange={event => setPlace(event.target.value)} />
        </label>
        <label className="field">Ce ai observat?
          <textarea value={issue} maxLength={350} rows={3} onChange={event => setIssue(event.target.value)} />
        </label>
        <label className="field">Ce schimbare propui?
          <textarea value={idea} maxLength={350} rows={3} onChange={event => setIdea(event.target.value)} />
        </label>
      </div>
      <p>Destinatarul este <strong>{publicContactEmail}</strong>. Verifică mesajul în aplicația de e-mail înainte de trimitere.</p>
      {ready && <>
        <a className="btn primary" href={mailto}>Deschide e-mailul cu propunerea</a>
        <details><summary>Preferi să copiezi mesajul?</summary>
          <textarea className="pcs-copy" aria-label="Textul propunerii" value={message} readOnly rows={7} onFocus={event => event.target.select()} />
        </details>
      </>}
    </section>
  )
}

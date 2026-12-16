import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { publicContactEmail } from '@features/contact/publicContactEmail'

export function LocalProposal() {
  const [place, setPlace] = useState('')
  const [issue, setIssue] = useState('')
  const [idea, setIdea] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const proposalText = useRef<HTMLTextAreaElement | null>(null)
  const proposalDetails = useRef<HTMLDetailsElement | null>(null)
  const ready = place.trim() && issue.trim() && idea.trim()
  const message = [place.trim(), issue.trim(), idea.trim()].join('\n\n')
  const mailto = `mailto:${publicContactEmail}?subject=${encodeURIComponent('Propunere locală – ' + place.trim())}&body=${encodeURIComponent(message)}`

  async function copyProposal() {
    setCopyStatus('')
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message)
      } else {
        if (proposalDetails.current) proposalDetails.current.open = true
        proposalText.current?.focus()
        proposalText.current?.select()
        if (!document.execCommand('copy')) throw new Error('copy failed')
      }
      setCopyStatus('Textul a fost copiat. Îl poți trimite din aplicația ta de e-mail sau din webmail.')
    } catch {
      if (proposalDetails.current) proposalDetails.current.open = true
      proposalText.current?.focus()
      proposalText.current?.select()
      setCopyStatus('Copiază manual textul selectat, apoi trimite-l din e-mail sau webmail.')
    }
  }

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
      <p>Destinatarul este <strong>{publicContactEmail}</strong>. Dacă nu se deschide aplicația de e-mail, poți copia textul și îl poți trimite din webmail sau de pe alt dispozitiv.</p>
      {ready && <>
        <div className="pcs-proposal__actions">
          <a className="btn primary" href={mailto}>Deschide e-mailul cu propunerea</a>
          <button className="btn" type="button" onClick={() => void copyProposal()}>Copiază textul propunerii</button>
        </div>
        <p className="pcs-proposal__status" role="status" aria-live="polite">{copyStatus}</p>
        <details ref={proposalDetails}><summary>Vezi textul complet</summary>
          <textarea ref={proposalText} className="pcs-copy" aria-label="Textul propunerii" value={message} readOnly rows={7} onFocus={event => event.target.select()} />
        </details>
      </>}
    </section>
  )
}

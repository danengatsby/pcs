import { useEffect, useState } from 'react'
import { Link, useLocation, useMatch } from 'react-router-dom'
import {
  collectSitePageVisit,
  isPublicAnalyticsPage,
  readSiteAnalyticsConsent,
  revokeSiteVisitConsent,
  writeSiteAnalyticsConsent,
  type SiteAnalyticsConsent,
} from '@lib/siteVisitAnalytics'
import './siteVisitConsent.css'

export function SiteVisitConsent() {
  const location = useLocation()
  const isAdmin = useMatch('/admin/*')
  const [consent, setConsent] = useState<SiteAnalyticsConsent>(readSiteAnalyticsConsent)
  const canTrackCurrentPage = !isAdmin && isPublicAnalyticsPage(location.pathname)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const showSettings = settingsOpen || (consent === null && canTrackCurrentPage)
  const [error, setError] = useState('')

  useEffect(() => {
    if (consent !== 'accepted' || !isPublicAnalyticsPage(location.pathname)) return
    void collectSitePageVisit(location.pathname).catch(() => undefined)
  }, [consent, location.pathname])

  async function choose(next: 'accepted' | 'refused') {
    setError('')
    let revocationFailed = false
    if (next === 'refused') {
      try { await revokeSiteVisitConsent() }
      catch {
        revocationFailed = true
        setError('Retragerea nu a putut fi confirmată de server. Reîncearcă; vizitele noi au fost oprite în acest browser.')
      }
    }
    writeSiteAnalyticsConsent(next)
    setConsent(next)
    setSettingsOpen(revocationFailed)
  }

  return <>
    {!showSettings ? <button className="site-visit-consent__settings" type="button" onClick={() => setSettingsOpen(true)}>Preferințe statistici</button> : null}
    {showSettings && canTrackCurrentPage ? <aside className="site-visit-consent" aria-labelledby="site-visit-consent-title">
      <div className="site-visit-consent__copy">
        <h2 id="site-visit-consent-title">Statistici de vizitare</h2>
        <p>Cu acordul tău, păstrăm în registrul activ IP-ul, paginile publice accesate și țara aproximativă timp de 15 zile. Dacă trimiți formularul de înscriere în aceeași sesiune de navigare, asociem vizita cu înscrierea. Nu folosim un serviciu extern de geolocalizare. Copiile de siguranță urmează politica lor separată. Poți retrage acordul de aici.</p>
        <Link to="/documente/regulament-gdpr">Detalii despre protecția datelor</Link>
        {error ? <p role="alert">{error}</p> : null}
      </div>
      <div className="site-visit-consent__actions">
        <button type="button" className="btn primary" onClick={() => void choose('accepted')}>Accept statistici</button>
        <button type="button" className="btn" onClick={() => void choose('refused')}>Refuz</button>
      </div>
    </aside> : null}
    {showSettings && !canTrackCurrentPage ? <aside className="site-visit-consent" aria-labelledby="site-visit-consent-title">
      <div className="site-visit-consent__copy">
        <h2 id="site-visit-consent-title">Preferințe statistici</h2>
        <p>Statisticile înregistrează IP-ul și paginile publice timp de 15 zile, numai după acord explicit. Refuzul sau retragerea opresc colectarea și șterg sesiunea curentă.</p>
        <Link to="/documente/regulament-gdpr">Detalii despre protecția datelor</Link>
        {error ? <p role="alert">{error}</p> : null}
      </div>
      <div className="site-visit-consent__actions">
        <button type="button" className="btn primary" onClick={() => void choose('accepted')}>Accept statistici</button>
        <button type="button" className="btn" onClick={() => void choose('refused')}>Refuz și șterge sesiunea</button>
      </div>
    </aside> : null}
  </>
}

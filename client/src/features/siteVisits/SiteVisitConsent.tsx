import { useEffect, useState, type ReactNode } from 'react'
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

export function SiteVisitConsent({ children }: { children: ReactNode }) {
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
    if (next === 'refused' && (consent === 'accepted' || error)) {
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

  const settings = !showSettings ? (
    <button className="site-visit-consent__settings" type="button" onClick={() => setSettingsOpen(true)}>
      Preferințe statistici
    </button>
  ) : (
    <aside className="site-visit-consent" aria-labelledby="site-visit-consent-title">
      <div className="site-visit-consent__copy">
        <h2 id="site-visit-consent-title">Statistici opționale</h2>
        <p>
          Numărăm totalul zilnic și dacă refuzi. Cu acordul tău, păstrăm IP-ul, paginile vizitate și țara aproximativă
          cel mult 15 zile. Cookie-ul statistic este trimis numai rutelor de statistici, nu și formularului de aderare.
        </p>
        <details>
          <summary>Detalii și retragerea acordului</summary>
          <p>
            Formularul de aderare nu primește identificatorul sesiunii statistice, iar aplicația nu creează o legătură
            directă între vizită și cerere. Registrul statistic păstrează IP-ul și paginile numai în scopul măsurării
            traficului, pentru perioada indicată.
          </p>
          <p>
            Termenul se aplică registrului activ. Copiile de siguranță au o politică separată.
            Nu folosim un serviciu extern de geolocalizare. Poți retrage acordul din „Preferințe statistici”
            la finalul paginii. Refuzul nu afectează navigarea sau trimiterea cererii de aderare.
          </p>
          <Link to="/documente/regulament-gdpr">Protecția datelor</Link>
        </details>
        {error ? <p role="alert">{error}</p> : null}
      </div>
      <div className="site-visit-consent__actions">
        <button type="button" onClick={() => void choose('accepted')}>Accept statistici</button>
        <button type="button" onClick={() => void choose('refused')}>
          {consent === 'accepted' ? 'Retrag acordul' : 'Refuz'}
        </button>
      </div>
    </aside>
  )

  return (
    <>
      {children}
      {settings}
    </>
  )
}

import { Link, Outlet, ScrollRestoration, useMatch, type Location } from 'react-router-dom'
import { useAuth } from '@features/auth/context'
import { headquarters } from '@features/contact/headquarters'
import { SiteHeader } from './SiteHeader'
import { openSiteVisitPreferencesEvent, SiteVisitConsent } from '@features/siteVisits/SiteVisitConsent'

// Browser entries opened directly share the router's initial "default" key.
function scrollKey({ key, pathname }: Location) {
  return key === 'default' ? key + pathname : key
}

export function AppLayout() {
  const { user } = useAuth()
  const isAdmin = useMatch('/admin/*')

  return (
    <div className="app-shell">
      <SiteHeader administrative={!!isAdmin} />

      <SiteVisitConsent>
        <main className="site-main" id="main-content" tabIndex={-1}>
          <div className={`container${isAdmin ? ' container--admin' : ''}`}>
            <Outlet />
          </div>
        </main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <div className="footer-left">
              <strong>PCS — Partidul Conservator al Seniorilor</strong>
              <div className="muted">Respect, demnitate și solidaritate</div>
              <address className="footer-address">
                Sediul central: {headquarters}
                <br />
                <Link to="/contact">Date de contact și organizații județene</Link>
              </address>
              {user ? <div className="muted">Conectat ca {user.fullName}</div> : null}
            </div>
            <nav className="footer-links" aria-label="Linkuri utile">
              <div>
                <strong>Documente</strong>
                <Link to="/documente/statut">Statutul PCS</Link>
                <Link to="/documente/program-politic">Programul politic</Link>
                <Link to="/manifest">Manifestul PCS</Link>
              </div>
              <div>
                <strong>Încredere</strong>
                <Link to="/documente/regulament-gdpr">Protecția datelor (GDPR)</Link>
                <Link to="/initiative/transparenta">Transparență</Link>
                <Link to="/aderare">Aderă la PCS</Link>
                <button
                  className="footer-preferences-link"
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(openSiteVisitPreferencesEvent))}
                >
                  Preferințe statistici
                </button>
              </div>
            </nav>
          </div>
          <div className="container footer-bottom muted">© {new Date().getFullYear()} PCS · Partidul Conservator al Seniorilor</div>
        </footer>
      </SiteVisitConsent>
      <ScrollRestoration getKey={scrollKey} />
    </div>
  )
}

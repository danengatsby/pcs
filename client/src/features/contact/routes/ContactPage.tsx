import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useCounties } from '../hooks/useCounties'
import { usePublicOrganizations } from '../hooks/usePublicOrganizations'
import { JoinRequestForm } from '../components/JoinRequestForm'
import { PrivacyRightsForm } from '../components/PrivacyRightsForm'
import { publicContactEmail } from '../publicContactEmail'
import { headquarters } from '../headquarters'

const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(headquarters)}`

const publicContactPhone = import.meta.env.VITE_PUBLIC_CONTACT_PHONE?.trim()
const publicOfficeHours = import.meta.env.VITE_PUBLIC_OFFICE_HOURS?.trim()
  || 'Audiențe și întâlniri numai cu programare confirmată în prealabil.'

const responsibilities = [
  {
    area: 'Petiții și audiențe',
    title: 'Solicitări generale',
    description: 'Trimite petiții, invitații sau cereri de audiență la adresa publicată și indică în subiect ce răspuns cauți.',
  },
  {
    area: 'Probleme locale',
    title: 'Îndrumare pentru județul tău',
    description: 'Menționează județul și localitatea. Registrul public nu afișează deocamdată organizații teritoriale active.',
  },
  {
    area: 'Solicitări media',
    title: 'Presa și comunicare',
    description: 'Trimite solicitarea la adresa publicată și precizează publicația, termenul și subiectul.',
  },
]

export function MembershipPage() {
  const { loading, error, counties } = useCounties()
  const {
    organizations,
    loading: organizationsLoading,
    error: organizationsError,
  } = usePublicOrganizations()
  const hasPublicTerritorialOrganizations = organizations.some(
    (organization) => organization.level !== 'national',
  )

  return (
    <section className="contact-membership" id="aderare" aria-labelledby="contact-membership-title">
      <div className="contact-membership__intro">
        <h1 id="contact-membership-title">Aderare la PCS</h1>
        <p>Formularul creează un cont în care poți urmări stadiul cererii. Telefonul și competențele sunt opționale.</p>
        <a className="btn primary contact-membership__jump" href="#formular-aderare">
          Mergi la formular
        </a>

        <section className="membership-quick-summary" aria-labelledby="membership-quick-summary-title">
          <h2 id="membership-quick-summary-title">Înainte să începi</h2>
          <ul>
            <li>Aproximativ 3 minute și 2 pași. Telefonul, competențele și motivația sunt opționale.</li>
            <li>{organizationsLoading
              ? 'Verificăm registrul organizațional public.'
              : organizationsError
                ? 'Registrul organizațional nu a putut fi verificat; cere Secretariatului să confirme cine preia cererea.'
                : hasPublicTerritorialOrganizations
                  ? <>Consultă <Link className="text-link" to="/contact#filiale">organizațiile teritoriale publicate</Link> pentru județul tău.</>
                  : 'Nu sunt publicate filiale active; cere Secretariatului să confirme cine preia cererea.'}</li>
            <li>Cuantumul și periodicitatea cotizației nu sunt confirmate în copia statutului disponibilă.</li>
          </ul>
          <a className="text-link" href={`mailto:${publicContactEmail}?subject=${encodeURIComponent('Întrebări înainte de cererea de aderare')}`}>
            Întreabă Secretariatul înainte să trimiți cererea
          </a>
        </section>

        <div className="membership-document-note" role="note">
          <strong>Statutul public este o copie pentru consultare.</strong>
          <p>
            Data adoptării, referința actului de aprobare și pasajele privind înregistrarea nu sunt confirmate în copia disponibilă.
            Acest document nu confirmă înregistrarea juridică a PCS. Verifică informațiile direct în registrul public.
          </p>
          <a href="https://www.tribunalulbucuresti.ro/index.php/partide-si-aliante-politice/partide-politice/partide-politice" target="_blank" rel="noreferrer">
            Registrul partidelor politice — Tribunalul București ↗
          </a>
        </div>

        <details className="membership-details">
          <summary>Ce se întâmplă după trimitere?</summary>
          <ol>
            <li>Primești confirmarea prin e-mail. Până la aprobare, contul are statut de susținător.</li>
            <li>Formularul nu atribuie automat o filială sau un responsabil. Copia statutului publicată pentru consultare prevede trimiterea cererii la organizația teritorială de la domiciliu.</li>
            <li>{organizationsLoading
              ? 'Se verifică registrul organizațional public.'
              : organizationsError
                ? 'Registrul organizațional nu a putut fi verificat. Secretariatul trebuie să confirme cine preia cererea și dacă termenul din copia statutului se aplică.'
                : hasPublicTerritorialOrganizations
                  ? 'Termenul de 30 de zile este prevăzut în copia statutului pentru consultare.'
                  : 'Registrul public nu afișează filiale active. Secretariatul trebuie să confirme cine preia cererea și dacă termenul de 30 de zile din copia statutului se aplică în acest caz.'}
              {' '}Poți urmări stadiul în <Link className="text-link" to="/profil">profilul tău</Link> și poți cere îndrumare la{' '}
              <a className="text-link" href={`mailto:${publicContactEmail}?subject=${encodeURIComponent('Organizația care preia cererile de aderare')}`}>Secretariatul PCS</a>.</li>
          </ol>
          {!organizationsLoading && organizationsError ? <p role="status">Registrul organizațional nu a putut fi verificat momentan.</p> : null}
        </details>

        <details className="membership-details">
          <summary>Condiții, drepturi și responsabilități</summary>
          <section className="membership-facts" aria-labelledby="membership-facts-title">
            <h2 id="membership-facts-title">Rezumat din statutul pentru consultare</h2>
            <p>Datele de adoptare și înregistrare nu sunt confirmate în copia disponibilă.</p>
            <ul>
              <li>Statutul prevede cetățenia română, dreptul de vot, aderarea la valorile și programul PCS și lipsa calității de membru al altui partid. Sunt prevăzute și incompatibilități legale.</li>
              <li>Copia statutului folosește formulări diferite despre cotizație: lunară la obligațiile membrilor și anuală la sursele de finanțare. Suma și periodicitatea aplicabile nu sunt confirmate; întreabă Secretariatul înainte de a trimite cererea.</li>
            </ul>
            <p>Aderarea este voluntară. <Link className="text-link" to="/documente/legea-14#cap2">Legea partidelor politice, capitolul despre membri →</Link></p>
            <details>
              <summary>Vezi pe scurt drepturile și obligațiile membrilor</summary>
              <p>Drepturile prevăzute includ participarea la activități, alegerea și ocuparea funcțiilor interne, susținerea unei candidaturi, consultarea rapoartelor financiare, formularea de petiții, retragerea prin cerere scrisă fără justificare și dreptul la apărare în proceduri disciplinare.</p>
              <p>Obligațiile prevăzute includ respectarea Statutului, programului și hotărârilor, plata cotizației stabilite, participarea la activitatea organizației, respectarea deciziilor votate și evitarea acțiunilor care prejudiciază partidul sau a calității simultane de membru al altui partid.</p>
            </details>
            <p><Link className="text-link" to="/documente/statut#cap3">Citește articolele 6–8 din Statut →</Link></p>
          </section>
        </details>

        <p><Link className="text-link" to="/contact">Ai o întrebare? Contactează PCS</Link></p>
      </div>
      <JoinRequestForm
        countiesLoading={loading}
        countiesError={error}
        counties={counties}
        organizationsLoading={organizationsLoading}
        organizationsError={organizationsError}
        hasPublicTerritorialOrganizations={hasPublicTerritorialOrganizations}
      />
    </section>
  )
}

export function ContactPage() {
  const { hash, search } = useLocation()
  if (hash === '#aderare') return <Navigate replace to={{ pathname: '/aderare', search }} />
  return <ContactDetails />
}

function ContactDetails() {
  const {
    organizations,
    loading: organizationsLoading,
    error: organizationsError,
  } = usePublicOrganizations()

  const nationalOrganization = organizations.find((organization) => organization.level === 'national')
  const { counties = [] } = useCounties()
  const [county, setCounty] = useState('')
  const branches = organizations.filter((org) => org.level !== 'national' && (
    !county || org.county === county || org.territories.some((label) => label === county || label.endsWith(`, ${county}`))
  ))
  const hasPublishedBranches = organizations.some((org) => org.level !== 'national')
  const generalEmail = nationalOrganization?.officialEmail || publicContactEmail
  const branchEmail = `mailto:${generalEmail}?subject=${encodeURIComponent('Informații despre organizația teritorială' + (county ? ' – ' + county : ''))}`
  const generalPhone = nationalOrganization?.phone?.trim() || publicContactPhone
  const phoneHref = generalPhone ? `tel:${generalPhone.replace(/[^\d+]/g, '')}` : null
  const nationalLeaders = nationalOrganization?.leaders ?? []

  return (
    <div className="contact-page" aria-busy={organizationsLoading}>
      <section className="contact-hero contact-section" id="coordonate" aria-labelledby="contact-title">
        <div>
          <h1 id="contact-title">Contact PCS</h1>
          <p className="lead">Pentru informații sau programări, scrie echipei naționale.</p>
          <div className="contact-channels">
            {phoneHref ? <a href={phoneHref}>{generalPhone}</a> : null}
            <a href={`mailto:${generalEmail}`}>{generalEmail}</a>
              {!phoneHref ? <span className="contact-channel-note">Nu este publicat un număr de telefon.</span> : null}
          </div>
        </div>
        <aside className="contact-hero__aside">
          <span>Sediu central</span>
          <strong>{headquarters}</strong>
          <a className="text-link" href={mapsUrl} target="_blank" rel="noreferrer">Deschide harta ↗</a>
          <p>{publicOfficeHours}</p>
        </aside>
      </section>
      <nav className="contact-shortcuts" aria-label="Informații și solicitări">
        <Link className="btn" to="#filiale">Organizații locale</Link>
        <Link className="btn" to="#conducere">Cine răspunde?</Link>
        <Link className="btn" to="#drepturi-gdpr">Date personale</Link>
        <Link className="btn" to="/aderare">Aderă la PCS</Link>
      </nav>

      <section className="contact-section" id="filiale" aria-labelledby="contact-branches-title">
        <div className="contact-section__heading">
          <div>
            <div className="hero-kicker">În teritoriu</div>
            <h2 id="contact-branches-title">Organizații județene și locale</h2>
          </div>
          <p>Sunt afișate exclusiv organizațiile active și datele aprobate editorial în registrul PCS.</p>
        </div>

        {organizationsLoading ? <p className="contact-registry-state">Se încarcă registrul teritorial…</p> : null}
        {organizationsError ? (
          <div className="contact-registry-state contact-registry-state--empty" role="alert">
            <strong>Registrul organizațional nu a putut fi încărcat.</strong>
            <p>
              Poți contacta echipa națională și menționa județul și localitatea, ca să primești îndrumare.
            </p>
            <div className="hero-actions">
              <a className="btn primary" href={branchEmail}>Scrie echipei naționale</a>
              {phoneHref ? <a className="btn" href={phoneHref}>Sună la PCS</a> : null}
            </div>
          </div>
        ) : null}
        {!organizationsLoading && !organizationsError && branches.length === 0 ? (
          <div className="contact-registry-state contact-registry-state--empty">
            <strong role="status">{county ? `Pentru ${county} nu este publicată o filială.` : 'Nu există încă filiale publicate în registru.'}</strong>
            <p>
              Contactează echipa națională și menționează județul și localitatea. Nu trebuie să completezi o cerere de
              aderare ca să ceri informații.
            </p>
            <div className="hero-actions">
              <a className="btn primary" href={branchEmail}>Scrie echipei naționale</a>
              {phoneHref ? <a className="btn" href={phoneHref}>Sună la PCS</a> : null}
              <a className="text-link" href="#coordonate">Vezi toate datele de contact</a>
            </div>
          </div>
        ) : null}

        {!organizationsLoading && !organizationsError && hasPublishedBranches && counties.length > 0 && (
          <label className="field pcs-county">
            <span>Filtrează organizațiile după județ sau municipiul București</span>
            <select value={county} onChange={(event) => setCounty(event.target.value)}>
              <option value="">Toate județele</option>
              {counties.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        )}

        {branches.length > 0 ? (
          <div className="contact-branches">
            {branches.map((branch) => (
              <article className="contact-branch" key={branch.id}>
                <div className="contact-branch__header">
                  <div>
                    <span>{branch.level === 'county' ? 'Organizație județeană' : branch.level === 'municipal' ? 'Organizație municipală' : 'Organizație locală'}</span>
                    <h3>{branch.name}</h3>
                  </div>
                  <strong>{branch.territories.join(' · ') || branch.county}</strong>
                </div>

                {branch.leaders.length > 0 ? (
                  <div className="contact-branch__leaders">
                    {branch.leaders.map((leader) => (
                      <p key={`${leader.positionTitle}-${leader.fullName}`}>
                        <span>{leader.positionTitle}</span>
                        <strong>{leader.fullName}</strong>
                      </p>
                    ))}
                  </div>
                ) : null}

                <div className="contact-branch__channels">
                  {branch.headquarters ? <span>{branch.headquarters}</span> : null}
                  {branch.officialEmail ? <a href={`mailto:${branch.officialEmail}`}>{branch.officialEmail}</a> : null}
                  {branch.phone ? (
                    <a href={`tel:${branch.phone.replace(/[^\d+]/g, '')}`}>{branch.phone}</a>
                  ) : null}
                  {!branch.headquarters && !branch.officialEmail && !branch.phone ? (
                    <span>Datele de contact ale filialei sunt în curs de publicare.</span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <section className="contact-section" id="conducere" aria-labelledby="contact-responsibilities-title">
        <div className="contact-section__heading">
          <div>
            <div className="hero-kicker">Cine răspunde</div>
          <h2 id="contact-responsibilities-title">Unde trimiți solicitarea</h2>
          </div>
          <p>Nu sunt publicate persoane de contact directe. Toate subiectele de mai jos folosesc aceeași adresă centrală; precizează subiectul mesajului.</p>
        </div>

        <div className="pcs-feature">
          <h3>Conducerea națională</h3>
          <p>Copia statutului disponibilă pentru consultare descrie Congresul ca organ care alege conducerea. Consiliul Național coordonează activitatea
            între congrese, iar Biroul Politic Național reunește președintele, patru vicepreședinți,
            secretarul general și trezorierul național.</p>
          {!organizationsLoading && !organizationsError && nationalLeaders.length === 0 && (
            <p>Registrul public nu afișează deocamdată titularii mandatelor naționale.</p>
          )}
          {organizationsError && <p>Lista titularilor este indisponibilă momentan.</p>}
          <div className="hero-actions">
            <Link className="text-link" to="/documente/statut#cap5">Atribuțiile conducerii</Link>
            <a className="text-link" href={`mailto:${generalEmail}?subject=Conducerea%20PCS`}>Solicită informații despre conducere</a>
          </div>
        </div>

        {nationalLeaders.length > 0 ? (
          <div className="contact-national-leaders" aria-label="Responsabili naționali în funcție">
            {nationalLeaders.map((leader) => (
              <div key={`${leader.positionTitle}-${leader.fullName}`}>
                <span>{leader.positionTitle}</span>
                <strong>{leader.fullName}</strong>
              </div>
            ))}
          </div>
        ) : null}
        <div className="contact-responsibilities">
          {responsibilities.map((responsibility) => (
            <article key={responsibility.title}>
              <span>{responsibility.area}</span>
              <h3>{responsibility.title}</h3>
              <p>{responsibility.description}</p>
              <a className="text-link" href={`mailto:${generalEmail}?subject=${encodeURIComponent(responsibility.title)}`}>Scrie prin secretariat</a>
            </article>
          ))}
        </div>

      </section>

      <section className="contact-section" id="drepturi-gdpr" aria-labelledby="privacy-rights-title">
        <div className="contact-section__heading">
          <div>
            <div className="hero-kicker">Protecția datelor</div>
            <h2 id="privacy-rights-title">Exercită-ți drepturile GDPR</h2>
          </div>
          <p>
            Folosește acest formular și dacă ai trimis o cerere de voluntariat sau mobilizare fără să ai cont în
            platformă. Cererea este verificată înainte de accesul la orice dosar.
          </p>
        </div>
        <PrivacyRightsForm />
      </section>

    </div>
  )
}

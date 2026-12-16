import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import pcsLogo from '../../../assets/pcs-logo.svg'

const priorities = [
  {
    number: '01',
    title: 'Pensia demnă',
    description:
      'Indexare automată la inflația reală, recalculare echitabilă și protejarea puterii de cumpărare după o viață de muncă.',
    commitment: 'Țintă: pensie minimă garantată de 2.500 lei',
  },
  {
    number: '02',
    title: 'Sănătate integrală',
    description:
      'Medicamente esențiale compensate, servicii de geriatrie și îngrijire la domiciliu accesibile în fiecare comunitate.',
    commitment: 'Pachet medical minim garantat pentru seniori',
  },
  {
    number: '03',
    title: 'Incluziune socială activă',
    description:
      'Centre de zi, transport accesibil și programe care păstrează seniorii activi, conectați și respectați.',
    commitment: 'Țintă: 200 de centre de zi până în 2030',
  },
]

export function HomePage() {
  const [videoOpen, setVideoOpen] = useState(false)
  const videoDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = videoDialogRef.current
    if (!dialog) return

    if (videoOpen && !dialog.open) dialog.showModal()
    if (!videoOpen && dialog.open) dialog.close()
  }, [videoOpen])

  return (
    <div className="home home--political">
      <section className="hero home-hero">
        <div className="hero-shell">
          <div className="hero-copy">
            <h1 className="home-hero__headline">
              PARTIDUL CONSERVATOR AL SENIORILOR
            </h1>
            <p className="lead home-hero__lead">
              PCS apără pensia demnă, sănătatea accesibilă și dreptul seniorilor de a decide.
            </p>
            <div className="hero-actions">
              <Link className="btn primary home-hero__primary" to="/aderare">
                Aderă la PCS
              </Link>
              <Link className="btn" to="/documente/program-politic">Citește programul</Link>
              <Link className="btn" to="/contact">Contact și audiențe</Link>
              <button className="btn" type="button" onClick={() => setVideoOpen(true)}>
                Video prezentare PCS
              </button>
            </div>
          </div>

          <aside className="hero-logo home-hero__identity" aria-label="Identitatea Partidului Conservator al Seniorilor">
            <img src={pcsLogo} alt="Sigla PCS" />
            <div>
              <strong>Partidul Conservator al Seniorilor</strong>
              <span>Respect · Demnitate · Solidaritate</span>
            </div>
          </aside>
        </div>
      </section>

      <section className="home-manifest" aria-label="Din Manifestul PCS">
        <p>
          <strong>O societate se judecă și după felul în care își respectă oamenii după o viață de muncă.</strong>{' '}
          Pentru Partidul Conservator al Seniorilor, demnitatea înseamnă un venit previzibil, îngrijire accesibilă,
          o locuință sigură, libertatea de a decide și posibilitatea de a participa la viața comunității.
          Acestea sunt reperele după care cerem să fie evaluate politicile publice.
        </p>
        <p>
          <strong>PCS propune un contract de solidaritate între generații.</strong>{' '}
          Protejarea seniorilor și perspectivele tinerilor trebuie construite împreună: prin muncă declarată,
          servicii publice competente, folosirea responsabilă a banilor și respect pentru contribuția fiecăruia.
          Experiența unei generații poate deveni sprijin pentru următoarea, atunci când instituțiile creează
          condițiile acestei întâlniri.
        </p>
      </section>

      <section className="home-section" id="prioritati" aria-labelledby="home-priorities-title">
        <div className="home-section__heading">
          <div>
            <div className="hero-kicker">Priorități de guvernare</div>
            <h2 id="home-priorities-title">Primele trei angajamente ale PCS</h2>
          </div>
        </div>
        <p className="home-priorities__note">
          Sunt propuneri de politici publice, nu servicii disponibile. Costurile și sursele de finanțare pentru țintele afișate nu sunt publicate în acest rezumat.
        </p>

        <div className="home-priorities">
          {priorities.map((priority) => (
            <article className="home-priority" key={priority.number}>
              <span className="home-priority__number" aria-hidden="true">{priority.number}</span>
              <h3>{priority.title}</h3>
              <p>{priority.description}</p>
              <strong>{priority.commitment}</strong>
            </article>
          ))}
        </div>

        <Link className="text-link home-section__link" to="/documente/program-politic#cap2">
          Vezi cele șapte obiective pentru 2034 →
        </Link>
      </section>

      <nav className="home-resources" aria-label="Informații și participare">
        <Link to="/manifest">Manifestul PCS</Link>
        <Link to="/news">Știri și comunicate</Link>
        <Link to="/contact#conducere">Cine răspunde?</Link>
        <Link to="/contact#filiale">Contact în județul tău</Link>
        <Link to="/mobilizare">Activități și voluntariat</Link>
        <Link to="/documente/program-politic#cap10">Angajamente și raportare</Link>
      </nav>

      <dialog
        className="video-player-dialog"
        ref={videoDialogRef}
        aria-labelledby="video-player-title"
        onCancel={(event) => {
          event.preventDefault()
          setVideoOpen(false)
        }}
        onClose={() => setVideoOpen(false)}
      >
        <div className="video-player-dialog__content">
          <div className="video-player-dialog__heading">
            <div>
              <div className="hero-kicker">Doctrina și programul PCS</div>
              <h2 id="video-player-title">Partidul Conservator al Seniorilor</h2>
            </div>
            <button
              className="btn"
              type="button"
              onClick={() => {
                videoDialogRef.current?.close()
                setVideoOpen(false)
              }}
            >
              ← Înapoi la pagina principală
            </button>
          </div>
          {videoOpen && <video
            className="video-player-dialog__video"
            controls
            playsInline
            preload="metadata"
            poster="/videos/prezentare-pcs.jpg?v=302b7ca6c7e8"
            aria-label="Video de prezentare PCS, cu narațiune și subtitrări în limba română"
          >
            <source src="/videos/ghid-inscriere-pcs.mp4?v=302b7ca6c7e8" type="video/mp4" />
            <a href="/videos/ghid-inscriere-pcs.mp4?v=302b7ca6c7e8">Descarcă filmul</a>
          </video>}
          <p className="video-player-dialog__note">
            6 min 37 s · Narațiune sintetizată și subtitrări în română ·{' '}
            <a className="text-link" href="/video-prezentare.html#capitole">Capitole și transcriere</a>
          </p>
        </div>
      </dialog>
    </div>
  )
}

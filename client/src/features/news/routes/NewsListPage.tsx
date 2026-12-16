import { Link } from 'react-router-dom'
import { useNews } from '../hooks/useNews'
import { NewsPanels } from '../components/NewsPanels'
import { RefreshNewsButton } from '../components/RefreshNewsButton'
import { groupNewsByEditorialSection, newsEditorialSections } from '../editorialSections'

export function NewsListPage() {
  const { items, loading, error, more } = useNews()
  const groupedItems = groupNewsByEditorialSection(items)
  const pcsItemsCount = groupedItems.positions.length + groupedItems.local.length + groupedItems.releases.length
  const published = newsEditorialSections.filter(({ key }) => groupedItems[key].length > 0)


  return (
    <div className="news-hub">
      <section className="news-hub__hero">
        <div>
          <div className="hero-kicker">Centrul editorial PCS</div>
          <h1>Știri și comunicate</h1>
          <p className="lead">
            Ghidurile PCS și informațiile din presă sunt prezentate separat.
          </p>
          <RefreshNewsButton />
        </div>
        {!loading && !error ? (
          <aside className="news-hub__summary" aria-label="Rezumat editorial">
            <div><strong>{pcsItemsCount}</strong>
              <span>{pcsItemsCount === 1 ? 'poziție, activitate sau comunicat PCS' : 'poziții, activități sau comunicate PCS'}</span>
            </div>
            {groupedItems.press.length > 0 && <div>
              <strong>{groupedItems.press.length}</strong>
              <span>{groupedItems.press.length === 1 ? 'informație din sursă externă' : 'informații din surse externe'}</span>
            </div>}
          </aside>
        ) : null}
      </section>

      <article className="pcs-feature" id="ghid-aderare">
        <div className="hero-kicker">Ghid PCS · 13 decembrie 2026</div>
        <h2>O întrebare, o propunere sau o cerere de aderare?</h2>
        <p className="news-card__author">Autor instituțional: PCS</p>
        <p>Poți solicita o audiență sau informații despre localitatea ta fără să deschizi un cont.
          Pentru o propunere, indică locul, problema observată și ce schimbare ar fi utilă.</p>
        <p>Dacă dorești să devii membru, formularul de aderare înregistrează cererea, iar confirmarea prin e-mail atestă primirea ei.
          Copia statutului publicată pentru consultare prevede o decizie teritorială în 30 de zile calendaristice.
          Registrul public nu afișează filiale active, așa că pagina de aderare explică cum să confirmi cine preia cererea.</p>
        <div className="hero-actions">
          <Link className="text-link" to="/contact">Contact și audiențe</Link>
          <Link className="text-link" to="/mobilizare#propunere">Pregătește o propunere</Link>
          <Link className="text-link" to="/documente/statut#cap3">Statutul PCS, art. 6</Link>
        </div>
      </article>

      {!loading && !error && pcsItemsCount === 0 ? (
        <div className="news-hub__state" role="status">
          <p>Nu sunt publicate poziții PCS, activități locale sau comunicate oficiale. Materialul propriu afișat este ghidul de aderare de mai sus.
            {items.length > 0 ? ' Articolele de mai jos provin din surse externe și sunt prezentate cu atribuirea sursei.' : ''}</p>
          <Link className="btn" to="/mobilizare#propunere">Propune un subiect sau o activitate</Link>
        </div>
      ) : null}

      {!loading && !error && published.length > 1 && (
        <nav className="news-hub__directory" aria-label="Secțiuni editoriale">
          {published.map((section) => (
            <a key={section.key} href={`#${section.key}`} className={`news-directory-card is-${section.key}`}>
              <span>{section.kicker}</span>
              <strong>{section.label}</strong>
              <small>
                {groupedItems[section.key].length} {groupedItems[section.key].length === 1 ? 'articol' : 'articole'}
              </small>
            </a>
          ))}
        </nav>
      )}

      {loading ? <p className="news-hub__state">Se încarcă publicațiile…</p> : null}
      {error ? <p className="alert error">Publicațiile nu au putut fi încărcate: {error}</p> : null}

      {!loading && !error && items.length > 0 ? (
        <div className="news-streams">
          {published.map((section) => {
            const sectionItems = groupedItems[section.key]
            return (
              <section
                className={`news-stream news-stream--${section.key}`}
                id={section.key}
                aria-labelledby={`news-stream-${section.key}`}
                key={section.key}
              >
                <header className="news-stream__header">
                  <div>
                    <div className="hero-kicker">{section.kicker}</div>
                    <h2 id={`news-stream-${section.key}`}>{section.label}</h2>
                  </div>
                  {published.length > 1 && <div className="news-stream__description">
                    <p>{section.description}</p>
                    <span>{sectionItems.length} {sectionItems.length === 1 ? 'material' : 'materiale'}</span>
                  </div>}
                </header>

                {section.key === 'press' ? (
                  <div className="news-stream__disclaimer">
                    <strong>Conținut extern</strong>
                    <span>Publicarea în această secțiune nu înseamnă automat susținerea editorială a PCS.</span>
                  </div>
                ) : null}

                <NewsPanels items={sectionItems} section={section.key} />
              </section>
            )
          })}
          {more && (
            <div>
              {more.failed && <p role="alert">Nu am putut încărca următoarele știri. Încearcă din nou.</p>}
              <button type="button" className="btn" onClick={more.load} disabled={more.loading}>
                {more.loading ? 'Se încarcă…' : 'Mai multe știri'}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}

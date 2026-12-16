import { Link, useParams } from 'react-router-dom'
import { DocumentReader } from '../DocumentReader'
import { documentBySlug, documents } from '../config'

export function DocumentPage() {
  const { documentSlug } = useParams()
  const document = documentSlug ? documentBySlug[documentSlug] : undefined

  if (!document) {
    return (
      <section className="document-page">
        <div className="document-page__hero">
          <div>
            <div className="hero-kicker">Documente PCS</div>
            <h1>Document indisponibil</h1>
            <p className="lead">Documentul cerut nu există sau nu este publicat în această secțiune.</p>
          </div>
          <Link className="btn" to="/">
            Înapoi la început
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="document-page">
      <div className="document-page__hero">
        <div>
          <div className="hero-kicker">Documente PCS</div>
          <h1>{document.pageTitle}</h1>
          <p className="lead">{document.description}</p>
          {document.officialUrl && (
            <a className="text-link" href={document.officialUrl} target="_blank" rel="noopener noreferrer">
              Consultă sursa oficială ↗
            </a>
          )}
        </div>
        <a className="btn" href={document.assetPath} target="_blank" rel="noreferrer">
          Deschide separat
        </a>
      </div>

      <nav className="document-page__tabs" aria-label="Navigare documente">
        {documents.map((item) => (
          <Link
            key={item.slug}
            aria-current={item.slug === document.slug ? 'page' : undefined}
            className={`document-page__tab${item.slug === document.slug ? ' is-active' : ''}`}
            to={`/documente/${item.slug}`}
          >
            {item.menuLabel}
          </Link>
        ))}
      </nav>

      <DocumentReader key={document.slug} src={document.assetPath} title={document.pageTitle} />
    </section>
  )
}

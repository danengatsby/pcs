import { DocumentReader } from '@features/documents/DocumentReader'

const manifestVersion = '2026-12-11-titluri-compacte'

export function ManifestPage() {
  return (
    <div className="document-page">
      <section className="manifest-page__toolbar" aria-label="Descărcare manifest">
        <div>
          <h1>Manifestul PCS</h1>
          <span>Ediție extinsă · 7 septembrie 2026 · Alb-negru</span>
        </div>
        <div className="manifest-page__downloads">
          <a className="btn primary" href={`/downloads/Manifestul_PCS.docx?v=${manifestVersion}`} download>
            Descarcă DOCX
          </a>
          <a className="btn" href={`/downloads/Manifestul_PCS.pdf?v=${manifestVersion}`} download>
            Descarcă PDF
          </a>
        </div>
      </section>
      <DocumentReader title="Manifest PCS" src={`/manifest_pcs.html?v=${manifestVersion}`} />
    </div>
  )
}

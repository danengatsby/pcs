// Titlurile per pagina vin de la server (script JSON injectat in index.html),
// ca sa existe o singura sursa pentru HTML-ul initial si navigarea client-side.
const fallbackTitle = 'PCS — Partidul Conservator al Seniorilor'

function readTitleMap(): Record<string, string> {
  const node = document.getElementById('pcs-seo-titles')
  if (!node?.textContent) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(node.textContent)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function resolveDocumentTitle(pathname: string, titles: Record<string, string>): string {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  const exact = titles[normalized]
  if (exact) {
    return exact
  }
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return 'Administrare | PCS'
  }
  if (normalized.startsWith('/blog/')) {
    return 'Articol de blog | PCS'
  }
  if (normalized.startsWith('/news/')) {
    return 'Știre PCS | PCS'
  }
  return titles['/'] ?? fallbackTitle
}

type TitleRouter = {
  state: { location: { pathname: string } }
  subscribe: (listener: (state: { location: { pathname: string } }) => void) => () => void
}

export function syncDocumentTitle(router: TitleRouter): () => void {
  const titles = readTitleMap()
  if (Object.keys(titles).length === 0) {
    // Fara harta (ex. serverul de dezvoltare Vite) pastram titlul din index.html.
    return () => undefined
  }
  let lastPath = router.state.location.pathname
  return router.subscribe((state) => {
    if (state.location.pathname === lastPath) {
      return
    }
    lastPath = state.location.pathname
    document.title = resolveDocumentTitle(lastPath, titles)
  })
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

type Chapter = { hash: string; label: string }

// Only the bundled, same-origin HTML documents are used in this reader.
export function DocumentReader({ src, title }: { src: string; title: string }) {
  const root = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const contents = useRef<HTMLDetailsElement>(null)
  const [page, setPage] = useState<Document | null>(null)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [showBackToContents, setShowBackToContents] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    function updateBackToContentsVisibility() {
      const top = root.current?.getBoundingClientRect().top
      setShowBackToContents(typeof top === 'number' && top < -240)
    }
    updateBackToContentsVisibility()
    window.addEventListener('scroll', updateBackToContentsVisibility, { passive: true })
    window.addEventListener('resize', updateBackToContentsVisibility)
    return () => {
      window.removeEventListener('scroll', updateBackToContentsVisibility)
      window.removeEventListener('resize', updateBackToContentsVisibility)
    }
  }, [chapters.length])

  function load() {
    const doc = frame.current?.contentDocument
    if (!doc) return
    const index = doc.querySelector<HTMLElement>('.reader-contents, .toc')
    if (index) {
      setChapters(Array.from(index.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'), (link) => ({
        hash: link.hash,
        label: link.innerText.trim(),
      })))
      index.hidden = true
    }
    setPage(doc)
  }

  useLayoutEffect(() => {
    const viewer = frame.current
    if (!page || !viewer) return
    // Keep a single scrollbar even after zoom, font changes or rotation.
    function resize() {
      if (viewer && page) viewer.style.height = Math.ceil(page.body.getBoundingClientRect().height) + 'px'
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(page.body, { box: 'border-box' })
    function follow(event: MouseEvent) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
      const target = event.target as HTMLElement | null
      const link = target?.closest<HTMLAnchorElement>('a[href^="#"]')
      if (!link) return
      event.preventDefault()
      void navigate(link.hash)
    }
    page.addEventListener('click', follow)
    return () => {
      observer.disconnect()
      page.removeEventListener('click', follow)
    }
  }, [page, navigate])

  useLayoutEffect(() => {
    if (!page || !location.hash) return
    const target = page.getElementById(location.hash.slice(1))
    if (!target) return
    if (contents.current) contents.current.open = false
    const id = requestAnimationFrame(() => {
      const viewer = frame.current
      if (!viewer) return
      const offset = (document.querySelector('.site-header')?.clientHeight ?? 0)
        + (contents.current?.offsetHeight ?? 0) + 12
      target.tabIndex = -1
      target.focus({ preventScroll: true })
      const y = viewer.getBoundingClientRect().top + target.getBoundingClientRect().top
      window.scrollBy({ top: y - offset, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(id)
  }, [page, location.hash, location.key])

  return (
    <div ref={root} className="document-reader">
      {chapters.length > 0 && (
        <details ref={contents} className="document-reader__contents">
          <summary>Cuprins pe capitole</summary>
          <nav aria-label="Capitole">
            {chapters.map(({ hash, label }) => (
              <Link key={hash} to={hash} aria-current={location.hash === hash ? 'location' : undefined}>
                {label}
              </Link>
            ))}
          </nav>
        </details>
      )}
      <iframe ref={frame} title={title} src={src} onLoad={load} />
      {chapters.length > 0 && showBackToContents ? (
        <button
          className="document-reader__back-to-contents"
          type="button"
          onClick={() => {
            if (contents.current) contents.current.open = true
            contents.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            contents.current?.querySelector('summary')?.focus({ preventScroll: true })
          }}
        >
          Înapoi la cuprins
        </button>
      ) : null}
    </div>
  )
}

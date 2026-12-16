import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Runs inside the route's Suspense boundary, after the destination has mounted.
// ScrollRestoration handles history entries and ordinary page changes.
export function RouteScroll() {
  const { pathname, hash, key } = useLocation()
  const navigation = useNavigationType()

  useLayoutEffect(() => {
    if (/^\/(admin|auth|profil)(\/|$)/.test(pathname)) return
    const main = document.getElementById('main-content')
    if (!main) return
    if (!hash) {
      if (navigation !== 'POP') main.focus({ preventScroll: true })
      return
    }

    const align = () => {
      const target = document.getElementById(hash.slice(1))
      if (!target || !main.contains(target) || target.closest('[aria-busy="true"]')) return false
      if (target.tabIndex < 0) target.tabIndex = -1
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'start' })
      return true
    }
    if (align() || main.querySelector('iframe')) return

    // News and contact sections can move while their data is loading.
    const observer = new MutationObserver(() => {
      if (align()) observer.disconnect()
    })
    observer.observe(main, { childList: true, subtree: true, attributeFilter: ['aria-busy'] })
    return () => observer.disconnect()
  }, [hash, key, navigation, pathname])

  return null
}

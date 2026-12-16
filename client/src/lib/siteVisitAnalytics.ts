import { apiPost } from './http'

const consentStorageKey = 'pcs-site-analytics-consent-v1'
const acceptedChoice = 'accepted'

export type SiteAnalyticsConsent = 'accepted' | 'refused' | null

export function readSiteAnalyticsConsent(): SiteAnalyticsConsent {
  try {
    const value = window.localStorage.getItem(consentStorageKey)
    return value === acceptedChoice ? 'accepted' : value === 'refused' ? 'refused' : null
  } catch { return null }
}

export function writeSiteAnalyticsConsent(consent: Exclude<SiteAnalyticsConsent, null>): void {
  try { window.localStorage.setItem(consentStorageKey, consent) } catch { /* Analytics remains unavailable when storage is blocked. */ }
}

export async function collectSitePageVisit(pagePath: string): Promise<void> {
  const result = await apiPost<{ accepted: boolean }>('/api/site-visits', { pagePath, consentVersion: 1 }, {
    headers: { 'X-PCS-Analytics-Consent': 'accepted' },
  })
  if (!result.ok) throw new Error(result.error.message)
}

export async function revokeSiteVisitConsent(): Promise<void> {
  const result = await apiPost<{ revoked: boolean }>('/api/site-visits/revoke', {}, {
    headers: { 'X-PCS-Analytics-Consent': 'revoked' },
  })
  if (!result.ok) throw new Error(result.error.message)
}

export function isPublicAnalyticsPage(path: string): boolean {
  const normalized = path.toLowerCase()
  return !['/admin', '/profil', '/auth', '/parola'].some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))
}

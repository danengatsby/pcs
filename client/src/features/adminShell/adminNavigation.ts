export const adminNavigationGroups = [
  { key: 'overview', label: 'Sinteză', description: 'Indicatori, evoluție și obiective de urmărit.' },
  { key: 'specialized', label: 'Responsabilități', description: 'Trezorerie și activitate parlamentară.' },
  { key: 'people', label: 'Oameni', description: 'De la primul contact la calitatea de membru.' },
  { key: 'operations', label: 'Organizare', description: 'Structuri teritoriale și activități în teren.' },
  { key: 'editorial', label: 'Conținut', description: 'Știri și materiale publicate pe site.' },
  { key: 'governance', label: 'Guvernanță', description: 'Proceduri statutare, congrese și sesizări.' },
  { key: 'insights', label: 'Audiență', description: 'Vizite publice înregistrate cu acord.' },
] as const

export const adminNavigation = [
  { key: 'treasury', group: 'specialized', path: 'treasury', label: 'Trezorerie', description: 'Încasări, cheltuieli, documente justificative și confirmări auditate.', capability: 'finance.read', tasks: 'Ciorne care așteaptă verificarea și confirmarea operațiunii.' },
  { key: 'parliamentary', group: 'specialized', path: 'parliamentary', label: 'Grup parlamentar', description: 'Inițiative, responsabili, etape și termene de urmărit.', capability: 'parliamentary.read', tasks: 'Inițiative deschise fără responsabil sau cu termen depășit.' },
  { key: 'dashboard', group: 'overview', path: 'dashboard', label: 'Tablou de comandă', description: 'Indicatori, intervenții și ținte operaționale.', capability: 'executive.read', tasks: null },
  { key: 'volunteers', group: 'people', path: 'volunteers', label: 'CRM voluntari', description: 'Înscrieri, contactare și urmărirea voluntarilor.', capability: 'recruitment.read', tasks: 'Dosare noi sau cu revenire / memento depășit, fără dosarele active.' },
  { key: 'members', group: 'people', path: 'members', label: 'Membri', description: 'Cereri de aderare, validări și evidența membrilor.', capability: 'membership.read', tasks: 'Cereri de aderare în așteptarea validării.' },
  { key: 'organizations', group: 'operations', path: 'organizations', label: 'Organizații', description: 'Filiale, teritorii, mandate și obiective.', capability: 'organization.read', tasks: 'Obiective nefinalizate cu termen depășit sau marcate în risc.' },
  { key: 'mobilization', group: 'operations', path: 'mobilization', label: 'Mobilizare', description: 'Evenimente, campanii, participanți și rapoarte.', capability: 'mobilization.read', tasks: 'Participanți în așteptare, rapoarte de verificat sau sarcini cu termen depășit, la acțiuni deschise.' },
  { key: 'communications', group: 'operations', path: 'communications', label: 'Comunicare', description: 'Comunicări autorizate și verificarea destinatarilor eligibili.', capability: 'communication.preview', tasks: null },
  { key: 'news', group: 'editorial', path: 'news', label: 'Știri', description: 'Redactează și publică știri cu surse și etichete.', capability: 'content.write', tasks: null },
  { key: 'congresses', group: 'governance', path: 'congresses', label: 'Congres', description: 'Calendar, delegați, cvorum și validare.', capability: 'congress.read', tasks: 'Congrese în pregătire, deschise sau închise care așteaptă validarea.' },
  { key: 'arbitration', group: 'governance', path: 'arbitration', label: 'Arbitraj', description: 'Sesizări confidențiale și termene de răspuns.', capability: 'arbitration.read', tasks: 'Dosare depuse, în procedură sau contestate, fără o soluție finală.' },
  { key: 'privacyRequests', group: 'governance', path: 'privacy-requests', label: 'Solicitări GDPR', description: 'Identitate, termene, decizii și exporturi pentru drepturile persoanelor.', capability: 'privacy.requests', tasks: null },
  { key: 'siteVisits', group: 'insights', path: 'site-visits', label: 'Vizite site', description: 'IP, pagini publice și înscrieri după acordul pentru statistici.', capability: 'site.visits.read', tasks: null },
] as const

export type AdminAccess = {
  demoDataEnabled?: boolean
  role: string
  profile?: string | null
  profileLabel?: string
  capabilities: string[]
  scope: { national: boolean; label: string; organizationIds: string[] }
}
export type AdminTasks = { generatedAt: string; counts: Partial<Record<(typeof adminNavigation)[number]['key'], number>>; total: number }

export function formatTaskCount(count: number) {
  return count === 1 ? '1 sarcină restantă' : `${count} sarcini restante`
}

export type DocumentItem = {
  slug: string
  menuLabel: string
  pageTitle: string
  description: string
  officialUrl?: string
  assetPath: string
}

export const documents: DocumentItem[] = [
  {
    slug: 'statut',
    menuLabel: 'Statut',
    pageTitle: 'Statut PCS',
    description: 'Extras pentru consultare. Referințele de înregistrare și data adoptării necesită confirmare documentară.',
    assetPath: '/documents/Statut_PCS_v7.html',
  },
  {
    slug: 'program-politic',
    menuLabel: 'Program politic',
    pageTitle: 'Program Politic PCS',
    description: 'Ediție pentru consultare. Obiectivele și termenele descriu propuneri de politică publică.',
    assetPath: '/documents/Program_Politic_PCS_PRO.html',
  },
  {
    slug: 'legea-14',
    officialUrl: 'https://legislatie.just.ro/Public/DetaliiDocument/168687',
    menuLabel: 'Legea 14',
    pageTitle: 'Legea nr. 14/2003 privind partidele politice',
    description: 'Arhivă adnotată. Pentru forma aplicabilă, deschide Portalul Legislativ.',
    assetPath: '/documents/Legea_14_2003_partide_politice.html',
  },
  {
    slug: 'legea-334',
    officialUrl: 'https://legislatie.just.ro/Public/DetaliiDocument/237775',
    menuLabel: 'Legea 334',
    pageTitle: 'Legea nr. 334/2006 privind finanțarea partidelor politice',
    description: 'Copie de arhivă. Verifică forma aplicabilă pe Portalul Legislativ.',
    assetPath: '/documents/Legea_334_2006_finantarea_partidelor.html',
  },
  {
    slug: 'regulament-gdpr',
    menuLabel: 'Regulament GDPR',
    pageTitle: 'Regulament GDPR',
    description: 'Versiune pentru consultare. Data și numărul deciziei de aprobare nu sunt confirmate în copia disponibilă.',
    assetPath: '/documents/Regulament_GDPR.html',
  },
]

export const documentBySlug = Object.fromEntries(documents.map((document) => [document.slug, document])) as Record<
  string,
  DocumentItem
>

// Metadate SEO per pagina publica, injectate in index.html la servirea SPA-ului.
// Crawlerele (Google, Facebook, WhatsApp) citesc HTML-ul initial, deci titlul,
// descrierea si etichetele Open Graph trebuie sa existe inainte de rularea JS.

export const siteName = "PCS — Partidul Conservator al Seniorilor";
const defaultDescription =
  "Site-ul oficial PCS: program politic, poziții publice, organizații, contact și aderare.";
const shareImagePath = "/og-pcs.png";

export type SeoPage = {
  title: string;
  description: string;
  /** Paginile private (cont, administrare) nu se indexeaza. */
  noindex?: boolean;
  /** Apare in sitemap.xml. */
  inSitemap?: boolean;
};

const documentPages: Record<string, SeoPage> = {
  statut: {
    title: "Statutul PCS",
    description: "Extras din statutul PCS pentru consultare, cu note despre organizare și procedura de aderare.",
  },
  "program-politic": {
    title: "Programul politic PCS 2026–2034",
    description: "Programul politic PCS: șapte obiective măsurabile pentru seniori și raportare publică la fiecare șase luni.",
  },
  "legea-14": {
    title: "Legea nr. 14/2003 privind partidele politice",
    description: "Arhivă adnotată și acces la textul Legii partidelor politice pe Portalul Legislativ.",
  },
  "legea-334": {
    title: "Legea nr. 334/2006 privind finanțarea partidelor politice",
    description: "Arhivă și acces la sursa oficială privind finanțarea partidelor și a campaniilor electorale.",
  },
  "regulament-gdpr": {
    title: "Regulament GDPR PCS",
    description: "Regulamentul intern PCS privind protecția datelor cu caracter personal.",
  },
};

const staticPages: Record<string, SeoPage> = {
  "/": {
    title: siteName,
    description:
      "PCS apără pensia demnă, sănătatea accesibilă și dreptul seniorilor de a decide. Citește programul 2026–2034 și aderă la PCS.",
    inSitemap: true,
  },
  "/manifest": {
    title: "Manifestul PCS",
    description: "Manifestul Partidului Conservator al Seniorilor: demnitate pentru seniori, răspundere pentru România.",
    inSitemap: true,
  },
  "/blog": {
    title: "Blog",
    description: "Articole și comentarii publicate de utilizatorii aplicației PCS.",
    inSitemap: true,
  },
  "/news": {
    title: "Știri și poziții PCS",
    description: "Pozițiile PCS, activitatea organizațiilor teritoriale, comunicate oficiale și informații din presă.",
    inSitemap: true,
  },
  "/contact": {
    title: "Contact PCS",
    description: "Contact prin e-mail, audiențe, conducere, sediul central și organizațiile teritoriale PCS.",
    inSitemap: true,
  },
  "/aderare": {
    title: "Aderare la PCS",
    description: "Consultă statutul și completează cererea de aderare la Partidul Conservator al Seniorilor.",
    inSitemap: true,
  },
  "/mobilizare": {
    title: "Implică-te în PCS",
    description: "Participă la evenimente, campanii, petiții și consultări PCS din județul tău.",
    inSitemap: true,
  },
  "/initiative/voluntariat": {
    title: "Voluntariat PCS",
    description: "Preia o sarcină de voluntariat sau participă la o acțiune PCS din județul tău.",
    inSitemap: true,
  },
  "/initiative/transparenta": {
    title: "Transparență și responsabilitate — PCS",
    description: "Regulile după care funcționează PCS: documente publice, finanțare și protecția datelor.",
    inSitemap: true,
  },
  "/initiative/stiri-si-comunicare": {
    title: "Știri și comunicare — PCS",
    description: "Cum comunică PCS: informații verificate, surse indicate și teme de interes pentru seniori.",
    inSitemap: true,
  },
  "/auth/signin": { title: "Autentificare", description: defaultDescription, noindex: true },
  "/auth/password-reset": { title: "Resetare parolă", description: defaultDescription, noindex: true },
  "/auth/password-reset/complete": { title: "Alege o parolă nouă", description: defaultDescription, noindex: true },
  "/auth/policy": { title: "Politica de autentificare", description: defaultDescription, noindex: true },
  "/auth/activate": { title: "Activare cont", description: defaultDescription, noindex: true },
  "/auth/direct": { title: "Autentificare", description: defaultDescription, noindex: true },
  "/profil": { title: "Profilul meu", description: defaultDescription, noindex: true },
};

export type ResolvedSeoPage = SeoPage & { status: 200 | 404; canonicalPath: string };

function normalizePath(requestPath: string): string {
  const withoutQuery = requestPath.split(/[?#]/, 1)[0] ?? "/";
  const trimmed = withoutQuery.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

/** Rezolva metadatele pentru o ruta SPA; rutele necunoscute primesc status 404. */
export function resolveSeoPage(requestPath: string): ResolvedSeoPage {
  const pathname = normalizePath(requestPath);

  const staticPage = staticPages[pathname];
  if (staticPage) {
    return { ...staticPage, status: 200, canonicalPath: pathname };
  }

  const documentMatch = /^\/documente\/([^/]+)$/.exec(pathname);
  if (documentMatch) {
    const documentPage = documentPages[documentMatch[1] ?? ""];
    if (documentPage) {
      return { ...documentPage, inSitemap: true, status: 200, canonicalPath: pathname };
    }
  }

  if (/^\/blog\/[1-9]\d{0,18}$/.test(pathname)) {
    return {
      title: "Articol de blog",
      description: "Articol și discuții din comunitatea PCS.",
      status: 200,
      canonicalPath: pathname,
    };
  }

  if (/^\/news\/[^/]+$/.test(pathname)) {
    return {
      title: "Știre PCS",
      description: "Material publicat în centrul editorial PCS.",
      status: 200,
      canonicalPath: pathname,
    };
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return { title: "Administrare", description: defaultDescription, noindex: true, status: 200, canonicalPath: pathname };
  }

  return {
    title: "Pagina nu există",
    description: defaultDescription,
    noindex: true,
    status: 404,
    canonicalPath: pathname,
  };
}

/** Titlurile pentru navigarea client-side; cheile sunt cai exacte. */
export function listSeoTitles(): Record<string, string> {
  const titles: Record<string, string> = {};
  for (const [pagePath, page] of Object.entries(staticPages)) {
    titles[pagePath] = formatDocumentTitle(page.title);
  }
  for (const [slug, page] of Object.entries(documentPages)) {
    titles[`/documente/${slug}`] = formatDocumentTitle(page.title);
  }
  return titles;
}

export function listSitemapPaths(): string[] {
  return [
    ...Object.entries(staticPages)
      .filter(([, page]) => page.inSitemap)
      .map(([pagePath]) => pagePath),
    ...Object.keys(documentPages).map((slug) => `/documente/${slug}`),
  ];
}

export function formatDocumentTitle(title: string): string {
  return title === siteName ? siteName : `${title} | PCS`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

/** Inlocuieste <title> si descrierea si adauga etichetele canonical / Open Graph / Twitter. */
export function renderSeoIndexHtml(template: string, page: ResolvedSeoPage, baseUrl: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  const title = escapeHtml(formatDocumentTitle(page.title));
  const description = escapeHtml(page.description);
  const url = escapeHtml(`${origin}${page.canonicalPath === "/" ? "/" : page.canonicalPath}`);
  const image = escapeHtml(`${origin}${shareImagePath}`);

  const tags = [
    page.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    '<meta property="og:locale" content="ro_RO" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<script type="application/json" id="pcs-seo-titles">${JSON.stringify(listSeoTitles()).replace(/</g, "\\u003c")}</script>`,
  ].join("\n    ");

  return template
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${title}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="description" content="${description}" />`
    )
    .replace(/<\/head>/i, () => `    ${tags}\n  </head>`);
}

export function renderSitemapXml(baseUrl: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  const urls = listSitemapPaths()
    .map((pagePath) => `  <url><loc>${escapeHtml(`${origin}${pagePath}`)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobotsTxt(baseUrl: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /profil",
    "Disallow: /auth/",
    "Disallow: /api/",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

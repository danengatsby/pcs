import { SaxesParser } from "saxes";
import { withTransaction } from "./db.js";
import { appLogger } from "./logger.js";
import { recordNewsAutoImport } from "./metrics.js";
import { withOutboxDistributedLock } from "./outboxDistributedLock.js";

const POLL_INTERVAL_MS = 30 * 60 * 1000;
const MAX_FEED_BYTES = 1_000_000;
const MAX_ITEMS_PER_FEED = 20;
const MAX_ITEM_AGE_MS = 14 * 24 * 60 * 60 * 1000;

const REFRESH_INTERVAL_MS = 60_000;
const digiHosts = new Set(["digi24.ro", "www.digi24.ro"]);
const FEEDS = [
  { source: "cnpp", name: "CNPP", url: "https://www.cnpp.ro/feed/", hosts: new Set(["cnpp.ro", "www.cnpp.ro"]) },
  { source: "digi24", name: "Digi24", url: "https://www.digi24.ro/rss/stiri/actualitate/social", hosts: digiHosts },
  { source: "digi24-politica", name: "Digi24", url: "https://www.digi24.ro/rss/stiri/actualitate/politica", hosts: digiHosts },
  { source: "digi24-economie", name: "Digi24", url: "https://www.digi24.ro/rss/stiri/economie", hosts: digiHosts },
  { source: "radioiasi", name: "Radio Iași", url: "https://www.radioiasi.ro/feed/", hosts: new Set(["radioiasi.ro", "www.radioiasi.ro"]) },
] as const;

type FeedItem = { title: string; link: string; description: string; pubDate: string; guid: string };

function parseFeed(xml: string): FeedItem[] {
  const parser = new SaxesParser({ xmlns: false });
  const stack: string[] = [];
  const items: FeedItem[] = [];
  let isRss = false;
  let current: FeedItem | null = null;
  parser.on("opentag", (node) => {
    const name = node.name.toLowerCase();
    if (!stack.length && name === "rss") {isRss = true;}
    stack.push(name);
    if (name === "item") {current = { title: "", link: "", description: "", pubDate: "", guid: "" };}
  });
  const collect = (value: string): void => {
    if (!current) {return;}
    const field = stack.at(-1);
    if (field === "title" || field === "link" || field === "description" || field === "pubdate" || field === "guid") {
      const property = field === "pubdate" ? "pubDate" : field;
      current[property] += value;
    }
  };
  parser.on("text", collect);
  parser.on("cdata", collect);
  parser.on("closetag", () => {
    const name = stack.pop();
    if (name === "item" && current) {
      items.push(current);
      current = null;
    }
  });
  parser.write(xml).close();
  if (!isRss) {throw new Error("Expected an RSS document");}
  return items;
}

function cleanText(value: string): string {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function excerpt(value: string, limit: number): string {
  const clean = cleanText(value);
  if (clean.length <= limit) {return clean;}
  const prefix = clean.slice(0, limit - 1);
  const end = prefix.lastIndexOf(". ");
  if (end > limit / 2) {return prefix.slice(0, end + 1);}
  const space = prefix.lastIndexOf(" ");
  return (space > 0 ? prefix.slice(0, space) : prefix).trimEnd() + "…";
}

function canonicalSourceUrl(raw: string, hosts: ReadonlySet<string>): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || !hosts.has(url.hostname.toLowerCase()) || url.username || url.password || url.port) {return null;}
    url.search = "";
    url.hash = "";
    return url.href.length <= 1000 && url.pathname !== "/" ? url.href : null;
  } catch {
    return null;
  }
}

function isPensionRelated(title: string, description: string): boolean {
  const text = `${title} ${description}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // Family-law maintenance payments are unrelated to retirement or senior policy.
  if (/\bpensi(?:e|a|i|ile|ilor)\s+(?:alimentara|de intretinere)\b/.test(text)) {
    return false;
  }
  return /\b(pensionar\w*|pensionat\w*|pensi(?:e|a|ei|ile|i|ilor)|cnpp|casa nationala de pensii|varstnic\w*)\b/.test(text);
}

async function fetchFeed(url: string, hosts: ReadonlySet<string>): Promise<string> {
  const signal = AbortSignal.timeout(10_000);
  let feedUrl = url;
  let response: Response;
  for (let redirects = 0; ; redirects += 1) {
    response = await fetch(feedUrl, { signal, redirect: "manual", headers: { accept: "application/rss+xml, application/xml, text/xml;q=0.9" } });
    if (![301, 302, 303, 307, 308].includes(response.status)) {break;}
    await response.body?.cancel();
    if (redirects >= 3) {throw new Error("Feed redirected too many times");}
    const location = response.headers.get("location");
    if (!location) {throw new Error("Feed redirect omitted its destination");}
    const target = new URL(location, feedUrl);
    if (target.protocol !== "https:" || !hosts.has(target.hostname.toLowerCase()) || target.username || target.password || target.port) {
      throw new Error("Feed redirected outside its HTTPS allowlist");
    }
    feedUrl = target.toString();
  }
  if (!response.ok) {throw new Error(`Feed returned HTTP ${response.status}`);}
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_FEED_BYTES) {throw new Error("Feed exceeds the allowed size");}
  if (!response.body) {throw new Error("Feed has no content");}
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let xml = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {return xml + decoder.decode();}
    bytes += value.byteLength;
    if (bytes > MAX_FEED_BYTES) {
      await reader.cancel();
      throw new Error("Feed exceeds the allowed size");
    }
    xml += decoder.decode(value, { stream: true });
  }
}

async function importFeed(feed: (typeof FEEDS)[number]): Promise<number> {
  const xml = await fetchFeed(feed.url, feed.hosts);
  const now = Date.now();
  const seenTitles = new Set<string>();
  const entries = parseFeed(xml)
    .map((item) => ({
      title: excerpt(item.title, 180),
      summary: excerpt(item.description, 320),
      link: canonicalSourceUrl(item.link || item.guid, feed.hosts),
      publishedAt: new Date(item.pubDate),
    }))
    .filter((item) => item.title && item.link && Number.isFinite(item.publishedAt.getTime()))
    .filter((item) => now - item.publishedAt.getTime() <= MAX_ITEM_AGE_MS && item.publishedAt.getTime() <= now)
    .filter((item) => isPensionRelated(item.title, item.summary))
    .filter((item) => {
      const normalizedTitle = item.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seenTitles.has(normalizedTitle)) {
        return false;
      }
      seenTitles.add(normalizedTitle);
      return true;
    })
    .slice(0, MAX_ITEMS_PER_FEED)
    // Keep insertion order consistent when feeds share several articles.
    .sort((a, b) => (a.link ?? "").localeCompare(b.link ?? ""));

  if (!entries.length) {return 0;}
  return withTransaction(async client => {
    let imported = 0;
    for (const item of entries) {
      const summary = item.summary || "Detalii despre pensii și pensionari în materialul original.";
      const result = await client.query(
        `INSERT INTO news (
           title, summary, category, content, source_name, source_url, status,
           is_demo, tags, published_at
         ) SELECT $1, $2, 'Pensii', $3, $4, $5, 'draft', FALSE, $6::jsonb, $7
         WHERE NOT EXISTS (SELECT 1 FROM news WHERE source_url = $5::varchar)
         ON CONFLICT (source_url) WHERE source_url <> '' DO NOTHING`,
        [
          item.title,
          summary,
          `Material publicat de ${feed.name}. Pentru informații complete, consultă sursa originală.`,
          feed.name,
          item.link,
          JSON.stringify(["pensionari", "pensii", feed.source]),
          item.publishedAt,
        ]
      );
      imported += result.rowCount ?? 0;
    }
    return imported;
  });
}

let timer: ReturnType<typeof setInterval> | null = null;
type ImportResult = {
  checkedAt: string;
  imported: number;
  succeeded: number;
  failed: number;
};

let inFlight: Promise<ImportResult | null> | undefined;
let lastCheck: ImportResult | undefined;

async function importAllFeeds(): Promise<ImportResult | null> {
  return withOutboxDistributedLock("pcs:news:auto-import", async () => {
    const results = await Promise.all(FEEDS.map(async feed => {
      try {
        const imported = await importFeed(feed);
        recordNewsAutoImport({ source: feed.source, result: "success", imported });
        appLogger.info({ source: feed.source, imported }, "Automatic pension news import completed");
        return imported;
      } catch (error) {
        recordNewsAutoImport({ source: feed.source, result: "failure", imported: 0 });
        appLogger.error({ err: error, source: feed.source }, "Automatic pension news import failed");
        return null;
      }
    }));
    const counts = results.filter((n): n is number => n !== null);
    return {
      checkedAt: new Date().toISOString(),
      imported: counts.reduce((total, n) => total + n, 0),
      succeeded: counts.length,
      failed: results.length - counts.length,
    };
  });
}

// Share one fetch across visitors and the scheduled worker. The database lock
// also prevents simultaneous imports from different server processes.
export async function refreshNews() {
  if (lastCheck && Date.now() - Date.parse(lastCheck.checkedAt) < REFRESH_INTERVAL_MS) {
    return { ...lastCheck, cached: true };
  }
  inFlight ??= importAllFeeds().then(result => {
    if (result) {lastCheck = result;}
    return result;
  }).finally(() => { inFlight = undefined; });
  const result = await inFlight;
  return result ? { ...result, cached: false } : null;
}

async function runNewsAutoImport(): Promise<void> {
  try {
    await refreshNews();
  } catch (error) {
    appLogger.error({ err: error }, "Automatic pension news import lock failed");
  }
}

export function startNewsAutoImportWorker(): void {
  if (timer) {return;}
  void runNewsAutoImport();
  timer = setInterval(() => void runNewsAutoImport(), POLL_INTERVAL_MS);
  timer.unref?.();
  appLogger.info({ intervalMs: POLL_INTERVAL_MS, sources: FEEDS.map(({ source }) => source) }, "Automatic pension news import worker started");
}

export function stopNewsAutoImportWorker(): void {
  if (!timer) {return;}
  clearInterval(timer);
  timer = null;
}

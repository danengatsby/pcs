import { SaxesParser } from "saxes";
import { query } from "./db.js";
import { appLogger } from "./logger.js";
import { recordNewsAutoImport } from "./metrics.js";
import { withOutboxDistributedLock } from "./outboxDistributedLock.js";

const POLL_INTERVAL_MS = 30 * 60 * 1000;
const MAX_FEED_BYTES = 1_000_000;
const MAX_ITEMS_PER_FEED = 20;
const MAX_ITEM_AGE_MS = 14 * 24 * 60 * 60 * 1000;

const FEEDS = [
  { source: "cnpp", name: "CNPP", url: "https://www.cnpp.ro/rss", hosts: new Set(["cnpp.ro", "www.cnpp.ro"]) },
  { source: "digi24", name: "Digi24", url: "https://www.digi24.ro/rss/stiri/actualitate/social", hosts: new Set(["digi24.ro", "www.digi24.ro"]) },
] as const;

type FeedItem = { title: string; link: string; description: string; pubDate: string; guid: string };
type MutableFeedItem = { title: string; link: string; description: string; pubDate: string; guid: string };

function parseFeed(xml: string): FeedItem[] {
  const parser = new SaxesParser({ xmlns: false });
  const stack: string[] = [];
  const items: MutableFeedItem[] = [];
  let current: MutableFeedItem | null = null;
  parser.on("opentag", (node) => {
    const name = node.name.toLowerCase();
    stack.push(name);
    if (name === "item") current = { title: "", link: "", description: "", pubDate: "", guid: "" };
  });
  const collect = (value: string): void => {
    if (!current) return;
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

function canonicalSourceUrl(raw: string, hosts: ReadonlySet<string>): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || !hosts.has(url.hostname.toLowerCase()) || url.username || url.password) return null;
    url.search = "";
    url.hash = "";
    return url.toString().slice(0, 1000);
  } catch {
    return null;
  }
}

function isPensionRelated(title: string, description: string): boolean {
  const text = `${title} ${description}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\b(pensionar\w*|pensi\w*|pensionare|cnpp|casa nationala de pensii|varstnic\w*)\b/.test(text);
}

async function fetchFeed(url: string, hosts: ReadonlySet<string>): Promise<string> {
  let feedUrl = url;
  let response: Response;
  for (let redirects = 0; ; redirects += 1) {
    response = await fetch(feedUrl, { signal: AbortSignal.timeout(12_000), redirect: "manual", headers: { accept: "application/rss+xml, application/xml, text/xml;q=0.9" } });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    if (redirects >= 3) throw new Error("Feed redirected too many times");
    const location = response.headers.get("location");
    if (!location) throw new Error("Feed redirect omitted its destination");
    const target = new URL(location, feedUrl);
    if (target.protocol !== "https:" || !hosts.has(target.hostname.toLowerCase()) || target.username || target.password) {
      throw new Error("Feed redirected outside its HTTPS allowlist");
    }
    feedUrl = target.toString();
  }
  if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_FEED_BYTES) throw new Error("Feed exceeds the allowed size");
  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_FEED_BYTES) throw new Error("Feed exceeds the allowed size");
  return new TextDecoder("utf-8").decode(body);
}

async function importFeed(feed: (typeof FEEDS)[number]): Promise<number> {
  const xml = await fetchFeed(feed.url, feed.hosts);
  const now = Date.now();
  const entries = parseFeed(xml)
    .map((item) => ({
      title: cleanText(item.title).slice(0, 180),
      summary: cleanText(item.description).slice(0, 320),
      link: canonicalSourceUrl(item.link || item.guid, feed.hosts),
      publishedAt: new Date(item.pubDate),
    }))
    .filter((item) => item.title && item.link && Number.isFinite(item.publishedAt.getTime()))
    .filter((item) => now - item.publishedAt.getTime() <= MAX_ITEM_AGE_MS && item.publishedAt.getTime() <= now + 12 * 60 * 60 * 1000)
    .filter((item) => isPensionRelated(item.title, item.summary))
    .slice(0, MAX_ITEMS_PER_FEED);

  let published = 0;
  for (const item of entries) {
    const summary = (item.summary || "Detalii despre pensii și pensionari în materialul original.").slice(0, 320);
    const result = await query<{ id: number }>(
      `INSERT INTO news (
         title, summary, category, content, source_name, source_url, status,
         is_demo, tags, published_at, auto_published_at
       ) VALUES ($1, $2, 'Pensii', $3, $4, $5, 'published', FALSE, $6::jsonb, $7, NOW())
       ON CONFLICT (source_url) WHERE source_url <> '' DO NOTHING
       RETURNING id`,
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
    published += result.rowCount ?? 0;
  }
  return published;
}

let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;

async function runNewsAutoImport(): Promise<void> {
  if (inFlight) return;
  inFlight = true;
  try {
    await withOutboxDistributedLock("pcs:news:auto-import", async () => {
      for (const feed of FEEDS) {
        try {
          const published = await importFeed(feed);
          recordNewsAutoImport({ source: feed.source, result: "success", published });
          appLogger.info({ source: feed.source, published }, "Automatic pension news import completed");
        } catch (error) {
          recordNewsAutoImport({ source: feed.source, result: "failure", published: 0 });
          appLogger.error({ err: error, source: feed.source }, "Automatic pension news import failed");
        }
      }
    });
  } catch (error) {
    appLogger.error({ err: error }, "Automatic pension news import lock failed");
  } finally {
    inFlight = false;
  }
}

export function startNewsAutoImportWorker(): void {
  if (timer) return;
  void runNewsAutoImport();
  timer = setInterval(() => void runNewsAutoImport(), POLL_INTERVAL_MS);
  timer.unref?.();
  appLogger.info({ intervalMs: POLL_INTERVAL_MS, sources: FEEDS.map(({ source }) => source) }, "Automatic pension news import worker started");
}

export function stopNewsAutoImportWorker(): void {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

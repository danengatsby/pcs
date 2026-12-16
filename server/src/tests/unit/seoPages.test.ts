import assert from "node:assert/strict";
import { test } from "node:test";
import {
  renderRobotsTxt,
  renderSeoIndexHtml,
  renderSitemapXml,
  resolveSeoPage,
} from "../../lib/seoPages.js";

const template =
  '<!doctype html><html><head><meta name="description" content="vechi" /><title>Vechi</title></head><body></body></html>';
const origin = "https://pcsen.online/";

test("public pages resolve with status 200 and their own title", () => {
  assert.equal(resolveSeoPage("/contact").status, 200);
  assert.equal(resolveSeoPage("/contact/").title, "Contact PCS");
  assert.equal(resolveSeoPage("/aderare").status, 200);
  assert.equal(resolveSeoPage("/aderare").title, "Aderare la PCS");
  assert.equal(resolveSeoPage("/documente/statut").title, "Statutul PCS");
  assert.equal(resolveSeoPage("/news/123").status, 200);
  assert.equal(resolveSeoPage("/blog").title, "Blog");
  assert.equal(resolveSeoPage("/blog/123").status, 200);
  assert.equal(resolveSeoPage("/blog/abc").status, 404);
});

test("unknown routes and unknown documents resolve as 404 noindex", () => {
  for (const unknown of ["/pagina-inexistenta", "/documente/nu-exista", "/contact/extra"]) {
    const page = resolveSeoPage(unknown);
    assert.equal(page.status, 404, unknown);
    assert.equal(page.noindex, true, unknown);
  }
});

test("private routes are noindex", () => {
  assert.equal(resolveSeoPage("/admin/members").noindex, true);
  assert.equal(resolveSeoPage("/profil").noindex, true);
});

test("index.html gets per-page title, description, canonical and Open Graph tags", () => {
  const html = renderSeoIndexHtml(template, resolveSeoPage("/manifest"), origin);
  assert.match(html, /<title>Manifestul PCS \| PCS<\/title>/);
  assert.doesNotMatch(html, /content="vechi"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/pcsen.online\/manifest" \/>/);
  assert.match(html, /<meta property="og:image" content="https:\/\/pcsen.online\/og-pcs.png" \/>/);
  assert.match(html, /id="pcs-seo-titles">\{.*"\/contact":/);
});

test("noindex pages get robots meta instead of canonical", () => {
  const html = renderSeoIndexHtml(template, resolveSeoPage("/nu-exista"), origin);
  assert.match(html, /<meta name="robots" content="noindex" \/>/);
  assert.doesNotMatch(html, /rel="canonical"/);
});

test("sitemap and robots point at the public origin", () => {
  const sitemap = renderSitemapXml(origin);
  assert.match(sitemap, /<loc>https:\/\/pcsen.online\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/pcsen.online\/documente\/program-politic<\/loc>/);
  assert.doesNotMatch(sitemap, /admin|profil|auth/);
  assert.match(renderRobotsTxt(origin), /Sitemap: https:\/\/pcsen.online\/sitemap.xml/);
});

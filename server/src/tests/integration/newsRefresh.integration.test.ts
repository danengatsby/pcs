import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import request from "supertest";
import { createApp } from "../../app.js";
import { query } from "../../lib/db.js";

test("public refresh checks only configured feeds, coalesces requests and imports recent pension items once", async t => {
  const app = createApp();
  const url = "https://www.digi24.ro/stiri/" + randomUUID();
  const now = Date.now();
  const item = (title: string, link: string, age: number) =>
    `<item><title>${title}</title><link>${link}</link><pubDate>${new Date(now - age).toUTCString()}</pubDate></item>`;
  const feed = `<rss><channel>
    ${item("Informații pentru pensionari", url + "?utm_source=test", 1000)}
    ${item("Informații pentru pensionari", url + "#link", 1000)}
    ${item("Pensiune la munte", url + "-tourism", 1000)}
    ${item("Pensiile de anul trecut", url + "-old", 20 * 86400000)}
    ${item("Pensii", url + "-future", -3600000)}
    ${item("Pensii", "https://example.invalid/story", 1000)}
  </channel></rss>`;
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    calls.push(input);
    if (new URL(input).hostname === "www.cnpp.ro") {
      return new Response("", { status: 503 });
    }
    return new Response(feed);
  });
  const refresh = () => request(app).post("/api/news/refresh").send({ url: "https://example.invalid/feed" });
  try {
    const [first, second] = await Promise.all([refresh().expect(200), refresh().expect(200)]);
    assert.equal(first.body.data.imported, 1);
    assert.equal(first.body.data.failed, 1);
    assert.equal(first.body.data.checkedAt, second.body.data.checkedAt);
    assert.equal((await refresh().expect(200)).body.data.cached, true);
    assert.equal(calls.length, new Set(calls).size);
    assert.ok(calls.every(link => ["www.cnpp.ro", "www.digi24.ro", "www.radioiasi.ro"].includes(new URL(link).hostname)));
    const stored = await query("SELECT source_url, status FROM news WHERE source_url LIKE $1", [url + "%"]);
    assert.deepEqual(stored.rows, [{ source_url: url, status: "draft" }]);
  } finally {
    await query("DELETE FROM news WHERE source_url LIKE $1", [url + "%"]);
  }
});

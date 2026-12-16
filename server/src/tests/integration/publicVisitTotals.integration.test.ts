import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import express from "express";
import request from "supertest";
import { registerClientSpaFallback } from "../../appCore/routes.js";
import { createFastifyServer } from "../../fastifyServer.js";
import { query } from "../../lib/db.js";
import { readPublicVisitTotals } from "../../modules/siteVisits/publicVisitTotals.js";
import { createTestAuthToken } from "../helpers/adminAuth.js";
import { buildTestEmail, deleteUserByEmail } from "../helpers/dbTestUtils.js";

test("public document loads count once independently of consent and the admin session list", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "pcs-counter-"));
  await writeFile(path.join(dist, "index.html"), "<html><head></head><body>PCS</body></html>");
  const fastify = await createFastifyServer({ clientDistPath: dist });
  const app = express();
  registerClientSpaFallback(app, dist);
  const email = buildTestEmail("counter");
  try {
    await fastify.ready();
    const before = await readPublicVisitTotals();
    const sessions = async () => (await query("SELECT COUNT(*) AS n FROM website_visit_sessions")).rows[0].n;
    const initialSessions = await sessions();
    for (const server of [app, fastify.server]) {
      const first = await request(server).get("/?source=test").expect(200);
      assert.equal(first.headers["set-cookie"], undefined);
      await request(server).get("/news").set("Sec-Fetch-Dest", "document").expect(200);
      await request(server).head("/").expect(200);
      await request(server).get("/contact").set("Sec-Purpose", "prefetch").expect(200);
      await request(server).get("/manifest").set("Sec-Fetch-Dest", "iframe").expect(200);
      for (const url of ["/admin/site-visits", "/profil", "/auth/signin"]) {
        await request(server).get(url).expect(200);
      }
    }
    const api = request(fastify.server);
    await api.get("/missing").expect(404);
    await api.get("/api/admin/site-visits").expect(401);
    await api.get("/api/health/live").expect(200);
    await Promise.all(Array.from({ length: 6 }, () => api.get("/blog").expect(200)));
    assert.equal(await sessions(), initialSessions);

    const visit = await api.post("/api/site-visits").set("X-PCS-Analytics-Consent", "accepted")
      .send({ pagePath: "/blog", consentVersion: 1 }).expect(200);
    assert.equal(Number(await sessions()), Number(initialSessions) + 1);
    await api.post("/api/site-visits/revoke").set("Cookie", visit.headers["set-cookie"]).send({}).expect(200);
    assert.equal(await sessions(), initialSessions);

    const expected = { today: before.today + 10, last15Days: before.last15Days + 10, total: before.total + 10 };
    for (let i = 0; i < 50 && (await readPublicVisitTotals()).total < expected.total; i++) {
      await delay(20);
    }
    assert.deepEqual(await readPublicVisitTotals(), expected);
    const user = await query("INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test Contor', $1, 'unused', 'PRESEDINTE') RETURNING id", [email]);
    const token = await createTestAuthToken({ id: String(user.rows[0].id), email, fullName: "Test Contor", role: "PRESEDINTE" });
    const admin = await api.get("/api/admin/site-visits").set("Authorization", `Bearer ${token}`).expect(200);
    assert.deepEqual(admin.body.meta.publicVisits, expected);
    assert.equal(admin.body.meta.count, admin.body.data.length);
    assert.equal(admin.headers["cache-control"], "private, no-store");
  } finally {
    await fastify.close();
    await deleteUserByEmail(email);
    await rm(dist, { recursive: true, force: true });
  }
});

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { query } from "../../lib/db.js";
import { castVote } from "../../modules/congress/congress.repository.js";

test("a delegate casts one anonymous ballot per office, not one per congress", async () => {
  const suffix = randomUUID().slice(0, 8);
  const organizationId = `congress-${suffix}`;
  let congressId = "";
  const userIds: string[] = [];
  try {
    await query("INSERT INTO organizations (id, code, name, level, status) VALUES ($1, $1, $1, 'county', 'active')", [organizationId]);
    for (const name of ["Delegat", "Delegat vechi"]) {
      userIds.push((await query<{ id: string }>("INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, 'unused', 'MEMBRU') RETURNING id::text", [name, `${name.replace(" ", "-").toLowerCase()}-${suffix}@example.test`])).rows[0].id);
    }
    congressId = (await query<{ id: string }>(`INSERT INTO congresses (organization_id, title, purpose, status, starts_at, ends_at, quorum, created_by)
      VALUES ($1, 'Congres test', 'ordinary', 'open', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '1 hour', 1, $2) RETURNING id::text`, [organizationId, userIds[0]])).rows[0].id;
    for (const [index, userId] of userIds.entries()) {
      await query(`INSERT INTO congress_delegates (congress_id, user_id, full_name, organization_id, checked_in_at, voted_at)
        VALUES ($1, $2, $3, $4, NOW(), $5)`, [congressId, userId, `Delegat ${index}`, organizationId, index === 1 ? new Date() : null]);
    }
    const candidacy = async (name: string, office: string) => Number((await query<{ id: string }>(`INSERT INTO congress_candidacies (congress_id, candidate_name, office, status)
      VALUES ($1, $2, $3, 'validated') RETURNING id::text`, [congressId, name, office])).rows[0].id);
    const president = await candidacy("Candidat A", "Președinte");
    const presidentB = await candidacy("Candidat B", "Președinte");
    const secretary = await candidacy("Candidat C", "Secretar general");

    const first = await castVote(congressId, userIds[0], { candidacyId: president, choice: "yes" });
    assert.equal(first.ok, true);
    // A second office stays open after the first ballot (the old rule blocked it).
    const second = await castVote(congressId, userIds[0], { candidacyId: secretary, choice: "no" });
    assert.equal(second.ok, true);
    // The same office cannot be voted twice, even through another candidacy.
    assert.deepEqual(await castVote(congressId, userIds[0], { candidacyId: presidentB, choice: "yes" }), { ok: false, reason: "already_voted_office" });
    // A delegate who voted under the old congress-wide rule keeps that single vote.
    assert.deepEqual(await castVote(congressId, userIds[1], { candidacyId: secretary, choice: "yes" }), { ok: false, reason: "already_voted_office" });
    // A user who is not a delegate of this congress cannot vote.
    assert.deepEqual(await castVote(congressId, "999999999", { candidacyId: secretary, choice: "yes" }), { ok: false, reason: "not_delegate" });

    const votes = await query<{ office: string; total: number }>("SELECT office, COUNT(*)::int AS total FROM congress_votes WHERE congress_id = $1 GROUP BY office ORDER BY office", [congressId]);
    assert.deepEqual(votes.rows.map((row) => [row.office, row.total]), [["Președinte", 1], ["Secretar general", 1]]);
    // Ballots stay anonymous: congress_votes has no delegate or user reference.
    const columns = await query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_name = 'congress_votes'");
    assert.equal(columns.rows.some((row) => /delegate|user/.test(row.column_name)), false);
  } finally {
    if (congressId) {
      await query("DELETE FROM congress_votes WHERE congress_id = $1", [congressId]);
      await query("DELETE FROM congresses WHERE id = $1", [congressId]);
    }
    for (const userId of userIds) { await query("DELETE FROM users WHERE id = $1", [userId]); }
    await query("DELETE FROM organizations WHERE id = $1", [organizationId]);
  }
});

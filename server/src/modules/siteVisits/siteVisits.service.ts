import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import type { AuthenticatedUser } from "../../lib/authMiddleware.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { recordAdminAudit } from "../../lib/adminAudit.js";
import { env } from "../../lib/env.js";
import { prisma } from "../../lib/prisma.js";
import { readClientIp } from "../auth/requestContext.js";

export const siteVisitRetentionDays = 15;
const DAY_MS = 24 * 60 * 60 * 1000;
const visitorCookieName = "pcs_analytics_visit";
const retentionMs = siteVisitRetentionDays * DAY_MS;

function parseCookies(raw: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of (raw ?? "").split(";")) {
    const separator = pair.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    try {
      result[name] = decodeURIComponent(value);
    } catch {
      result[name] = value;
    }
  }
  return result;
}

export function readSiteVisitCookie(req: Request): string | null {
  const token = parseCookies(req.header("cookie"))[visitorCookieName];
  return token && /^[A-Za-z0-9_-]{40,60}$/.test(token) ? token : null;
}

export function setSiteVisitCookie(res: Response, token: string): void {
  res.cookie(visitorCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production" || env.forceHttpsUpgrade,
    path: "/api",
  });
}

export function clearSiteVisitCookie(res: Response): void {
  res.clearCookie(visitorCookieName, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production" || env.forceHttpsUpgrade,
    path: "/api",
  });
}

export function hashVisitorToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readApproximateCountry(req: Request): string | null {
  const remoteAddress = req.socket.remoteAddress;
  if (!env.trustProxy || !remoteAddress || req.ip === remoteAddress) {
    return null;
  }
  const value = (req.header("cf-ipcountry") ?? req.header("x-vercel-ip-country") ?? "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(value) && value !== "XX" && value !== "T1") {
    return value;
  }
  return null;
}

function retentionCutoff(now = new Date()): Date {
  return new Date(now.getTime() - retentionMs);
}

export async function collectSiteVisit(input: { token: string; pagePath: string; req: Request }): Promise<void> {
  const visitorTokenHash = hashVisitorToken(input.token);
  const ipAddress = readClientIp(input.req).slice(0, 120);
  const countryCode = readApproximateCountry(input.req);
  const now = new Date();
  const cutoff = retentionCutoff(now);

  await prisma.$transaction(async (tx) => {
    await tx.websiteVisitSession.deleteMany({ where: { firstVisitedAt: { lt: cutoff } } });
    await tx.$executeRaw`
      INSERT INTO website_visit_sessions (
        visitor_token_hash, ip_address, country_code, pages, consent_granted_at, consent_version,
        first_visited_at, last_visited_at
      ) VALUES (
        ${visitorTokenHash}, ${ipAddress}, ${countryCode}, ARRAY[${input.pagePath}]::text[], ${now}, 1, ${now}, ${now}
      )
      ON CONFLICT (visitor_token_hash) DO UPDATE SET
        ip_address = EXCLUDED.ip_address,
        country_code = COALESCE(EXCLUDED.country_code, website_visit_sessions.country_code),
        pages = CASE
          WHEN website_visit_sessions.pages @> ARRAY[${input.pagePath}]::text[] THEN website_visit_sessions.pages
          WHEN cardinality(website_visit_sessions.pages) < 100 THEN array_append(website_visit_sessions.pages, ${input.pagePath})
          ELSE website_visit_sessions.pages
        END,
        last_visited_at = EXCLUDED.last_visited_at
      WHERE website_visit_sessions.first_visited_at >= ${cutoff}
    `;
  });
}

export async function revokeSiteVisit(token: string): Promise<void> {
  await prisma.websiteVisitSession.deleteMany({ where: { visitorTokenHash: hashVisitorToken(token) } });
}

export async function markSiteVisitSignup(
  token: string | null,
  userId: string | number | bigint,
  tx: Prisma.TransactionClient
): Promise<void> {
  if (!token) {
    return;
  }
  await tx.websiteVisitSession.updateMany({
    where: {
      visitorTokenHash: hashVisitorToken(token),
      registeredAt: null,
      firstVisitedAt: { gte: retentionCutoff() },
    },
    data: { registeredUserId: BigInt(userId), registeredAt: new Date() },
  });
}

export async function purgeExpiredSiteVisits(now = new Date()): Promise<number> {
  const result = await prisma.websiteVisitSession.deleteMany({ where: { firstVisitedAt: { lt: retentionCutoff(now) } } });
  if (result.count > 0) {
    await recordAdminAudit({
      action: "site_visit.retention_purged",
      targetType: "website_visit_sessions",
      details: { deletedCount: result.count, retentionDays: siteVisitRetentionDays },
    });
  }
  return result.count;
}

export async function listAdminSiteVisits(actor: AuthenticatedUser) {
  await purgeExpiredSiteVisits();
  const rows = await prisma.websiteVisitSession.findMany({
    orderBy: [{ lastVisitedAt: "desc" }, { id: "desc" }],
    take: 250,
    select: {
      id: true, ipAddress: true, countryCode: true, pages: true, registeredAt: true,
      firstVisitedAt: true, lastVisitedAt: true,
    },
  });
  await recordAdminAudit({
    actor,
    action: "site_visit.admin_list_viewed",
    targetType: "website_visit_sessions",
    details: { count: rows.length, retentionDays: siteVisitRetentionDays },
  });
  return rows.map((row) => ({
    id: row.id.toString(),
    ipAddress: row.ipAddress,
    countryCode: row.countryCode?.trim() || null,
    pages: row.pages,
    registered: row.registeredAt !== null,
    registeredAt: row.registeredAt?.toISOString() ?? null,
    firstVisitedAt: row.firstVisitedAt.toISOString(),
    lastVisitedAt: row.lastVisitedAt.toISOString(),
  }));
}

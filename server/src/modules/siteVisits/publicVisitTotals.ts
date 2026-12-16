import type { IncomingHttpHeaders } from "node:http";
import { appLogger } from "../../lib/logger.js";
import { prisma } from "../../lib/prisma.js";
import type { ResolvedSeoPage } from "../../lib/seoPages.js";
import { isPublicTrackablePath } from "./siteVisits.schema.js";

export function isPublicDocumentLoad(method: string, page: ResolvedSeoPage, headers: IncomingHttpHeaders): boolean {
  if (method !== "GET" || page.status !== 200 || !isPublicTrackablePath(page.canonicalPath)) { return false; }
  const destination = headers["sec-fetch-dest"];
  if (destination && destination !== "document") { return false; }
  return !/prefetch|prerender/i.test(`${headers.purpose ?? ""} ${headers["sec-purpose"] ?? ""}`);
}

// Run only after the response has finished. No request data enters the counter.
export async function countPublicDocumentLoad(): Promise<void> {
  try {
    await prisma.$executeRaw`
      INSERT INTO public_visit_totals (visit_day, visits)
      VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Bucharest')::date, 1)
      ON CONFLICT (visit_day) DO UPDATE SET visits = public_visit_totals.visits + 1
    `;
  } catch (error) {
    appLogger.warn({ err: error }, "Contorul de accesări publice nu a putut fi actualizat.");
  }
}

export async function readPublicVisitTotals() {
  const [totals] = await prisma.$queryRaw<{ today: bigint; last15Days: bigint; total: bigint }[]>`
    WITH calendar AS (SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Bucharest')::date AS today)
    SELECT COALESCE(SUM(visits) FILTER (WHERE visit_day = today), 0)::bigint AS today,
           COALESCE(SUM(visits) FILTER (WHERE visit_day >= today - 14), 0)::bigint AS "last15Days",
           COALESCE(SUM(visits), 0)::bigint AS total
    FROM public_visit_totals CROSS JOIN calendar
    WHERE visit_day <= today
  `;
  return {
    today: Number(totals.today),
    last15Days: Number(totals.last15Days),
    total: Number(totals.total),
  };
}

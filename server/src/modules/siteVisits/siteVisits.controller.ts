import { randomBytes } from "node:crypto";
import type { RequestHandler } from "express";
import { requireAdminAccess } from "../../lib/adminAuthorization.js";
import { AppError } from "../../lib/errors.js";
import { sendSuccess } from "../../lib/http.js";
import { collectSiteVisitSchema, isPublicTrackablePath } from "./siteVisits.schema.js";
import { readPublicVisitTotals } from "./publicVisitTotals.js";
import {
  clearSiteVisitCookie,
  collectSiteVisit,
  listAdminSiteVisits,
  readSiteVisitCookie,
  revokeSiteVisit,
  setSiteVisitCookie,
} from "./siteVisits.service.js";

export const collectSiteVisitController: RequestHandler = async (req, res, next) => {
  const parsed = collectSiteVisitSchema.safeParse(req.body);
  if (!parsed.success || !isPublicTrackablePath(parsed.data?.pagePath ?? "")) {
    next(new AppError(400, "SITE_VISIT_INVALID", "Pagina vizitată este invalidă."));
    return;
  }
  if (req.header("x-pcs-analytics-consent") !== "accepted") {
    clearSiteVisitCookie(res);
    sendSuccess(res, { accepted: false });
    return;
  }
  try {
    const existing = readSiteVisitCookie(req);
    const token = existing ?? randomBytes(32).toString("base64url");
    await collectSiteVisit({ token, pagePath: parsed.data.pagePath, req });
    // Reissue on every accepted request to migrate legacy /api cookies to the
    // statistics-only path and clear the old cookie from the browser.
    setSiteVisitCookie(res, token);
    res.setHeader("Cache-Control", "private, no-store");
    sendSuccess(res, { accepted: true });
  } catch (error) { next(error); }
};

export const revokeSiteVisitController: RequestHandler = async (req, res, next) => {
  try {
    const token = readSiteVisitCookie(req);
    if (token) {
      await revokeSiteVisit(token);
    }
    clearSiteVisitCookie(res);
    res.setHeader("Cache-Control", "private, no-store");
    sendSuccess(res, { revoked: true });
  } catch (error) { next(error); }
};

export const listAdminSiteVisitsController: RequestHandler = async (_req, res, next) => {
  try {
    const access = requireAdminAccess(res);
    const [rows, publicVisits] = await Promise.all([listAdminSiteVisits(access.actor), readPublicVisitTotals()]);
    res.setHeader("Cache-Control", "private, no-store");
    sendSuccess(res, rows, { meta: { count: rows.length, publicVisits } });
  } catch (error) { next(error); }
};

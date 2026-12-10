import type { RequestHandler } from "express";
import { readAuthUser } from "../../lib/authMiddleware.js";
import { requireAdminAccess } from "../../lib/adminAuthorization.js";
import { AppError } from "../../lib/errors.js";
import { sendSuccess } from "../../lib/http.js";
import {
  createManualPrivacyRequestSchema,
  createPrivacyRequestSchema,
  privacyRequestIdSchema,
  updatePrivacyRequestSchema,
} from "./privacy.schema.js";
import {
  createManualPrivacyRequest,
  createPublicPrivacyRequest,
  createOwnPrivacyRequest,
  listAdminPrivacyRequests,
  listOwnPrivacyRequests,
  prepareAccessExport,
  updateAdminPrivacyRequest,
  withdrawOwnPrivacyRequest,
} from "./privacy.service.js";

function ownActor(res: Parameters<RequestHandler>[1]) {
  const actor = readAuthUser(res);
  if (!actor) {
    throw new AppError(401, "AUTH_UNAUTHORIZED", "Autentificarea este obligatorie.");
  }
  return actor;
}

export const listOwnPrivacyRequestsController: RequestHandler = async (_req, res, next) => {
  try { sendSuccess(res, await listOwnPrivacyRequests(ownActor(res))); } catch (error) { next(error); }
};

export const createOwnPrivacyRequestController: RequestHandler = async (req, res, next) => {
  const parsed = createPrivacyRequestSchema.safeParse(req.body);
  if (!parsed.success) { next(new AppError(400, "PRIVACY_REQUEST_INVALID", parsed.error.issues[0]?.message ?? "Solicitare invalidă.")); return; }
  try { sendSuccess(res, await createOwnPrivacyRequest(ownActor(res), parsed.data.requestType, parsed.data.requestDetails), { status: 201 }); } catch (error) { next(error); }
};

export const createPublicPrivacyRequestController: RequestHandler = async (req, res, next) => {
  const parsed = createManualPrivacyRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    next(new AppError(400, "PRIVACY_REQUEST_INVALID", parsed.error.issues[0]?.message ?? "Solicitare invalidă."));
    return;
  }
  try { sendSuccess(res, await createPublicPrivacyRequest(parsed.data), { status: 201 }); } catch (error) { next(error); }
};

export const withdrawOwnPrivacyRequestController: RequestHandler = async (req, res, next) => {
  const parsed = privacyRequestIdSchema.safeParse(req.params);
  if (!parsed.success) { next(new AppError(400, "PRIVACY_REQUEST_ID_INVALID", "Identificator invalid.")); return; }
  try { sendSuccess(res, await withdrawOwnPrivacyRequest(ownActor(res), BigInt(parsed.data.id))); } catch (error) { next(error); }
};

export const listAdminPrivacyRequestsController: RequestHandler = async (req, res, next) => {
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const allowed = ["received", "identity_check", "in_review", "on_hold", "fulfilled", "refused", "withdrawn"];
  if (status && !allowed.includes(status)) { next(new AppError(400, "PRIVACY_REQUEST_STATUS_INVALID", "Filtru de stare invalid.")); return; }
  try {
    const access = requireAdminAccess(res);
    const rows = await listAdminPrivacyRequests({ status: status || undefined, access });
    sendSuccess(res, rows, { meta: { count: rows.length } });
  } catch (error) { next(error); }
};

export const createManualPrivacyRequestController: RequestHandler = async (req, res, next) => {
  const parsed = createManualPrivacyRequestSchema.safeParse(req.body);
  if (!parsed.success) { next(new AppError(400, "PRIVACY_REQUEST_INVALID", parsed.error.issues[0]?.message ?? "Solicitare invalidă.")); return; }
  try {
    const access = requireAdminAccess(res);
    sendSuccess(res, await createManualPrivacyRequest(access.actor, parsed.data), { status: 201 });
  } catch (error) { next(error); }
};

export const updateAdminPrivacyRequestController: RequestHandler = async (req, res, next) => {
  const params = privacyRequestIdSchema.safeParse(req.params);
  const payload = updatePrivacyRequestSchema.safeParse(req.body);
  if (!params.success || !payload.success) {
    next(new AppError(400, "PRIVACY_REQUEST_INVALID", params.error?.issues[0]?.message ?? payload.error?.issues[0]?.message ?? "Modificare invalidă."));
    return;
  }
  try {
    const access = requireAdminAccess(res);
    sendSuccess(res, await updateAdminPrivacyRequest(access.actor, BigInt(params.data.id), payload.data));
  } catch (error) { next(error); }
};

export const prepareAccessExportController: RequestHandler = async (req, res, next) => {
  const params = privacyRequestIdSchema.safeParse(req.params);
  if (!params.success) { next(new AppError(400, "PRIVACY_REQUEST_ID_INVALID", "Identificator invalid.")); return; }
  try {
    const access = requireAdminAccess(res);
    const payload = await prepareAccessExport(access.actor, BigInt(params.data.id));
    res.setHeader("Cache-Control", "private, no-store");
    sendSuccess(res, payload);
  } catch (error) { next(error); }
};

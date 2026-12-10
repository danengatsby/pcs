import type { Request, Response } from "express";
import { env } from "../../../lib/env.js";
import { sendSuccess } from "../../../lib/http.js";
import { buildAuthTokenPolicy } from "../policy.js";

export function policyHandler(_req: Request, res: Response): void {
  sendSuccess(res, {
    tokenPolicy: buildAuthTokenPolicy(),
    // Lets the sign-in page offer shared public admin entry only when the server accepts it.
    publicAdminLogin: { enabled: env.authPublicAdminEnabled },
  });
}

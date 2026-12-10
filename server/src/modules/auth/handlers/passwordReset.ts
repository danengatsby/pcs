import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../../lib/errors.js";
import { sendSuccess } from "../../../lib/http.js";
import { completePasswordReset, requestPasswordReset } from "../../../lib/passwordReset.js";
import { passwordResetCompleteSchema, passwordResetRequestSchema } from "../validation.js";

const genericRequestMessage = "Dacă există un cont cu această adresă, vei primi un email cu linkul de resetare.";

export async function passwordResetRequestHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  res.setHeader("Cache-Control", "no-store");
  const parsed = passwordResetRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    next(new AppError(400, "PAYLOAD_INVALID", "Introdu o adresă de email validă."));
    return;
  }
  try {
    await requestPasswordReset(parsed.data.email);
    sendSuccess(res, { message: genericRequestMessage }, { status: 202 });
  } catch (error) { next(error); }
}

export async function passwordResetCompleteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  res.setHeader("Cache-Control", "no-store");
  const parsed = passwordResetCompleteSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    next(new AppError(400, "PAYLOAD_INVALID", issue?.message ?? "Verifică linkul și parola nouă."));
    return;
  }
  try {
    await completePasswordReset(parsed.data);
    sendSuccess(res, { message: "Parola a fost schimbată. Te poți autentifica." });
  } catch (error) { next(error); }
}

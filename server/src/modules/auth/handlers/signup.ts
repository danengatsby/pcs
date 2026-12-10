import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../../lib/errors.js";
import {
  sendSignupAdminNotificationEmail,
  sendSignupNotificationEmail,
} from "../../../lib/notificationEmails.js";
import { hashPassword } from "../../../lib/password.js";
import { insertSignupUser } from "../repository.js";
import { sendUniformSignupSuccess } from "../responses.js";
import { sanitizeUser } from "../user.js";
import { signupSchema } from "../validation.js";
import { appLogger } from "../../../lib/logger.js";
import { prisma } from "../../../lib/prisma.js";
import { markSiteVisitSignup, readSiteVisitCookie } from "../../siteVisits/siteVisits.service.js";

export async function signupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    next(
      new AppError(
        400,
        "AUTH_SIGNUP_VALIDATION_FAILED",
        issue?.message ?? "Date signup invalide."
      )
    );
    return;
  }

  const payload = parsed.data;

  try {
    const passwordHash = await hashPassword(payload.password);
    const createdUser = await insertSignupUser({
      fullName: payload.fullName,
      email: payload.email.toLowerCase(),
      passwordHash,
    });

    const sanitizedUser = createdUser ? sanitizeUser(createdUser) : null;
    if (sanitizedUser) {
      if (req.header("x-pcs-analytics-consent") === "accepted") {
        try {
          const visitToken = readSiteVisitCookie(req);
          if (visitToken) {
            await prisma.$transaction((tx) => markSiteVisitSignup(visitToken, createdUser!.id, tx));
          }
        } catch (error) {
          appLogger.warn({ err: error }, "Nu am putut asocia înscrierea cu sesiunea statisticilor de vizitare.");
        }
      }
      void sendSignupNotificationEmail({
        fullName: sanitizedUser.fullName,
        email: sanitizedUser.email,
      });
      void sendSignupAdminNotificationEmail({
        fullName: sanitizedUser.fullName,
        email: sanitizedUser.email,
      });
    }

    sendUniformSignupSuccess(res);
  } catch (error) {
    next(error);
  }
}

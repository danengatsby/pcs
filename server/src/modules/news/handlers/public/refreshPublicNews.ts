import type { RequestHandler } from "express";
import { AppError } from "../../../../lib/errors.js";
import { sendSuccess } from "../../../../lib/http.js";
import { refreshNews } from "../../../../lib/newsAutoImportWorker.js";
import { createRateLimiter } from "../../../../lib/rateLimit.js";
import { readClientIp } from "../../../auth/requestContext.js";

export const newsRefreshLimiter = createRateLimiter({
  scope: "public-news-refresh",
  windowMs: 60_000,
  max: 10,
  errorCode: "RATE_LIMITED",
  errorMessage: "Prea multe actualizări. Încearcă din nou peste un minut.",
  keyGenerator: readClientIp,
});

export const refreshPublicNews: RequestHandler = async (_req, res, next) => {
  try {
    const result = await refreshNews();
    if (!result) {
      throw new AppError(409, "NEWS_REFRESH_BUSY", "Știrile sunt în curs de actualizare. Încearcă din nou în câteva secunde.");
    }
    if (!result.succeeded) {
      throw new AppError(503, "NEWS_FEEDS_UNAVAILABLE", "Sursele de știri nu sunt disponibile. Încearcă din nou peste un minut.");
    }
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

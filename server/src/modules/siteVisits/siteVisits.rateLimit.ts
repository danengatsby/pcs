import { createRateLimiter } from "../../lib/rateLimit.js";
import { readClientIp } from "../auth/requestContext.js";

export const siteVisitRateLimiter = createRateLimiter({
  scope: "site-visit-analytics",
  windowMs: 60 * 60 * 1000,
  max: 300,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Ai trimis prea multe evenimente de vizită. Încearcă mai târziu.",
  keyGenerator: (req) => readClientIp(req),
});

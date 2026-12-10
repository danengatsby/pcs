import { createRateLimiter } from "../../lib/rateLimit.js";
import { readClientIp } from "../auth/requestContext.js";

export const privacyRequestRateLimiter = createRateLimiter({
  scope: "privacy-subject-request",
  windowMs: 60 * 60 * 1000,
  max: 5,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Ai trimis prea multe solicitări de protecția datelor. Încearcă din nou mai târziu.",
  keyGenerator: (req) => readClientIp(req),
});

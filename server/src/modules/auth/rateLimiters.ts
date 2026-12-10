import { createHash } from "node:crypto";
import { env } from "../../lib/env.js";
import { createRateLimiter } from "../../lib/rateLimit.js";
import { readBodyEmail, readClientIp } from "./requestContext.js";

function hashRateLimitEmail(email: string): string {
  return createHash("sha256").update(email).digest("hex");
}

export const adminActivationRateLimiter = createRateLimiter({
  scope: "auth-admin-activation", windowMs: 15 * 60 * 1000, max: 30,
  errorCode: "AUTH_RATE_LIMITED", errorMessage: "Prea multe încercări de activare. Încearcă din nou peste 15 minute.",
  keyGenerator: (req) => readClientIp(req),
});

export const signupRateLimiter = createRateLimiter({
  scope: "auth-signup",
  windowMs: env.authRateLimitWindowMs,
  max: env.authRateLimitMax,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe incercari de autentificare. Incearca din nou peste cateva minute.",
});

export const signupAccountRateLimiter = createRateLimiter({
  scope: "auth-signup-account",
  windowMs: env.authRateLimitWindowMs,
  max: Math.max(3, Math.floor(env.authRateLimitMax / 2)),
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe incercari pentru acest cont. Incearca din nou peste cateva minute.",
  keyGenerator: (req) => {
    const email = readBodyEmail(req);
    return email ? hashRateLimitEmail(email) : readClientIp(req);
  },
});

export const signinRateLimiter = createRateLimiter({
  scope: "auth-signin",
  windowMs: env.authRateLimitWindowMs,
  max: env.authRateLimitMax,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe incercari de autentificare. Incearca din nou peste cateva minute.",
  keyGenerator: (req) => {
    const ip = readClientIp(req);
    const email = readBodyEmail(req);
    return email ? `${ip}|${hashRateLimitEmail(email)}` : ip;
  },
});

export const signinAccountRateLimiter = createRateLimiter({
  scope: "auth-signin-account",
  windowMs: env.authRateLimitWindowMs,
  max: Math.max(3, Math.floor(env.authRateLimitMax / 2)),
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe incercari pentru acest cont. Incearca din nou peste cateva minute.",
  keyGenerator: (req) => {
    const email = readBodyEmail(req);
    return email ? hashRateLimitEmail(email) : readClientIp(req);
  },
});

export const passwordResetRequestRateLimiter = createRateLimiter({
  scope: "auth-password-reset-request-ip",
  windowMs: 15 * 60 * 1000,
  max: 20,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe cereri de resetare. Încearcă din nou peste 15 minute.",
  keyGenerator: (req) => readClientIp(req),
});

export const passwordResetAccountRateLimiter = createRateLimiter({
  scope: "auth-password-reset-account",
  windowMs: 60 * 60 * 1000,
  max: 3,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Au fost solicitate prea multe linkuri pentru această adresă. Încearcă mai târziu.",
  keyGenerator: (req) => {
    const email = readBodyEmail(req);
    return email ? hashRateLimitEmail(email) : readClientIp(req);
  },
});

export const passwordResetCompleteRateLimiter = createRateLimiter({
  scope: "auth-password-reset-complete",
  windowMs: 15 * 60 * 1000,
  max: 20,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe încercări de schimbare a parolei. Încearcă din nou peste 15 minute.",
  keyGenerator: (req) => readClientIp(req),
});

export const refreshRateLimiter = createRateLimiter({
  scope: "auth-refresh",
  windowMs: env.authRateLimitWindowMs,
  max: env.authRateLimitMax,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe incercari de refresh token. Incearca din nou peste cateva minute.",
  keyGenerator: (req) => readClientIp(req),
});

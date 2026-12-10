import type { ApiRouteDefinition } from "../apiRouteTypes.js";
import { previewAdminActivationHandler, completeAdminActivationHandler } from "../../modules/auth/handlers/adminActivation.js";
import { adminActivationRateLimiter } from "../../modules/auth/rateLimiters.js";
import { adminDirectLoginHandler } from "../../modules/auth/handlers/adminDirectLogin.js";
import { adminPublicLoginHandler } from "../../modules/auth/handlers/adminPublicLogin.js";
import { passwordResetCompleteHandler, passwordResetRequestHandler } from "../../modules/auth/handlers/passwordReset.js";
import { requireAuth } from "../../lib/authMiddleware.js";
import {
  handleSignout,
  meHandler,
  policyHandler,
  refreshHandler,
  revokeAllSessionsHandler,
  signinHandler,
  signupHandler,
} from "../../modules/auth/handlers/index.js";
import {
  refreshRateLimiter,
  signinAccountRateLimiter,
  signinRateLimiter,
  signupAccountRateLimiter,
  signupRateLimiter,
  passwordResetRequestRateLimiter,
  passwordResetAccountRateLimiter,
  passwordResetCompleteRateLimiter,
} from "../../modules/auth/rateLimiters.js";
import {
  readMemberPortalController,
  updateMemberConsentController,
  updateMemberEventResponseController,
  updateMemberTaskReportController,
} from "../../modules/memberPortal/memberPortal.controller.js";
import {
  createOwnPrivacyRequestController,
  listOwnPrivacyRequestsController,
  withdrawOwnPrivacyRequestController,
} from "../../modules/privacy/privacy.controller.js";
import { privacyRequestRateLimiter } from "../../modules/privacy/privacy.rateLimit.js";

export const authRoutes: ApiRouteDefinition[] = [
  { method: "POST", url: "/api/auth/admin-public-login", handlers: [signinRateLimiter, adminPublicLoginHandler] },
  { method: "POST", url: "/api/auth/admin-direct-login", handlers: [adminActivationRateLimiter, adminDirectLoginHandler] },
  { method: "POST", url: "/api/auth/admin-activation/preview", handlers: [adminActivationRateLimiter, previewAdminActivationHandler] },
  { method: "POST", url: "/api/auth/admin-activation/complete", handlers: [adminActivationRateLimiter, completeAdminActivationHandler] },
  { method: "POST", url: "/api/auth/signup", handlers: [signupRateLimiter, signupAccountRateLimiter, signupHandler] },
  { method: "POST", url: "/api/auth/signin", handlers: [signinRateLimiter, signinAccountRateLimiter, signinHandler] },
  { method: "POST", url: "/api/auth/password-reset/request", handlers: [passwordResetRequestRateLimiter, passwordResetAccountRateLimiter, passwordResetRequestHandler] },
  { method: "POST", url: "/api/auth/password-reset/complete", handlers: [passwordResetCompleteRateLimiter, passwordResetCompleteHandler] },
  { method: "POST", url: "/api/auth/refresh", handlers: [refreshRateLimiter, refreshHandler] },
  { method: "POST", url: "/api/auth/signout", handlers: [handleSignout] },
  { method: "POST", url: "/api/auth/logout", handlers: [handleSignout] },
  { method: "POST", url: "/api/auth/revoke-all", handlers: [requireAuth, revokeAllSessionsHandler] },
  { method: "GET", url: "/api/auth/policy", handlers: [policyHandler] },
  { method: "GET", url: "/api/auth/me", handlers: [requireAuth, meHandler] },
  { method: "GET", url: "/api/member-portal", handlers: [requireAuth, readMemberPortalController] },
  { method: "POST", url: "/api/member-portal/events/:id/response", handlers: [requireAuth, updateMemberEventResponseController] },
  { method: "PATCH", url: "/api/member-portal/tasks/:id", handlers: [requireAuth, updateMemberTaskReportController] },
  { method: "PATCH", url: "/api/member-portal/consents", handlers: [requireAuth, updateMemberConsentController] },
  { method: "GET", url: "/api/privacy/requests", handlers: [requireAuth, listOwnPrivacyRequestsController] },
  { method: "POST", url: "/api/privacy/requests", handlers: [requireAuth, privacyRequestRateLimiter, createOwnPrivacyRequestController] },
  { method: "POST", url: "/api/privacy/requests/:id/withdraw", handlers: [requireAuth, withdrawOwnPrivacyRequestController] },
];

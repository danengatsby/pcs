import type { RequestHandler } from "express";
import type { ApiRouteDefinition } from "../apiRouteTypes.js";
import { requireAdminCapability, requireAuth } from "../../lib/authMiddleware.js";
import { requireAdminAccess, territoryScopeLabel } from "../../lib/adminAuthorization.js";
import { sendSuccess } from "../../lib/http.js";
import { env } from "../../lib/env.js";
import { adminProfileLabels } from "../../lib/adminAccessProfiles.js";
import { createTreasuryHandler, listTreasuryBudgetsHandler, listTreasuryHandler, postTreasuryHandler, saveTreasuryBudgetHandler, treasuryHistoryHandler, updateTreasuryHandler, voidTreasuryHandler } from "../../modules/treasury/treasury.controller.js";
import { createParliamentaryHandler, listParliamentaryHandler, parliamentaryAssigneesHandler, parliamentaryHistoryHandler, transitionParliamentaryHandler, updateParliamentaryHandler } from "../../modules/parliamentary/parliamentary.controller.js";
import { getAdminTasksHandler } from "../../modules/admin/handlers/getAdminTasks.js";
import { listInterventionsController, listExpirationsController, updateExpirationController } from "../../modules/executiveDashboard/interventions.controller.js";
import { listAdminAuditHandler } from "../../modules/admin/handlers/listAdminAudit.js";
import { sendAdminEmailTestHandler } from "../../modules/admin/handlers/sendAdminEmailTest.js";
import {
  bulkDeleteAdminVolunteerHandler,
  bulkUpdateAdminVolunteerWorkflowHandler,
  deleteAdminVolunteerHandler,
  exportAdminVolunteersCsvHandler,
  getAdminVolunteerByIdHandler,
  listAdminVolunteerOwnersHandler,
  listAdminVolunteersHandler,
  updateAdminVolunteerWorkflowHandler,
} from "../../modules/volunteers/handlers/admin/index.js";
import {
  createAdminOrganizationController,
  createAdminOrganizationMandateController,
  createAdminOrganizationObjectiveController,
  getAdminOrganizationController,
  listAdminOrganizationsController,
  listOrganizationOptionsController,
  updateAdminOrganizationController,
  updateAdminOrganizationMandateController,
  updateAdminOrganizationObjectiveController,
} from "../../modules/organizations/organizations.controller.js";
import { getExecutiveDashboardController, updateExecutiveTargetController } from "../../modules/executiveDashboard/executiveDashboard.controller.js";
import {
  addPoliticalParticipantController,
  createPoliticalOperationController,
  listPoliticalOperationsController,
  updatePoliticalOperationController,
  updatePoliticalParticipantController,
} from "../../modules/politicalOperations/politicalOperations.controller.js";
import {
  createCommunicationDispatchController,
  previewCommunicationAudienceController,
} from "../../modules/communications/communications.controller.js";
import {
  addCongressCandidacyController,
  addCongressDelegateController,
  castCongressVoteController,
  checkInCongressDelegateController,
  createCongressController,
  listCongressController,
  transitionCongressController,
  validateCongressCandidacyController,
} from "../../modules/congress/congress.controller.js";
import {
  addArbitrationEvidenceController,
  addArbitrationPartyController,
  appealArbitrationCaseController,
  createArbitrationCaseController,
  declareArbitrationConflictController,
  decideArbitrationCaseController,
  listArbitrationCasesController,
} from "../../modules/arbitration/arbitration.controller.js";
import {
  createManualPrivacyRequestController,
  listAdminPrivacyRequestsController,
  prepareAccessExportController,
  updateAdminPrivacyRequestController,
} from "../../modules/privacy/privacy.controller.js";
import { listAdminSiteVisitsController } from "../../modules/siteVisits/siteVisits.controller.js";

const workspaceReadGuard = requireAdminCapability("workspace.read");
const treasuryReadGuard = requireAdminCapability("finance.read");
const treasuryManageGuard = requireAdminCapability("finance.manage");
const parliamentaryReadGuard = requireAdminCapability("parliamentary.read");
const parliamentaryManageGuard = requireAdminCapability("parliamentary.manage");
const recruitmentReadGuard = requireAdminCapability("recruitment.read");
const recruitmentExportGuard = requireAdminCapability("recruitment.export");
const recruitmentManageGuard = requireAdminCapability("recruitment.manage");
const recruitmentDeleteGuard = requireAdminCapability("recruitment.delete");
const organizationReadGuard = requireAdminCapability("organization.read");
const organizationCreateGuard = requireAdminCapability("organization.create");
const organizationUpdateGuard = requireAdminCapability("organization.update");
const organizationMandateGuard = requireAdminCapability("organization.mandate");
const organizationObjectiveGuard = requireAdminCapability("organization.objective");
const executiveReadGuard = requireAdminCapability("executive.read");
const executiveTargetGuard = requireAdminCapability("executive.targets");
const mobilizationReadGuard = requireAdminCapability("mobilization.read");
const mobilizationManageGuard = requireAdminCapability("mobilization.manage");
const communicationPreviewGuard = requireAdminCapability("communication.preview");
const auditReadGuard = requireAdminCapability("audit.read");
const privacyRequestsGuard = requireAdminCapability("privacy.requests");
const siteVisitsReadGuard = requireAdminCapability("site.visits.read");
const notificationTestGuard = requireAdminCapability("notifications.test");
const congressReadGuard = requireAdminCapability("congress.read");
const congressManageGuard = requireAdminCapability("congress.manage");
const congressVoteGuard = requireAdminCapability("congress.vote");
const arbitrationReadGuard = requireAdminCapability("arbitration.read");
const arbitrationManageGuard = requireAdminCapability("arbitration.manage");
const arbitrationAdjudicateGuard = requireAdminCapability("arbitration.adjudicate");

const adminAccessHandler: RequestHandler = (_req, res, next) => {
  try {
    const access = requireAdminAccess(res);
    res.setHeader("Cache-Control", "private, no-store");
    sendSuccess(res, {
      demoDataEnabled: env.adminDemoDataAllowed,
      role: access.actor.role,
      profile: access.profile,
      profileLabel: access.profile ? adminProfileLabels[access.profile] : (access.actor.role === "SECRETAR" ? "Secretariat" : "Conducere și organizare"),
      capabilities: access.capabilities,
      scope: {
        national: access.scope.national,
        label: territoryScopeLabel(access.scope),
        mandateOrganizationIds: access.scope.mandateOrganizationIds,
        organizationIds: access.scope.organizationIds,
        counties: access.scope.countyNames,
        localities: access.scope.localities.map((item) => ({
          county: item.countyName,
          locality: item.locality,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const adminRoutes: ApiRouteDefinition[] = [
  { method: "GET", url: "/api/admin/privacy/requests", handlers: [requireAuth, privacyRequestsGuard, listAdminPrivacyRequestsController] },
  { method: "GET", url: "/api/admin/site-visits", handlers: [requireAuth, siteVisitsReadGuard, listAdminSiteVisitsController] },
  { method: "POST", url: "/api/admin/privacy/requests", handlers: [requireAuth, privacyRequestsGuard, createManualPrivacyRequestController] },
  { method: "PATCH", url: "/api/admin/privacy/requests/:id", handlers: [requireAuth, privacyRequestsGuard, updateAdminPrivacyRequestController] },
  { method: "GET", url: "/api/admin/privacy/requests/:id/access-export", handlers: [requireAuth, privacyRequestsGuard, prepareAccessExportController] },
  { method: "GET", url: "/api/admin/treasury/entries", handlers: [requireAuth, treasuryReadGuard, listTreasuryHandler] },
  { method: "GET", url: "/api/admin/treasury/budgets", handlers: [requireAuth, treasuryReadGuard, listTreasuryBudgetsHandler] },
  { method: "POST", url: "/api/admin/treasury/budgets", handlers: [requireAuth, treasuryManageGuard, saveTreasuryBudgetHandler] },
  { method: "POST", url: "/api/admin/treasury/entries", handlers: [requireAuth, treasuryManageGuard, createTreasuryHandler] },
  { method: "PATCH", url: "/api/admin/treasury/entries/:id", handlers: [requireAuth, treasuryManageGuard, updateTreasuryHandler] },
  { method: "POST", url: "/api/admin/treasury/entries/:id/post", handlers: [requireAuth, treasuryManageGuard, postTreasuryHandler] },
  { method: "POST", url: "/api/admin/treasury/entries/:id/void", handlers: [requireAuth, treasuryManageGuard, voidTreasuryHandler] },
  { method: "GET", url: "/api/admin/treasury/entries/:id/history", handlers: [requireAuth, treasuryReadGuard, treasuryHistoryHandler] },
  { method: "GET", url: "/api/admin/parliamentary/items", handlers: [requireAuth, parliamentaryReadGuard, listParliamentaryHandler] },
  { method: "POST", url: "/api/admin/parliamentary/items", handlers: [requireAuth, parliamentaryManageGuard, createParliamentaryHandler] },
  { method: "GET", url: "/api/admin/parliamentary/assignees", handlers: [requireAuth, parliamentaryReadGuard, parliamentaryAssigneesHandler] },
  { method: "PATCH", url: "/api/admin/parliamentary/items/:id", handlers: [requireAuth, parliamentaryManageGuard, updateParliamentaryHandler] },
  { method: "POST", url: "/api/admin/parliamentary/items/:id/status", handlers: [requireAuth, parliamentaryManageGuard, transitionParliamentaryHandler] },
  { method: "GET", url: "/api/admin/parliamentary/items/:id/history", handlers: [requireAuth, parliamentaryReadGuard, parliamentaryHistoryHandler] },
  { method: "GET", url: "/api/admin/access", handlers: [requireAuth, workspaceReadGuard, adminAccessHandler] },
  { method: "GET", url: "/api/admin/tasks", handlers: [requireAuth, workspaceReadGuard, getAdminTasksHandler] },
  { method: "GET", url: "/api/admin/organization-options", handlers: [requireAuth, workspaceReadGuard, listOrganizationOptionsController] },
  { method: "GET", url: "/api/admin/volunteers", handlers: [requireAuth, recruitmentReadGuard, listAdminVolunteersHandler] },
  { method: "GET", url: "/api/admin/volunteers/owners", handlers: [requireAuth, recruitmentReadGuard, listAdminVolunteerOwnersHandler] },
  { method: "GET", url: "/api/admin/volunteers/export.csv", handlers: [requireAuth, recruitmentExportGuard, exportAdminVolunteersCsvHandler] },
  { method: "DELETE", url: "/api/admin/volunteers/bulk", handlers: [requireAuth, recruitmentDeleteGuard, bulkDeleteAdminVolunteerHandler] },
  { method: "PATCH", url: "/api/admin/volunteers/workflow/bulk", handlers: [requireAuth, recruitmentManageGuard, bulkUpdateAdminVolunteerWorkflowHandler] },
  { method: "GET", url: "/api/admin/volunteers/:id", handlers: [requireAuth, recruitmentReadGuard, getAdminVolunteerByIdHandler] },
  { method: "PATCH", url: "/api/admin/volunteers/:id/workflow", handlers: [requireAuth, recruitmentManageGuard, updateAdminVolunteerWorkflowHandler] },
  { method: "DELETE", url: "/api/admin/volunteers/:id", handlers: [requireAuth, recruitmentDeleteGuard, deleteAdminVolunteerHandler] },
  { method: "GET", url: "/api/admin/executive-dashboard", handlers: [requireAuth, executiveReadGuard, getExecutiveDashboardController] },
  { method: "GET", url: "/api/admin/executive-dashboard/interventions", handlers: [requireAuth, executiveReadGuard, listInterventionsController] },
  { method: "GET", url: "/api/admin/executive-dashboard/expirations", handlers: [requireAuth, executiveReadGuard, listExpirationsController] },
  { method: "PATCH", url: "/api/admin/executive-dashboard/expirations/:source/:id", handlers: [requireAuth, executiveTargetGuard, updateExpirationController] },
  { method: "PATCH", url: "/api/admin/executive-dashboard/targets/:key", handlers: [requireAuth, executiveTargetGuard, updateExecutiveTargetController] },
  { method: "GET", url: "/api/admin/mobilization", handlers: [requireAuth, mobilizationReadGuard, listPoliticalOperationsController] },
  { method: "POST", url: "/api/admin/mobilization/actions", handlers: [requireAuth, mobilizationManageGuard, createPoliticalOperationController] },
  { method: "PATCH", url: "/api/admin/mobilization/actions/:id", handlers: [requireAuth, mobilizationManageGuard, updatePoliticalOperationController] },
  { method: "POST", url: "/api/admin/mobilization/actions/:id/participants", handlers: [requireAuth, mobilizationManageGuard, addPoliticalParticipantController] },
  { method: "PATCH", url: "/api/admin/mobilization/participants/:id", handlers: [requireAuth, mobilizationManageGuard, updatePoliticalParticipantController] },
  { method: "POST", url: "/api/admin/communications/preview", handlers: [requireAuth, communicationPreviewGuard, previewCommunicationAudienceController] },
  { method: "POST", url: "/api/admin/communications/dispatches", handlers: [requireAuth, communicationPreviewGuard, createCommunicationDispatchController] },
  { method: "GET", url: "/api/admin/organizations", handlers: [requireAuth, organizationReadGuard, listAdminOrganizationsController] },
  { method: "POST", url: "/api/admin/organizations", handlers: [requireAuth, organizationCreateGuard, createAdminOrganizationController] },
  { method: "GET", url: "/api/admin/organizations/:id", handlers: [requireAuth, organizationReadGuard, getAdminOrganizationController] },
  { method: "PATCH", url: "/api/admin/organizations/:id", handlers: [requireAuth, organizationUpdateGuard, updateAdminOrganizationController] },
  { method: "POST", url: "/api/admin/organizations/:id/mandates", handlers: [requireAuth, organizationMandateGuard, createAdminOrganizationMandateController] },
  { method: "PATCH", url: "/api/admin/organizations/:id/mandates/:childId", handlers: [requireAuth, organizationMandateGuard, updateAdminOrganizationMandateController] },
  { method: "POST", url: "/api/admin/organizations/:id/objectives", handlers: [requireAuth, organizationObjectiveGuard, createAdminOrganizationObjectiveController] },
  { method: "PATCH", url: "/api/admin/organizations/:id/objectives/:childId", handlers: [requireAuth, organizationObjectiveGuard, updateAdminOrganizationObjectiveController] },
  { method: "POST", url: "/api/admin/notifications/email-test", handlers: [requireAuth, notificationTestGuard, sendAdminEmailTestHandler] },
  { method: "GET", url: "/api/admin/audit", handlers: [requireAuth, auditReadGuard, listAdminAuditHandler] },
  { method: "GET", url: "/api/admin/congresses", handlers: [requireAuth, congressReadGuard, listCongressController] },
  { method: "POST", url: "/api/admin/congresses", handlers: [requireAuth, congressManageGuard, createCongressController] },
  { method: "POST", url: "/api/admin/congresses/:id/delegates", handlers: [requireAuth, congressManageGuard, addCongressDelegateController] },
  { method: "POST", url: "/api/admin/congresses/:id/candidacies", handlers: [requireAuth, congressManageGuard, addCongressCandidacyController] },
  { method: "POST", url: "/api/admin/congresses/:id/candidacies/:candidacyId/validate", handlers: [requireAuth, congressManageGuard, validateCongressCandidacyController] },
  { method: "POST", url: "/api/admin/congresses/:id/status", handlers: [requireAuth, congressManageGuard, transitionCongressController] },
  { method: "POST", url: "/api/admin/congresses/:id/delegates/:delegateId/check-in", handlers: [requireAuth, congressManageGuard, checkInCongressDelegateController] },
  { method: "POST", url: "/api/admin/congresses/:id/votes", handlers: [requireAuth, congressVoteGuard, castCongressVoteController] },
  { method: "GET", url: "/api/admin/arbitration/cases", handlers: [requireAuth, arbitrationReadGuard, listArbitrationCasesController] },
  { method: "POST", url: "/api/admin/arbitration/cases", handlers: [requireAuth, arbitrationManageGuard, createArbitrationCaseController] },
  { method: "POST", url: "/api/admin/arbitration/cases/:id/parties", handlers: [requireAuth, arbitrationManageGuard, addArbitrationPartyController] },
  { method: "POST", url: "/api/admin/arbitration/cases/:id/evidence", handlers: [requireAuth, arbitrationManageGuard, addArbitrationEvidenceController] },
  { method: "POST", url: "/api/admin/arbitration/cases/:id/conflicts", handlers: [requireAuth, arbitrationManageGuard, declareArbitrationConflictController] },
  { method: "POST", url: "/api/admin/arbitration/cases/:id/decision", handlers: [requireAuth, arbitrationAdjudicateGuard, decideArbitrationCaseController] },
  { method: "POST", url: "/api/admin/arbitration/cases/:id/appeals", handlers: [requireAuth, arbitrationManageGuard, appealArbitrationCaseController] },
];

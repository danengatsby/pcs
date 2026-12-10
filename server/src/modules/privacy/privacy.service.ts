import { createHash } from "node:crypto";
import type { AuthenticatedUser } from "../../lib/authMiddleware.js";
import { AppError } from "../../lib/errors.js";
import { recordAdminAudit } from "../../lib/adminAudit.js";
import { prisma } from "../../lib/prisma.js";
import type { AdminAccessContext } from "../../lib/adminAuthorization.js";
import type { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import type {
  createManualPrivacyRequestSchema,
  createPrivacyRequestSchema,
  updatePrivacyRequestSchema,
} from "./privacy.schema.js";

type RequestType = z.infer<typeof createPrivacyRequestSchema>["requestType"];
type UpdateInput = z.infer<typeof updatePrivacyRequestSchema>;

function addOneCalendarMonth(from: Date): Date {
  const result = new Date(from);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function addThreeCalendarMonths(from: Date): Date {
  const result = new Date(from);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 3);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function publicRequest(row: {
  id: bigint; requestType: string; requestDetails: string; identityStatus: string; status: string;
  responseDueAt: Date; responseExtensionReason: string | null; responseExtensionNotifiedAt: Date | null;
  responseSummary: string; responseDeliveryChannel: string | null; responseDeliveredAt: Date | null;
  createdAt: Date; updatedAt: Date;
}) {
  return {
    id: row.id.toString(),
    requestType: row.requestType,
    requestDetails: row.requestDetails,
    identityStatus: row.identityStatus,
    status: row.status,
    responseDueAt: row.responseDueAt.toISOString(),
    responseExtensionReason: row.responseExtensionReason,
    responseExtensionNotifiedAt: row.responseExtensionNotifiedAt?.toISOString() ?? null,
    responseSummary: row.responseSummary,
    responseDeliveryChannel: row.responseDeliveryChannel,
    responseDeliveredAt: row.responseDeliveredAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createOwnPrivacyRequest(actor: AuthenticatedUser, requestType: RequestType, requestDetails: string) {
  const createdAt = new Date();
  const row = await prisma.$transaction(async (tx) => {
    const request = await tx.dataSubjectRequest.create({
      data: {
        subjectUserId: BigInt(actor.id),
        subjectName: actor.fullName,
        subjectEmail: actor.email,
        requestType,
        requestDetails,
        responseDueAt: addOneCalendarMonth(createdAt),
      },
    });
    await recordAdminAudit({
      actor,
      action: "data_subject_request.created",
      targetType: "data_subject_request",
      targetId: request.id.toString(),
      details: { requestType, identityStatus: "pending", intakeChannel: "authenticated_account", hasRequestDetails: Boolean(requestDetails) },
    }, tx);
    return request;
  });
  return publicRequest(row);
}

export async function listOwnPrivacyRequests(actor: AuthenticatedUser) {
  const rows = await prisma.dataSubjectRequest.findMany({
    where: { subjectUserId: BigInt(actor.id) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: {
      id: true, requestType: true, requestDetails: true, identityStatus: true, status: true,
      responseDueAt: true, responseExtensionReason: true, responseExtensionNotifiedAt: true,
      responseSummary: true, responseDeliveryChannel: true, responseDeliveredAt: true,
      createdAt: true, updatedAt: true,
    },
  });
  return rows.map(publicRequest);
}

export async function withdrawOwnPrivacyRequest(actor: AuthenticatedUser, id: bigint) {
  const result = await prisma.$transaction(async (tx) => {
    const request = await tx.dataSubjectRequest.findFirst({
      where: { id, subjectUserId: BigInt(actor.id) },
      select: { id: true, status: true, requestType: true },
    });
    if (!request) {
      throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "Solicitarea nu a fost găsită.");
    }
    if (["fulfilled", "refused", "withdrawn"].includes(request.status)) {
      throw new AppError(409, "PRIVACY_REQUEST_FINAL", "Solicitarea este deja închisă.");
    }
    const updated = await tx.dataSubjectRequest.update({
      where: { id },
      data: { status: "withdrawn", updatedAt: new Date() },
      select: {
        id: true, requestType: true, requestDetails: true, identityStatus: true, status: true,
        responseDueAt: true, responseExtensionReason: true, responseExtensionNotifiedAt: true,
        responseSummary: true, responseDeliveryChannel: true, responseDeliveredAt: true,
        createdAt: true, updatedAt: true,
      },
    });
    await recordAdminAudit({
      actor, action: "data_subject_request.withdrawn", targetType: "data_subject_request", targetId: id.toString(),
      details: { requestType: request.requestType },
    }, tx);
    return updated;
  });
  return publicRequest(result);
}

export async function createManualPrivacyRequest(
  actor: AuthenticatedUser,
  input: z.infer<typeof createManualPrivacyRequestSchema>
) {
  const createdAt = new Date();
  const row = await prisma.$transaction(async (tx) => {
    const request = await tx.dataSubjectRequest.create({
      data: {
        subjectName: input.subjectName,
        subjectEmail: input.subjectEmail.toLowerCase(),
        requestType: input.requestType,
        requestDetails: input.requestDetails,
        identityStatus: "pending",
        status: "received",
        responseDueAt: addOneCalendarMonth(createdAt),
      },
    });
    await recordAdminAudit({
      actor,
      action: "data_subject_request.intake_recorded",
      targetType: "data_subject_request",
      targetId: request.id.toString(),
      details: { requestType: input.requestType, identityStatus: "pending", intakeChannel: "manual", hasRequestDetails: Boolean(input.requestDetails) },
    }, tx);
    return request;
  });
  return publicRequest(row);
}

export async function createPublicPrivacyRequest(
  input: z.infer<typeof createManualPrivacyRequestSchema>
) {
  const createdAt = new Date();
  const row = await prisma.$transaction(async (tx) => {
    const request = await tx.dataSubjectRequest.create({
      data: {
        subjectName: input.subjectName,
        subjectEmail: input.subjectEmail.toLowerCase(),
        requestType: input.requestType,
        requestDetails: input.requestDetails,
        identityStatus: "pending",
        status: "received",
        responseDueAt: addOneCalendarMonth(createdAt),
      },
      select: { id: true, requestType: true, requestDetails: true, responseDueAt: true, createdAt: true },
    });
    await recordAdminAudit({
      action: "data_subject_request.public_intake",
      targetType: "data_subject_request",
      targetId: request.id.toString(),
      details: { requestType: input.requestType, identityStatus: "pending", intakeChannel: "public_form", hasRequestDetails: Boolean(input.requestDetails) },
    }, tx);
    return request;
  });
  return {
    reference: row.id.toString(),
    receivedAt: row.createdAt.toISOString(),
    responseDueAt: row.responseDueAt.toISOString(),
  };
}

export async function listAdminPrivacyRequests(input: { status?: string; access: AdminAccessContext }) {
  const rows = await prisma.dataSubjectRequest.findMany({
    where: input.status ? { status: input.status } : undefined,
    orderBy: [{ responseDueAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    take: 200,
    select: {
      id: true, subjectUserId: true, subjectName: true, subjectEmail: true, requestType: true,
      requestDetails: true,
      identityStatus: true, identityMethod: true, identityVerifiedAt: true, status: true,
      responseDueAt: true, responseExtensionReason: true, responseExtensionNotifiedAt: true,
      holdReason: true, handlingSummary: true, responseSummary: true,
      responseDeliveryChannel: true, responseDeliveredAt: true, responseExportChecksum: true,
      handledBy: true,
      handledAt: true, createdAt: true, updatedAt: true,
    },
  });

  await recordAdminAudit({
    actor: input.access.actor,
    action: "data_subject_request.queue_viewed",
    targetType: "data_subject_request_queue",
    details: { count: rows.length, status: input.status ?? "all" },
  });
  return rows.map((row) => ({
    id: row.id.toString(), subjectUserId: row.subjectUserId?.toString() ?? null,
    subjectName: row.subjectName, subjectEmail: row.subjectEmail, requestType: row.requestType, requestDetails: row.requestDetails,
    identityStatus: row.identityStatus, identityMethod: row.identityMethod,
    identityVerifiedAt: row.identityVerifiedAt?.toISOString() ?? null, status: row.status,
    responseDueAt: row.responseDueAt.toISOString(), responseExtensionReason: row.responseExtensionReason,
    responseExtensionNotifiedAt: row.responseExtensionNotifiedAt?.toISOString() ?? null, holdReason: row.holdReason,
    handlingSummary: row.handlingSummary, responseSummary: row.responseSummary,
    responseDeliveryChannel: row.responseDeliveryChannel,
    responseDeliveredAt: row.responseDeliveredAt?.toISOString() ?? null,
    responseExportChecksum: row.responseExportChecksum,
    handledBy: row.handledBy?.toString() ?? null,
    handledAt: row.handledAt?.toISOString() ?? null, createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

const allowedTransitions: Record<string, string[]> = {
  received: ["identity_check", "withdrawn"],
  identity_check: ["in_review", "withdrawn"],
  in_review: ["on_hold", "fulfilled", "refused"],
  on_hold: ["in_review", "fulfilled", "refused"],
  fulfilled: [], refused: [], withdrawn: [],
};

export async function updateAdminPrivacyRequest(
  actor: AuthenticatedUser,
  id: bigint,
  input: UpdateInput
) {
  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.dataSubjectRequest.findUnique({
      where: { id },
      select: {
        id: true, status: true, identityStatus: true, requestType: true,
        createdAt: true, responseDueAt: true, responseExtensionNotifiedAt: true,
        responseExportChecksum: true,
      },
    });
    if (!current) {
      throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "Solicitarea nu a fost găsită.");
    }

    const status = input.status ?? current.status;
    const identityAlreadyVerified = current.identityStatus === "verified";
    const allowed = input.status && (
      allowedTransitions[current.status]?.includes(input.status)
      || (current.status === "received" && identityAlreadyVerified && input.status === "in_review")
    );
    if (input.status && input.status !== current.status && !allowed) {
      throw new AppError(409, "PRIVACY_REQUEST_TRANSITION_INVALID", "Tranziția solicitată nu este permisă.");
    }
    const verifying = input.identityVerified === true && current.identityStatus === "pending";
    const identityStatus = verifying ? "verified" : current.identityStatus;
    const responseSummary = input.responseSummary?.trim();
    const handlingSummary = input.handlingSummary?.trim();
    const holdReason = input.holdReason?.trim();
    if (["in_review", "on_hold", "fulfilled", "refused"].includes(status) && identityStatus !== "verified") {
      throw new AppError(409, "PRIVACY_IDENTITY_REQUIRED", "Verifică identitatea înainte să soluționezi solicitarea.");
    }
    if (status === "on_hold" && !((holdReason ?? "").length > 0)) {
      throw new AppError(400, "PRIVACY_HOLD_REASON_REQUIRED", "Motivul și temeiul suspendării sunt obligatorii.");
    }
    if (["fulfilled", "refused"].includes(status) && !((responseSummary ?? "").length > 0)) {
      throw new AppError(400, "PRIVACY_RESPONSE_REQUIRED", "Adaugă un rezumat al răspunsului transmis persoanei.");
    }
    if (["fulfilled", "refused"].includes(status) && !((handlingSummary ?? "").length > 0)) {
      throw new AppError(400, "PRIVACY_HANDLING_SUMMARY_REQUIRED", "Consemnează sursele verificate și acțiunile efectuate.");
    }
    if (["fulfilled", "refused"].includes(status) && (input.responseDelivered !== true || !input.responseDeliveryChannel)) {
      throw new AppError(400, "PRIVACY_DELIVERY_CONFIRMATION_REQUIRED", "Confirmă transmiterea răspunsului și selectează canalul folosit.");
    }
    if (status === "fulfilled" && current.requestType === "access" && !current.responseExportChecksum) {
      throw new AppError(409, "PRIVACY_ACCESS_EXPORT_REQUIRED", "Pregătește și revizuiește exportul de acces înainte de soluționare.");
    }
    if (input.identityVerified === false && current.identityStatus === "verified") {
      throw new AppError(409, "PRIVACY_IDENTITY_FINAL", "Verificarea identității nu poate fi anulată din acest flux.");
    }

    const now = new Date();
    if (["fulfilled", "refused", "withdrawn"].includes(current.status)) {
      throw new AppError(409, "PRIVACY_REQUEST_FINAL", "Solicitarea este deja închisă.");
    }
    if (input.extendResponseDeadline) {
      if (["fulfilled", "refused", "withdrawn"].includes(status)) {
        throw new AppError(409, "PRIVACY_REQUEST_FINAL", "Nu poți prelungi termenul unei solicitări închise.");
      }
      if (current.responseExtensionNotifiedAt) {
        throw new AppError(409, "PRIVACY_EXTENSION_ALREADY_USED", "Termenul poate fi prelungit o singură dată în acest flux.");
      }
      if (now > current.responseDueAt) {
        throw new AppError(409, "PRIVACY_EXTENSION_LATE", "Prelungirea trebuie înregistrată înaintea expirării termenului inițial.");
      }
    }
    const row = await tx.dataSubjectRequest.update({
      where: { id },
      data: {
        status,
        ...(verifying ? { identityStatus, identityMethod: "manual_check", identityVerifiedAt: now } : {}),
        ...(input.holdReason !== undefined ? { holdReason: holdReason ?? "" } : {}),
        ...(input.handlingSummary !== undefined ? { handlingSummary: handlingSummary ?? "" } : {}),
        ...(input.responseSummary !== undefined ? { responseSummary: responseSummary ?? "" } : {}),
        ...(["fulfilled", "refused"].includes(status) ? {
          responseDeliveryChannel: input.responseDeliveryChannel,
          responseDeliveredAt: now,
        } : {}),
        ...(input.extendResponseDeadline ? {
          responseDueAt: addThreeCalendarMonths(current.createdAt),
          responseExtensionReason: input.extensionReason?.trim(),
          responseExtensionNotifiedAt: now,
        } : {}),
        handledBy: BigInt(actor.id), handledAt: now, updatedAt: now,
      },
    });
    await recordAdminAudit({
      actor,
      action: "data_subject_request.updated",
      targetType: "data_subject_request",
      targetId: id.toString(),
      details: {
        requestType: current.requestType,
        identityVerified: verifying,
        status,
        holdReasonChanged: input.holdReason !== undefined,
        responseSummaryChanged: input.responseSummary !== undefined,
        handlingSummaryChanged: input.handlingSummary !== undefined,
        responseDeliveryConfirmed: ["fulfilled", "refused"].includes(status),
        ...(input.responseDeliveryChannel ? { responseDeliveryChannel: input.responseDeliveryChannel } : {}),
        responseDeadlineExtended: Boolean(input.extendResponseDeadline),
        ...(input.extendResponseDeadline ? { extendedResponseDueAt: addThreeCalendarMonths(current.createdAt).toISOString() } : {}),
      },
    }, tx);
    return row;
  });
  return {
    id: updated.id.toString(), requestType: updated.requestType, requestDetails: updated.requestDetails,
    identityStatus: updated.identityStatus, status: updated.status,
    responseDueAt: updated.responseDueAt.toISOString(),
    responseExtensionReason: updated.responseExtensionReason,
    responseExtensionNotifiedAt: updated.responseExtensionNotifiedAt?.toISOString() ?? null,
    responseSummary: updated.responseSummary,
    responseDeliveryChannel: updated.responseDeliveryChannel,
    responseDeliveredAt: updated.responseDeliveredAt?.toISOString() ?? null,
    createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString(),
  };
}

function jsonSafe(value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(jsonSafe);
  }
  if (value && typeof value === "object") {
    if ("toNumber" in value && typeof (value as { toNumber?: unknown }).toNumber === "function") {
      return (value as { toNumber: () => number }).toNumber();
    }
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, jsonSafe(child)]));
  }
  return value;
}

export async function prepareAccessExport(actor: AuthenticatedUser, requestId: bigint) {
  const request = await prisma.dataSubjectRequest.findUnique({
    where: { id: requestId },
    select: { id: true, subjectUserId: true, subjectName: true, subjectEmail: true, requestType: true, requestDetails: true, identityStatus: true, status: true, createdAt: true },
  });
  if (!request) {
    throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "Solicitarea nu a fost găsită.");
  }
  if (request.requestType !== "access" || request.identityStatus !== "verified" || !["in_review", "on_hold"].includes(request.status)) {
    throw new AppError(409, "PRIVACY_EXPORT_NOT_READY", "Exportul este disponibil după verificarea identității și începerea analizei.");
  }

  const user = request.subjectUserId
    ? await prisma.user.findUnique({
      where: { id: request.subjectUserId },
      select: { id: true, fullName: true, email: true, role: true, isDemo: true, createdAt: true },
    })
    : null;
  const email = request.subjectEmail;
  const name = request.subjectName;
  const [volunteers, memberships, mobilizationResponses, mobilizationParticipants, arbitrationParties, refreshSessions, resetTokens, congressDelegates, congressCandidacies, leadershipMandates] = await Promise.all([
    prisma.volunteer.findMany({
      where: { isDemo: false, OR: [
        ...(request.subjectUserId ? [{ ownerUserId: request.subjectUserId }] : []),
        { AND: [{ email: { equals: email, mode: "insensitive" } }, { fullName: { equals: name, mode: "insensitive" } }] },
      ] },
      select: {
        id: true, fullName: true, email: true, phone: true, county: true, locality: true, skills: true,
        motivation: true, workflowStatus: true, internalNotes: true, statusUpdatedAt: true,
        followUpAt: true, reminderAt: true, lastContactAt: true, contactChannel: true,
        crmPriority: true, rejectionReason: true, crmTags: true, skillTags: true, createdAt: true,
      },
    }),
    prisma.membershipRecord.findMany({
      where: { isDemo: false, OR: [
        ...(request.subjectUserId ? [{ userId: request.subjectUserId }] : []),
        { AND: [{ email: { equals: email, mode: "insensitive" } }, { fullName: { equals: name, mode: "insensitive" } }] },
      ] },
      select: {
        id: true, fullName: true, email: true, status: true, organizationId: true, memberNumber: true,
        applicationAt: true, validatedAt: true, approvedAt: true, approvalOrganizationId: true,
        approvalBody: true, joinedAt: true, suspendedAt: true, endedAt: true, statusReason: true,
        createdAt: true, updatedAt: true,
      },
    }),
    prisma.mobilizationResponse.findMany({
      where: { isDemo: false, email: { equals: email, mode: "insensitive" }, fullName: { equals: name, mode: "insensitive" } },
      select: { id: true, fullName: true, email: true, phone: true, county: true, locality: true, interests: true, availability: true, message: true, updatesConsent: true, emailConsent: true, smsConsent: true, whatsappConsent: true, consentVersion: true, privacyConsent: true, createdAt: true },
    }),
    prisma.mobilizationParticipant.findMany({
      where: { isDemo: false, OR: [
        ...(request.subjectUserId ? [{ userId: request.subjectUserId }] : []),
        { AND: [{ email: { equals: email, mode: "insensitive" } }, { fullName: { equals: name, mode: "insensitive" } }] },
      ] },
      select: { id: true, actionId: true, membershipId: true, fullName: true, email: true, participationRole: true, status: true, attendanceStatus: true, dueAt: true, notes: true, report: true, result: true, hours: true, invitedAt: true, respondedAt: true, checkedInAt: true, reportedAt: true, createdAt: true, updatedAt: true },
    }),
    request.subjectUserId ? prisma.arbitrationParty.findMany({
      where: { userId: request.subjectUserId },
      select: { id: true, fullName: true, partyRole: true, notifiedAt: true, responseReceivedAt: true, createdAt: true, case: { select: { caseNumber: true, caseType: true, status: true, filedAt: true } } },
    }) : Promise.resolve([]),
    request.subjectUserId ? prisma.authRefreshToken.findMany({
      where: { userId: request.subjectUserId },
      select: { id: true, userAgent: true, ipAddress: true, expiresAt: true, revokedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" }, take: 100,
    }) : Promise.resolve([]),
    request.subjectUserId ? prisma.authPasswordResetToken.findMany({
      where: { userId: request.subjectUserId },
      select: { expiresAt: true, createdAt: true },
    }) : Promise.resolve([]),
    request.subjectUserId ? prisma.congressDelegate.findMany({
      where: { userId: request.subjectUserId },
      select: { id: true, congressId: true, fullName: true, organizationId: true, selectedBy: true, eligibilityStatus: true, checkedInAt: true, votedAt: true, createdAt: true },
    }) : Promise.resolve([]),
    request.subjectUserId ? prisma.congressCandidacy.findMany({
      where: { candidateUserId: request.subjectUserId },
      select: { id: true, congressId: true, candidateName: true, office: true, status: true, createdAt: true },
    }) : Promise.resolve([]),
    request.subjectUserId ? prisma.organizationLeadershipMandate.findMany({
      where: { userId: request.subjectUserId, isDemo: false },
      select: { id: true, organizationId: true, fullName: true, positionTitle: true, startedAt: true, endedAt: true, status: true, publicApprovedAt: true, createdAt: true },
    }) : Promise.resolve([]),
  ]);
  const websiteVisits = request.subjectUserId ? await prisma.websiteVisitSession.findMany({
    where: { registeredUserId: request.subjectUserId },
    select: { ipAddress: true, countryCode: true, pages: true, consentGrantedAt: true, consentVersion: true, registeredAt: true, firstVisitedAt: true, lastVisitedAt: true },
    orderBy: { firstVisitedAt: "desc" },
  }) : [];

  const congressIds = [...new Set([
    ...congressDelegates.map((row) => row.congressId),
    ...congressCandidacies.map((row) => row.congressId),
  ])];
  const congresses = congressIds.length ? await prisma.congress.findMany({
    where: { id: { in: congressIds } },
    select: { id: true, title: true, purpose: true, startsAt: true, endsAt: true, status: true },
  }) : [];

  const membershipIds = memberships.map((row) => row.id);
  const consentLookup: Prisma.CommunicationConsentWhereInput[] = [
    ...(request.subjectUserId ? [{ userId: request.subjectUserId }] : []),
    ...(membershipIds.length ? [{ membershipId: { in: membershipIds } }] : []),
    { fullName: { equals: name, mode: "insensitive" }, email: { equals: email, mode: "insensitive" } },
  ];
  const [membershipEvents, membershipDues, consents] = await Promise.all([
    membershipIds.length ? prisma.membershipEvent.findMany({
      where: { membershipId: { in: membershipIds }, isDemo: false },
      select: { id: true, membershipId: true, action: true, previousStatus: true, nextStatus: true, previousOrganizationId: true, nextOrganizationId: true, reason: true, effectiveAt: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }) : Promise.resolve([]),
    membershipIds.length ? prisma.membershipDue.findMany({
      where: { membershipId: { in: membershipIds }, isDemo: false },
      select: { id: true, membershipId: true, periodStart: true, periodEnd: true, amount: true, currency: true, status: true, dueAt: true, paidAt: true, reference: true, createdAt: true },
      orderBy: { periodStart: "asc" },
    }) : Promise.resolve([]),
    prisma.communicationConsent.findMany({
      where: { isDemo: false, OR: consentLookup },
      select: { id: true, fullName: true, email: true, phone: true, county: true, locality: true, interests: true, emailConsent: true, smsConsent: true, whatsappConsent: true, consentVersion: true, source: true, evidence: true, grantedAt: true, withdrawnAt: true, createdAt: true, updatedAt: true },
    }),
  ]);
  const consentIds = consents.map((row) => ({ id: row.id }));
  const consentRecipientRows = consentIds.length ? await prisma.communicationDispatchRecipient.findMany({
    where: { consentId: { in: consentIds.map((row) => row.id) } },
    select: { id: true, dispatchId: true, consentId: true, destination: true, status: true, reason: true, createdAt: true, updatedAt: true },
  }) : [];
  const dispatchIds = [...new Set(consentRecipientRows.map((row) => row.dispatchId))];
  const dispatchRows = dispatchIds.length ? await prisma.communicationDispatch.findMany({
    where: { id: { in: dispatchIds } },
    select: { id: true, title: true, channel: true, status: true, legalBasis: true, sentAt: true, createdAt: true },
  }) : [];

  const result = {
    generatedAt: new Date().toISOString(),
    subject: { name, email },
    request: { id: request.id, type: request.requestType, details: request.requestDetails, receivedAt: request.createdAt },
    processingInformation: {
      retentionPolicyStatus: "draft; category retention periods have not been approved",
      automatedScope: "Records directly linked to the account, or matching both the verified name and email address, across the listed sources.",
      manualReviewRequired: [
        "Administrative audit and authentication security logs",
        "Records linked only by a different identifier or an ambiguous/shared email",
        "Private evidence and documents, backups, and anonymous ballots",
        "Governance records that are not directly linked to the account",
        "Third-party details in free-text notes and arbitration files",
      ],
    },
    account: user,
    volunteerApplications: volunteers,
    membershipRecords: memberships,
    membershipEvents,
    membershipDues,
    mobilizationResponses,
    mobilizationParticipation: mobilizationParticipants,
    communicationConsents: consents,
    communicationDispatchRecipients: consentRecipientRows,
    communicationDispatches: dispatchRows,
    arbitrationInvolvement: arbitrationParties,
    authenticationSessions: refreshSessions,
    passwordResetActivity: resetTokens,
    congressParticipation: { congresses, delegates: congressDelegates, candidacies: congressCandidacies },
    leadershipMandates,
    websiteVisits,
  };
  const exportData = jsonSafe(result);
  const serializedExport = JSON.stringify(exportData);
  const checksum = createHash("sha256").update(serializedExport).digest("hex");

  await prisma.$transaction(async (tx) => {
    const updated = await tx.dataSubjectRequest.updateMany({
      where: { id: request.id, requestType: "access", identityStatus: "verified", status: { in: ["in_review", "on_hold"] } },
      data: { responseExportChecksum: checksum, updatedAt: new Date() },
    });
    if (updated.count !== 1) {
      throw new AppError(409, "PRIVACY_EXPORT_NOT_READY", "Solicitarea și-a schimbat starea; exportul nu a fost înregistrat.");
    }
    await recordAdminAudit({
      actor,
      action: "data_subject_request.access_export_prepared",
      targetType: "data_subject_request",
      targetId: request.id.toString(),
      details: {
        recordGroups: 16,
        linkedVolunteerCount: volunteers.length,
        linkedMembershipCount: memberships.length,
        linkedConsentCount: consents.length,
        checksumAlgorithm: "SHA-256",
        checksum,
      },
    }, tx);
  });
  return {
    manifest: {
      format: "PCS-GDPR-ACCESS",
      version: 1,
      checksumAlgorithm: "SHA-256",
      checksum,
    },
    data: exportData,
  };
}

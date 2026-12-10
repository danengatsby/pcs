import { z } from "zod";

export const privacyRequestTypeSchema = z.enum([
  "access",
  "rectification",
  "erasure",
  "restriction",
  "portability",
  "objection",
  "consent_withdrawal",
]);

export const privacyRequestIdSchema = z.object({
  id: z.string().regex(/^[1-9]\d*$/, "Identificator invalid."),
}).strict();

export const createPrivacyRequestSchema = z.object({
  requestType: privacyRequestTypeSchema,
  requestDetails: z.string().trim().max(1000).optional().default(""),
}).strict();

export const createManualPrivacyRequestSchema = z.object({
  subjectName: z.string().trim().min(2).max(160),
  subjectEmail: z.string().trim().email().max(180),
  requestType: privacyRequestTypeSchema,
  requestDetails: z.string().trim().max(1000).optional().default(""),
}).strict();

export const updatePrivacyRequestSchema = z.object({
  identityVerified: z.boolean().optional(),
  status: z.enum(["identity_check", "in_review", "on_hold", "fulfilled", "refused"]).optional(),
  holdReason: z.string().trim().max(500).optional(),
  handlingSummary: z.string().trim().min(5).max(1500).optional(),
  responseSummary: z.string().trim().max(1000).optional(),
  responseDelivered: z.boolean().optional(),
  responseDeliveryChannel: z.enum(["secure_email", "authenticated_portal", "post", "in_person", "other"]).optional(),
  extendResponseDeadline: z.boolean().optional(),
  extensionReason: z.string().trim().min(5).max(500).optional(),
}).strict()
  .refine((value) => Object.keys(value).length > 0, "Completează cel puțin o modificare.")
  .refine((value) => value.extendResponseDeadline !== true || Boolean(value.extensionReason?.trim()), "Motivul prelungirii este obligatoriu.")
  .refine((value) => value.extendResponseDeadline === true || value.extensionReason === undefined, "Motivul poate fi trimis doar împreună cu prelungirea termenului.")
  .refine((value) => value.status !== "fulfilled" && value.status !== "refused" || (
    value.responseDelivered === true && value.responseDeliveryChannel !== undefined && Boolean(value.handlingSummary?.trim())
  ), "Închiderea cere consemnarea acțiunilor, confirmarea transmiterii și canalul de răspuns.")
  .refine((value) => value.responseDelivered === undefined || value.status === "fulfilled" || value.status === "refused", "Confirmarea transmiterii este permisă doar la închiderea solicitării.")
  .refine((value) => value.responseDeliveryChannel === undefined || value.status === "fulfilled" || value.status === "refused", "Canalul de răspuns se consemnează la închiderea solicitării.");

import { apiGet, apiPatch, apiPost, type ApiResponse } from '@lib/http'
import type { PrivacyRequest, PrivacyRequestType } from '@features/profile/api/privacyRequests'

export type AdminPrivacyRequest = PrivacyRequest & {
  subjectUserId: string | null
  subjectName: string
  subjectEmail: string
  identityMethod: string | null
  identityVerifiedAt: string | null
  holdReason: string
  handlingSummary: string
  responseExportChecksum: string | null
  handledBy: string | null
  handledAt: string | null
}

export const createManualPrivacyRequest = (input: { subjectName: string; subjectEmail: string; requestType: PrivacyRequestType; requestDetails: string }) =>
  apiPost<PrivacyRequest>('/api/admin/privacy/requests', input, { auth: true })

export const updateAdminPrivacyRequest = (id: string, input: { identityVerified?: boolean; status?: string; holdReason?: string; handlingSummary?: string; responseSummary?: string; responseDelivered?: boolean; responseDeliveryChannel?: 'secure_email' | 'authenticated_portal' | 'post' | 'in_person' | 'other'; extendResponseDeadline?: boolean; extensionReason?: string }) =>
  apiPatch<PrivacyRequest>(`/api/admin/privacy/requests/${encodeURIComponent(id)}`, input, { auth: true })

export const prepareAccessExport = (id: string): Promise<ApiResponse<unknown>> =>
  apiGet<unknown>(`/api/admin/privacy/requests/${encodeURIComponent(id)}/access-export`, { auth: true })

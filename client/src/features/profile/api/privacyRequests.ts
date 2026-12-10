import { apiGet, apiPost, type ApiResponse } from '@lib/http'

export type PrivacyRequestType = 'access' | 'rectification' | 'erasure' | 'restriction' | 'portability' | 'objection' | 'consent_withdrawal'

export type PrivacyRequest = {
  id: string
  requestType: PrivacyRequestType
  requestDetails: string
  identityStatus: 'pending' | 'verified'
  status: 'received' | 'identity_check' | 'in_review' | 'on_hold' | 'fulfilled' | 'refused' | 'withdrawn'
  responseDueAt: string
  responseExtensionReason: string | null
  responseExtensionNotifiedAt: string | null
  responseSummary: string
  responseDeliveryChannel: 'secure_email' | 'authenticated_portal' | 'post' | 'in_person' | 'other' | null
  responseDeliveredAt: string | null
  createdAt: string
  updatedAt: string
}

export const getPrivacyRequests = (): Promise<ApiResponse<PrivacyRequest[]>> =>
  apiGet<PrivacyRequest[]>('/api/privacy/requests', { auth: true })

export const createPrivacyRequest = (requestType: PrivacyRequestType, requestDetails: string): Promise<ApiResponse<PrivacyRequest>> =>
  apiPost<PrivacyRequest>('/api/privacy/requests', { requestType, requestDetails }, { auth: true })

export const createPublicPrivacyRequest = (input: { subjectName: string; subjectEmail: string; requestType: PrivacyRequestType; requestDetails: string }) =>
  apiPost<{ reference: string; receivedAt: string; responseDueAt: string }>('/api/privacy/requests/public', input)

export const withdrawPrivacyRequest = (id: string): Promise<ApiResponse<PrivacyRequest>> =>
  apiPost<PrivacyRequest>(`/api/privacy/requests/${encodeURIComponent(id)}/withdraw`, {}, { auth: true })

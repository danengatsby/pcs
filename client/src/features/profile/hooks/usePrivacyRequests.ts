import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readQueryError } from '@lib/queryClient'
import { createPrivacyRequest, getPrivacyRequests, withdrawPrivacyRequest, type PrivacyRequestType } from '../api/privacyRequests'

const queryKey = ['privacy-requests'] as const

async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: { message: string } }>): Promise<T> {
  const response = await result
  if (!response.ok) throw new Error(response.error.message)
  return response.data
}

export function usePrivacyRequests() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey, queryFn: () => unwrap(getPrivacyRequests()) })
  const mutation = useMutation({
    mutationFn: (input: { type: 'create'; requestType: PrivacyRequestType; requestDetails: string } | { type: 'withdraw'; id: string }) =>
      input.type === 'create' ? unwrap(createPrivacyRequest(input.requestType, input.requestDetails)) : unwrap(withdrawPrivacyRequest(input.id)),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey }) },
  })

  return {
    requests: query.data ?? [],
    loading: query.isPending || query.isFetching,
    saving: mutation.isPending,
    error: query.error || mutation.error
      ? readQueryError(query.error ?? mutation.error, 'Solicitările GDPR nu au putut fi încărcate.')
      : null,
    create: (requestType: PrivacyRequestType, requestDetails: string) => mutation.mutateAsync({ type: 'create', requestType, requestDetails }),
    withdraw: (id: string) => mutation.mutateAsync({ type: 'withdraw', id }),
  }
}

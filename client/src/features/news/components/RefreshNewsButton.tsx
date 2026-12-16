import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiPost } from '@lib/http'
import { newsQueryKeys } from '../queryKeys'

type RefreshResult = {
  checkedAt: string
  imported: number
  failed: number
  cached: boolean
}

function describeCheck({ checkedAt, imported, failed, cached }: RefreshResult) {
  const time = new Date(checkedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' })
  const warning = failed > 0 ? ' Unele surse nu au răspuns.' : ''
  if (cached) return `Sursele au fost verificate la ${time}; nu se repetă importul în acest interval.${warning}`
  const count = imported === 0
    ? 'Nu s-au găsit materiale noi.'
    : imported === 1 ? 'A intrat un material nou în revizia editorială.' : `Au intrat ${imported} materiale noi în revizia editorială.`
  return `${count} Materialele din presă rămân ciorne până la verificare. Control la ${time}.${warning}`
}

export function RefreshNewsButton() {
  const cache = useQueryClient()
  const refresh = useMutation({
    mutationFn: async () => {
      const result = await apiPost<RefreshResult>('/api/news/refresh', {})
      if (!result.ok) {
        const { code, message } = result.error
        if (code && ['RATE_LIMITED', 'NEWS_REFRESH_BUSY', 'NEWS_FEEDS_UNAVAILABLE'].includes(code)) {
          throw new Error(message)
        }
        throw new Error('Actualizarea nu a reușit. Încearcă din nou.')
      }
      try {
        await Promise.all([
          cache.invalidateQueries({ queryKey: ['admin', 'news'] }, { throwOnError: true }),
          cache.invalidateQueries({ queryKey: newsQueryKeys.all }, { throwOnError: true }),
        ])
      } catch {
        throw new Error('Verificarea s-a încheiat, dar lista de știri nu s-a reîncărcat. Încearcă din nou.')
      }
      return describeCheck(result.data)
    },
  })

  return (
    <div className="news-refresh">
      <button type="button" className="btn" onClick={() => refresh.mutate()}
        disabled={refresh.isPending} aria-describedby="news-refresh-status">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 14.3-3L21 10M3 14l2.7 4A8.5 8.5 0 0 0 20 15" />
        </svg>
        Actualizează sursele externe
      </button>
      <p role="status" id="news-refresh-status">
        {refresh.isPending ? 'Se verifică sursele de știri…' : refresh.error?.message ?? refresh.data}
      </p>
    </div>
  )
}

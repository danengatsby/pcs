import { apiGetEnvelope } from '../../../lib/http'
import type { NewsItem } from '../types'

export async function getNews(cursor: string | null) {
  const params = new URLSearchParams({ limit: '12' })
  if (cursor) params.set('cursor', cursor)
  const res = await apiGetEnvelope<NewsItem[], { nextCursor: string | null }>(`/api/news?${params}`)
  if (!res.ok) throw new Error(res.error.message)

  return { items: res.data, nextCursor: res.meta?.nextCursor ?? null }
}

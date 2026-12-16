import { useInfiniteQuery } from '@tanstack/react-query'
import { readQueryError } from '@lib/queryClient'
import type { NewsItem } from '../types'
import { getNews } from '../api/getNews'
import { newsQueryKeys } from '../queryKeys'

type NewsFeed = {
  items: NewsItem[]
  loading: boolean
  error: string | null
  more?: { loading: boolean; failed: boolean; load: () => void }
}

export function useNews(): NewsFeed {
  const query = useInfiniteQuery({
    queryKey: newsQueryKeys.list(),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => getNews(pageParam),
    getNextPageParam: page => page.nextCursor,
    staleTime: 60 * 1000,
  })

  return {
    items: query.data?.pages.flatMap(page => page.items) ?? [],
    loading: query.isPending,
    error: query.isLoadingError ? readQueryError(query.error, 'Eroare necunoscută') : null,
    more: query.hasNextPage ? {
      loading: query.isFetchingNextPage,
      failed: query.isFetchNextPageError,
      load: () => void query.fetchNextPage(),
    } : undefined,
  }
}

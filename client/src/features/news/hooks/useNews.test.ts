import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useNews } from './useNews'
import { getNews } from '../api/getNews'
import { createWrapper, buildNewsItems } from '@test/testUtils'

vi.mock('../api/getNews', () => ({
  getNews: vi.fn(),
}))

describe('useNews', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads news items on mount', async () => {
    const newsItems = buildNewsItems(3)
    vi.mocked(getNews).mockResolvedValue({ items: newsItems, nextCursor: null })

    const { result } = renderHook(() => useNews(), {
      wrapper: createWrapper(),
    })

    expect(result.current.loading).toBe(true)
    expect(result.current.items).toEqual([])
    expect(result.current.error).toBeNull()

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.items).toEqual(newsItems)
    expect(result.current.error).toBeNull()
    expect(getNews).toHaveBeenCalledTimes(1)
  })

  it('returns empty array initially', () => {
    vi.mocked(getNews).mockResolvedValue({ items: [], nextCursor: null })

    const { result } = renderHook(() => useNews(), {
      wrapper: createWrapper(),
    })

    expect(result.current.items).toEqual([])
    expect(result.current.loading).toBe(true)
  })

  it('handles loading state correctly', async () => {
    const newsItems = buildNewsItems(2)
    vi.mocked(getNews).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ items: newsItems, nextCursor: null }), 10))
    )

    const { result } = renderHook(() => useNews(), {
      wrapper: createWrapper(),
    })

    expect(result.current.loading).toBe(true)

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.items).toEqual(newsItems)
  })

  it('handles API errors gracefully', async () => {
    const errorMessage = 'Failed to fetch news'
    vi.mocked(getNews).mockRejectedValue(new Error(errorMessage))

    const { result } = renderHook(() => useNews(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.items).toEqual([])
    expect(result.current.error).not.toBeNull()
    expect(result.current.error).toBe(errorMessage)
  })

  it('caches results with staleTime of 60 seconds', async () => {
    const newsItems = buildNewsItems(1)
    vi.mocked(getNews).mockResolvedValue({ items: newsItems, nextCursor: null })

    const { rerender } = renderHook(() => useNews(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(getNews).toHaveBeenCalledTimes(1))

    rerender()

    await waitFor(() => {
      expect(getNews).toHaveBeenCalledTimes(1)
    })
  })

  it('keeps earlier news visible when the next page fails and then retries', async () => {
    const items = buildNewsItems(2)
    vi.mocked(getNews)
      .mockResolvedValueOnce({ items: items.slice(0, 1), nextCursor: 'next' })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ items: items.slice(1), nextCursor: null })
    const { result } = renderHook(() => useNews(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.more).toBeDefined())
    act(() => result.current.more?.load())
    await waitFor(() => expect(result.current.more?.failed).toBe(true))
    expect(result.current.items).toEqual(items.slice(0, 1))
    expect(result.current.error).toBeNull()
    act(() => result.current.more?.load())
    await waitFor(() => expect(result.current.items).toEqual(items))
    expect(getNews).toHaveBeenLastCalledWith('next')
    expect(result.current.more).toBeUndefined()
  })

  it('handles empty news list', async () => {
    vi.mocked(getNews).mockResolvedValue({ items: [], nextCursor: null })

    const { result } = renderHook(() => useNews(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.items).toEqual([])
    expect(result.current.error).toBeNull()
  })
})

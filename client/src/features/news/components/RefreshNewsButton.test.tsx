import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RefreshNewsButton } from './RefreshNewsButton'
import { apiPost } from '@lib/http'

vi.mock('@lib/http', () => ({ apiPost: vi.fn() }))

function startRefresh() {
  const cache = new QueryClient()
  const reload = vi.spyOn(cache, 'invalidateQueries')
  render(<QueryClientProvider client={cache}><RefreshNewsButton /></QueryClientProvider>)
  const button = screen.getByRole('button', { name: 'Actualizează sursele externe' })
  fireEvent.click(button)
  return { button, reload }
}

describe('RefreshNewsButton', () => {
  afterEach(() => vi.clearAllMocks())

  it('updates the editorial queue and reports imported drafts', async () => {
    vi.mocked(apiPost).mockResolvedValue({ ok: true, data: { checkedAt: new Date().toISOString(), imported: 2, failed: 0 } })
    const { button, reload } = startRefresh()
    expect(await screen.findByText(/Au intrat 2 materiale noi în revizia editorială/)).toBeInTheDocument()
    expect(button).toBeEnabled()
    expect(apiPost).toHaveBeenCalledWith('/api/news/refresh', {})
    expect(reload).toHaveBeenCalledWith({ queryKey: ['admin', 'news'] }, { throwOnError: true })
  })

  it('distinguishes a recent check and warns about unavailable sources', async () => {
    vi.mocked(apiPost).mockResolvedValue({ ok: true, data: { checkedAt: new Date().toISOString(), imported: 0, cached: true, failed: 1 } })
    startRefresh()
    expect(await screen.findByText(/Sursele au fost verificate.*nu se repetă importul.*Unele surse/)).toBeInTheDocument()
  })

  it('keeps the existing list on failure and lets the visitor retry', async () => {
    vi.mocked(apiPost).mockResolvedValue({ ok: false, error: { code: 'NEWS_FEEDS_UNAVAILABLE', message: 'Surse indisponibile.' } })
    const { button, reload } = startRefresh()
    expect(await screen.findByText('Surse indisponibile.')).toBeInTheDocument()
    expect(button).toBeEnabled()
    expect(reload).not.toHaveBeenCalled()
  })
})

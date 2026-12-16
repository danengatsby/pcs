import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { apiGetEnvelope } from '@lib/http'
import { SiteVisitsPage } from './SiteVisitsPage'

vi.mock('@lib/http', () => ({ apiGetEnvelope: vi.fn() }))

test('public totals remain visible and analytics sessions are not linked to applications', async () => {
  vi.mocked(apiGetEnvelope).mockResolvedValueOnce({
    ok: true,
    data: [{ id: '1', ipAddress: '192.0.2.1', pages: ['/'], lastVisitedAt: '2026-01-01T10:00:00Z' }],
    meta: { publicVisits: { today: 10, last15Days: 175, total: 345 } },
  })
  render(<QueryClientProvider client={new QueryClient()}><SiteVisitsPage /></QueryClientProvider>)
  const summary = within(screen.getByRole('region', { name: 'Accesări publice' }))
  expect(await summary.findByText('345')).toBeVisible()
  expect(summary.getByText('10')).toBeVisible()
  expect(summary.getByText('175')).toBeVisible()
  expect(screen.getByText('192.0.2.1')).toBeVisible()
  expect(screen.getByText(/nu sunt asociate cu un cont sau cu trimiterea unei cereri/i)).toBeVisible()
})

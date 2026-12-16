import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { apiGetEnvelope } from '@lib/http'
import { createWrapper } from '@test/testUtils'
import { PublicFinance } from './PublicFinance'

vi.mock('@lib/http', () => ({ apiGetEnvelope: vi.fn() }))

function show(enabled: boolean) {
  vi.mocked(apiGetEnvelope).mockResolvedValue({
    ok: true,
    data: [{ id: '1', year: 2026, type: 'income', amount: 125, source: 'Cotizații test' }],
    meta: { total: 1, governance: { enabled } },
  })
  render(<MemoryRouter><PublicFinance /></MemoryRouter>, { wrapper: createWrapper() })
}

it('hides amounts while publication is disabled', async () => {
  show(false)
  expect(await screen.findByText(/în așteptarea avizelor/)).toBeInTheDocument()
  expect(screen.queryByText(/Cotizații test/)).not.toBeInTheDocument()
})

it('displays published entries once the server enables the module', async () => {
  show(true)
  expect(await screen.findByText(/Cotizații test/)).toBeInTheDocument()
  expect(screen.getByText(/125,00/)).toBeInTheDocument()
})

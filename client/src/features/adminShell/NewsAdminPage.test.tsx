import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { apiGet, apiPost, apiPut } from '@lib/http'
import { createWrapper } from '@test/testUtils'
import { NewsAdminPage } from './NewsAdminPage'

vi.mock('@lib/http', () => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() }))

it('opens an existing draft in the editor and publishes it without duplicating it or dropping its media', async () => {
  const user = userEvent.setup()
  const draft = {
    id: 21, title: 'Comunicat de test', category: 'Comunicat', status: 'draft',
    summary: 'Rezumat de test', content: 'Text pentru verificare', tags: ['test'],
    media: [{ assetId: '51', kind: 'image', title: 'Imagine', alt: 'Imagine' }],
  }
  vi.mocked(apiGet).mockResolvedValue({ ok: true, data: [draft] })
  vi.mocked(apiPut).mockResolvedValue({ ok: true, data: { news: { ...draft, status: 'published' } } })
  render(<MemoryRouter><NewsAdminPage /></MemoryRouter>, { wrapper: createWrapper() })
  const edit = await screen.findByRole('button', { name: 'Editează ciorna' })
  vi.mocked(apiGet).mockResolvedValueOnce({ ok: true, data: draft })
  await user.click(edit)
  await screen.findByDisplayValue(draft.title)
  await user.click(screen.getByRole('button', { name: 'Publică știrea' }))
  await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/news/21', expect.objectContaining({
    title: draft.title, media: draft.media, status: 'published',
  }), { auth: true }))
  expect(apiPost).not.toHaveBeenCalled()
  expect(await screen.findByText('Știrea a fost publicată.')).toBeInTheDocument()
})

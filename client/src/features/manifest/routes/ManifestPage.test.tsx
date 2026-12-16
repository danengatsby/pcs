import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ManifestPage } from './ManifestPage'

describe('ManifestPage', () => {
  it('offers DOCX and PDF downloads for the manifest', () => {
    render(<MemoryRouter><ManifestPage /></MemoryRouter>)

    const docxLink = screen.getByRole('link', { name: 'Descarcă DOCX' })
    expect(docxLink).toHaveAttribute('href', '/downloads/Manifestul_PCS.docx?v=2026-12-11-titluri-compacte')
    expect(docxLink).toHaveAttribute('download')

    const pdfLink = screen.getByRole('link', { name: 'Descarcă PDF' })
    expect(pdfLink).toHaveAttribute('href', '/downloads/Manifestul_PCS.pdf?v=2026-12-11-titluri-compacte')
    expect(pdfLink).toHaveAttribute('download')
  })

  it('keeps the online manifest viewer', () => {
    render(<MemoryRouter><ManifestPage /></MemoryRouter>)

    expect(screen.getByTitle('Manifest PCS')).toHaveAttribute('src', '/manifest_pcs.html?v=2026-12-11-titluri-compacte')
  })
})

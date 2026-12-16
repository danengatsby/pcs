import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('presents the political program and clear membership actions', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'PARTIDUL CONSERVATOR AL SENIORILOR' })).toBeInTheDocument()
    expect(screen.getByText(/PCS apără pensia demnă, sănătatea accesibilă/)).toBeInTheDocument()
    const manifest = screen.getByRole('region', { name: 'Din Manifestul PCS' })
    expect(manifest).toHaveTextContent('O societate se judecă și după felul în care își respectă oamenii')
    expect(manifest).toHaveTextContent('PCS propune un contract de solidaritate între generații.')
    expect(screen.getByRole('heading', { name: 'Primele trei angajamente ale PCS' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Contact și audiențe' })).toHaveAttribute('href', '/contact')
    expect(screen.getByRole('link', { name: 'Știri și comunicate' })).toHaveAttribute('href', '/news')
    expect(screen.getByRole('link', { name: 'Citește programul' })).toHaveAttribute(
      'href', '/documente/program-politic',
    )
    expect(screen.getAllByRole('link', { name: 'Aderă la PCS' })[0]).toHaveAttribute('href', '/aderare')
    expect(screen.getByRole('link', { name: 'Contact în județul tău' })).toHaveAttribute(
      'href', '/contact#filiale',
    )
  })

  it('renders the PCS logo in the main hero', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('img', { name: 'Sigla PCS' })).toBeInTheDocument()
  })
})

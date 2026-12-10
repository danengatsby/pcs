import { describe, expect, it } from 'vitest'
import { resolveDocumentTitle } from './documentTitle'

const titles = { '/': 'PCS — Partidul Conservator al Seniorilor', '/contact': 'Contact și aderare la PCS | PCS' }

describe('resolveDocumentTitle', () => {
  it('folosește titlul exact al paginii, ignorând slash-ul final', () => {
    expect(resolveDocumentTitle('/contact/', titles)).toBe('Contact și aderare la PCS | PCS')
  })
  it('are titluri generice pentru știri și administrare', () => {
    expect(resolveDocumentTitle('/news/42', titles)).toBe('Știre PCS | PCS')
    expect(resolveDocumentTitle('/admin/members', titles)).toBe('Administrare | PCS')
  })
  it('revine la titlul site-ului pentru rute necunoscute', () => {
    expect(resolveDocumentTitle('/nu-exista', titles)).toBe(titles['/'])
  })
})

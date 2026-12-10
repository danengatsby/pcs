import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button, Input } from '@components'
import { apiGet, apiPost } from '@lib/http'

type NewsStatus = 'draft' | 'published'

type AdminNewsItem = {
  id: number
  title: string
  category: string
  status: string
  publishedAt: string
  sourceName: string
}

type NewsWritePayload = {
  title: string
  summary: string
  category: string
  content: string
  sourceName?: string
  sourceUrl?: string
  publishedAt: string
  status: NewsStatus
  tags: string[]
}

const emptyForm = {
  title: '',
  summary: '',
  category: 'Pensii',
  content: '',
  sourceName: '',
  sourceUrl: '',
  tags: '',
}

function parseTags(raw: string): string[] {
  return [...new Set(raw.split(',').map((tag) => tag.trim()).filter(Boolean))]
}

export function NewsAdminPage() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(emptyForm)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const newsQuery = useQuery({
    queryKey: ['admin', 'news'],
    queryFn: async () => {
      const response = await apiGet<AdminNewsItem[]>('/api/news/admin/list?limit=120', { auth: true })
      if (!response.ok) throw new Error(response.error.message)
      return response.data
    },
  })

  const createNews = useMutation({
    mutationFn: async (payload: NewsWritePayload) => {
      const response = await apiPost<{ news: AdminNewsItem }>('/api/news', payload, { auth: true })
      if (!response.ok) throw new Error(response.error.message)
      return response.data.news
    },
    onSuccess: async (item) => {
      setForm(emptyForm)
      setError('')
      setStatus(item.status === 'published' ? 'Știrea a fost publicată.' : 'Draftul a fost salvat.')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'news'] })
      await queryClient.invalidateQueries({ queryKey: ['news'] })
    },
    onError: (cause) => {
      setStatus('')
      setError(cause instanceof Error ? cause.message : 'Știrea nu a putut fi salvată.')
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const sourceName = form.sourceName.trim()
    const sourceUrl = form.sourceUrl.trim()
    if (Boolean(sourceName) !== Boolean(sourceUrl)) {
      setStatus('')
      setError('Completează împreună numele sursei și linkul sursei.')
      return
    }

    setStatus('')
    setError('')
    createNews.mutate({
      title: form.title.trim(),
      summary: form.summary.trim(),
      category: form.category.trim(),
      content: form.content.trim(),
      ...(sourceName ? { sourceName, sourceUrl } : {}),
      publishedAt: new Date().toISOString(),
      status: submitter?.value === 'draft' ? 'draft' : 'published',
      tags: parseTags(form.tags),
    })
  }

  function update<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
    setStatus('')
    setError('')
  }

  return (
    <section className="admin-register">
      <header>
        <div>
          <h1>Știri</h1>
          <p>Redactează materiale pentru site. Publicarea este înregistrată în auditul administrativ.</p>
        </div>
        <Link className="text-link" to="/news" target="_blank" rel="noreferrer">Vezi pagina publică ↗</Link>
      </header>

      <form className="card admin-workspace__panel" onSubmit={submit}>
        <Input label="Titlu" value={form.title} required minLength={3} maxLength={180} disabled={createNews.isPending} onChange={(event) => update('title', event.target.value)} />
        <Input label="Rezumat" value={form.summary} required minLength={10} maxLength={320} disabled={createNews.isPending} onChange={(event) => update('summary', event.target.value)} />
        <Input label="Categorie" value={form.category} required minLength={2} maxLength={80} disabled={createNews.isPending} onChange={(event) => update('category', event.target.value)} />
        <label className="field">
          <span>Conținut</span>
          <textarea value={form.content} required minLength={10} maxLength={20000} rows={12} disabled={createNews.isPending} onChange={(event) => update('content', event.target.value)} />
        </label>
        <div className="news-admin__grid">
          <Input label="Numele sursei" value={form.sourceName} maxLength={160} disabled={createNews.isPending} onChange={(event) => update('sourceName', event.target.value)} />
          <Input label="Linkul sursei" type="url" value={form.sourceUrl} maxLength={1000} disabled={createNews.isPending} onChange={(event) => update('sourceUrl', event.target.value)} />
        </div>
        <Input label="Etichete (separate prin virgulă)" value={form.tags} hint="Exemplu: pensii, pensionari, sprijin financiar" disabled={createNews.isPending} onChange={(event) => update('tags', event.target.value)} />
        <div className="admin-register__actions">
          <Button type="submit" name="status" value="draft" disabled={createNews.isPending} loading={createNews.isPending}>Salvează draft</Button>
          <Button type="submit" name="status" value="published" variant="primary" disabled={createNews.isPending} loading={createNews.isPending}>Publică știrea</Button>
        </div>
        {status && <p role="status">{status}</p>}
        {error && <p role="alert">{error}</p>}
      </form>

      <section className="card admin-workspace__panel" aria-labelledby="news-admin-list-title">
        <h2 id="news-admin-list-title">Materiale recente</h2>
        {newsQuery.isPending && <p role="status">Se încarcă materialele…</p>}
        {newsQuery.isError && <p role="alert">{newsQuery.error.message}</p>}
        {newsQuery.data?.length === 0 && <p>Nu există materiale în CMS.</p>}
        {newsQuery.data && newsQuery.data.length > 0 && (
          <ul className="news-admin__list">
            {newsQuery.data.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.category} · {item.status === 'published' ? 'Publicată' : item.status === 'draft' ? 'Draft' : 'Programată'}</small>
                </span>
                <Link to={`/news/${item.id}`} target="_blank" rel="noreferrer">Deschide ↗</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}

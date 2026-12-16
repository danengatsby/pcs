import { useState } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@features/auth/context'
import { apiDelete, apiGet, apiPost, type ApiResponse } from '@lib/http'
import './blog.css'

type Byline = { id: string; createdAt: string; alias: string }
type Post = Byline & { title: string; commentCount: number }
type Preview = Post & { excerpt: string; truncated: boolean }
type Page<T> = { items: T[]; next: string | null }
type Article = { post: Post & { body: string }; comments: Page<Byline & { body: string }> }

async function data<T>(response: Promise<ApiResponse<T>>) {
  const result = await response
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}

const dateFormat = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'long', timeStyle: 'short' })

function BylineText({ item }: { item: Byline }) {
  return (
    <div className="blog-byline">
      <strong>Cititor {item.alias}</strong>
      <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
    </div>
  )
}

function Publish({ postId }: { postId?: string }) {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const cache = useQueryClient()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const limit = postId ? 2000 : 20000
  const author = useAuthor()
  const publish = useMutation({
    mutationFn: () => data(apiPost<{ id: string }>(
      postId ? `/api/blog/${postId}/comments` : '/api/blog',
      postId ? { body } : { title, body },
      { auth: true },
    )),
    onSuccess: async ({ id }) => {
      setBody('')
      setTitle('')
      setOpen(false)
      await cache.invalidateQueries({ queryKey: ['blog'] })
      if (!postId) navigate(`/blog/${id}`)
    },
  })

  if (loading) return null
  if (!user) {
    const path = postId ? `/blog/${postId}` : '/blog'
    return (
      <div className="blog-invite">
        <p>{postId ? 'Intră în cont pentru a comenta.' : 'Pentru a publica articole și comentarii ai nevoie de un cont PCS.'}</p>
        <Link className="btn primary" to={`/auth/signin?returnTo=${encodeURIComponent(path)}`}>Intră în cont</Link>
      </div>
    )
  }
  if (author.isError) return <p role="alert">{author.error.message}</p>
  if (!postId && !open) {
    return <button type="button" className="btn primary" onClick={() => setOpen(true)}>Scrie un articol</button>
  }
  return (
    <form className="blog-editor" onSubmit={(event) => {
      event.preventDefault()
      if (!publish.isPending) publish.mutate()
    }}>
      {!postId && <label>Titlul articolului
        <input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>}
      <label>{postId ? 'Adaugă un comentariu' : 'Textul articolului'}
        <textarea required rows={postId ? 3 : 10} maxLength={limit} value={body}
          onChange={(event) => setBody(event.target.value)} />
      </label>
      <div className="blog-info">
        <span>Textul va fi public sub {author.data?.alias ? `pseudonimul Cititor ${author.data.alias}` : 'un pseudonim generat automat'}. Evită datele personale.</span>
        <span>{body.length} / {limit}</span>
      </div>
      {publish.isError && <p role="alert">{publish.error.message}</p>}
      <div className="blog-actions">
        <button className="btn primary" type="submit"
          disabled={publish.isPending || !body.trim() || (!postId && !title.trim())}>
          {publish.isPending ? 'Se publică…' : postId ? 'Publică comentariul' : 'Publică articolul'}
        </button>
        {!postId && <button className="btn" type="button" disabled={publish.isPending}
          onClick={() => setOpen(false)}>Închide</button>}
      </div>
    </form>
  )
}

function useAuthor() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['blog', 'author', user?.id],
    enabled: !!user,
    queryFn: () => data(apiGet<{ alias: string | null }>('/api/blog/me/author', { auth: true })),
  })
}

function Remove({ postId, commentId }: { postId: string; commentId?: string }) {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const remove = useMutation({
    mutationFn: () => data(apiDelete(
      `/api/blog/${postId}` + (commentId ? `/comments/${commentId}` : ''), undefined, { auth: true },
    )),
    onSuccess: () => {
      if (!commentId) {
        navigate('/blog', { replace: true })
        cache.removeQueries({ queryKey: ['blog', 'post', postId] })
      }
      void cache.invalidateQueries({ queryKey: ['blog'] })
    },
  })
  return (
    <div>
      <button className="blog-remove" type="button" disabled={remove.isPending} onClick={() => {
        if (window.confirm(commentId ? 'Ștergi comentariul?' : 'Ștergi articolul și toate comentariile la acesta?')) remove.mutate()
      }}>{commentId ? 'Șterge comentariul' : 'Șterge articolul'}</button>
      {remove.isError && <p role="alert">{remove.error.message}</p>}
    </div>
  )
}

function more(before: string | null) {
  return before ? `?before=${before}` : ''
}

function Feed() {
  const { user } = useAuth()
  const feed = useInfiniteQuery({
    queryKey: ['blog', 'feed'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => data(apiGet<Page<Preview>>('/api/blog' + more(pageParam))),
    getNextPageParam: page => page.next,
    staleTime: 0,
  })
  const posts = feed.data?.pages.flatMap(page => page.items)
  return (
    <>
      <header className="blog-intro">
        <span className="hero-kicker">Comunitatea PCS</span>
        <h1>Blog</h1>
        <p>Ghiduri practice și experiențe din comunitate. Opiniile cititorilor aparțin autorilor.</p>
        <Publish key={user?.id} />
      </header>
      {feed.isPending && <p role="status">Se încarcă articolele…</p>}
      {feed.isError && <p role="alert">{feed.error.message}</p>}
      <article className="blog-article" id="centre-de-zi">
        <div className="blog-byline"><strong>Ghid PCS</strong><time dateTime="2026-12-13">13 decembrie 2026</time></div>
        <h2><Link to="/blog#centre-de-zi">Cum afli dacă un centru de zi este accesibil în localitatea ta?</Link></h2>
        <p>Un centru poate fi aproape pe hartă, dar greu de folosit. Dacă autobuzul de întoarcere pleacă
          înainte de terminarea activităților, chiar și un program gratuit poate deveni inaccesibil.</p>
        <p>Înainte de o vizită, verifică trei lucruri cu administratorul centrului sau cu primăria.</p>
        <ol>
          <li><strong>Drumul.</strong> Unde este cea mai apropiată stație? Intrarea are trepte sau rampă?</li>
          <li><strong>Programul.</strong> În ce zile se țin activitățile și când există locuri disponibile?</li>
          <li><strong>Accesul.</strong> Ce condiții de înscriere există, ce costuri apar și cine răspunde la întrebări?</li>
        </ol>
        <p>Notează data verificării și sursa publică. Dacă observi o problemă, descrie serviciul și soluția propusă.
          Evită numele beneficiarilor și orice detaliu medical.</p>
        <p>Ținta de 200 de centre de zi până în 2030 din <Link to="/manifest">Manifestul PCS</Link> este un obiectiv propus.
          Disponibilitatea serviciilor se verifică local.</p>
        <Link to="/mobilizare#propunere">Pregătește o observație despre localitatea ta →</Link>
      </article>
      {posts && posts.length > 0 && <h2>Articolele cititorilor</h2>}
      {posts?.map(post => (
        <article className="blog-preview" key={post.id}>
          <BylineText item={post} />
          <h2><Link to={`/blog/${post.id}`}>{post.title}</Link></h2>
          <p>{post.excerpt}{post.truncated && '…'}</p>
          <div className="blog-info">
            <Link to={`/blog/${post.id}`}>Citește articolul <span aria-hidden="true">→</span></Link>
            <span>{post.commentCount} {post.commentCount === 1 ? 'comentariu' : 'comentarii'}</span>
          </div>
        </article>
      ))}
      {feed.hasNextPage && <button className="btn" disabled={feed.isFetchingNextPage}
        onClick={() => void feed.fetchNextPage()}>Mai multe articole</button>}
    </>
  )
}

function Discussion({ id }: { id: string }) {
  const { user } = useAuth()
  const author = useAuthor()
  const article = useInfiniteQuery({
    queryKey: ['blog', 'post', id],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => data(apiGet<Article>(`/api/blog/${encodeURIComponent(id)}` + more(pageParam))),
    getNextPageParam: page => page.comments.next,
    staleTime: 0,
  })
  const post = article.data?.pages[0]?.post
  return (
    <>
      <Link to="/blog">← Toate articolele</Link>
      {article.isPending && <p role="status">Se încarcă articolul…</p>}
      {article.isError && <p role="alert">{article.error.message}</p>}
      {post && <>
        <article className="blog-article">
          <h1>{post.title}</h1>
          <BylineText item={post} />
          <p className="blog-text">{post.body}</p>
          {user && author.data?.alias === post.alias && <Remove postId={id} />}
        </article>
        <section className="blog-discussion" aria-label="Comentarii">
          <h2>Comentarii ({post.commentCount})</h2>
          <Publish key={user?.id} postId={id} />
          {article.data?.pages.flatMap(page => page.comments.items).map(comment => (
            <article key={comment.id} className="blog-comment">
              <BylineText item={comment} />
              <p className="blog-text">{comment.body}</p>
              {user && author.data?.alias === comment.alias && <Remove postId={id} commentId={comment.id} />}
            </article>
          ))}
          {article.hasNextPage && <button className="btn" disabled={article.isFetchingNextPage}
            onClick={() => void article.fetchNextPage()}>Mai multe comentarii</button>}
        </section>
      </>}
    </>
  )
}

export function BlogPage() {
  const { id } = useParams()
  return (
    <div className="blog-page">
      {!id ? <Feed /> : /^[1-9]\d{0,18}$/.test(id) ? <Discussion key={id} id={id} /> :
        <p>Articol indisponibil. <Link to="/blog">Toate articolele</Link></p>}
    </div>
  )
}

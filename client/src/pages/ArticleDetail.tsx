import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { menu } from '../data/menu.ts'
import { newsArticlePath, newsTopicPath, routes } from '../routing/routes.ts'
import CategoryStates from '../components/category/CategoryStates.tsx'
import { useAPI } from '../hooks/useAPI.ts'
import { useArticleContent } from '../hooks/useArticleContent.ts'
import { newsWithContentPath, normalizeArticles } from '../services/articleDataService.ts'
import { useAppDispatch, useAppSelector } from '../store/hooks.ts'
import { countArticleView, selectNewsViews, sortPopularNews } from '../store/slice/NewsSlice.ts'

type ReaderComment = { id: string; author: string; text: string; time: string }

export default function ArticleDetail() {
    const { id } = useParams()
    const { key } = useLocation()
    const dispatch = useAppDispatch()
    const views = useAppSelector(selectNewsViews)
    const { status, data, error, retry } = useAPI(newsWithContentPath, normalizeArticles)
    const articles = data ?? []
    const article = articles.find((item) => String(item.id) === id)
    const articleId = article?.id
    const feedSlug = menu.find((item) => item.title === article?.zone)?.href.replace(/^\/+/, '') || 'home'
    const hasCachedContent = article?.contentSource === 'article-page'
    const articleBody = useArticleContent(
        hasCachedContent || articleId === undefined ? undefined : String(articleId),
        hasCachedContent ? undefined : article?.sourceUrl,
        feedSlug,
    )
    const countedEntry = useRef<string | null>(null)
    const [largeText, setLargeText] = useState(false)
    const [saved, setSaved] = useState(false)
    const [comments, setComments] = useState<ReaderComment[]>([])
    const [commentError, setCommentError] = useState('')

    useEffect(() => {
        if (articleId === undefined || countedEntry.current === key) return
        countedEntry.current = key
        dispatch(countArticleView(articleId))
    }, [articleId, dispatch, key])

    useEffect(() => {
        if (!article) return
        const prev = document.title
        document.title = `${article.title} - Tuổi Trẻ Online`
        return () => { document.title = prev }
    }, [article])

    if (status !== 'ready') {
        return (
            <div className="container news-collection">
                <CategoryStates status={status} error={error} onRetry={retry} />
            </div>
        )
    }

    if (!article) {
        return (
            <div className="container news-collection">
                <h1>Bài viết không tồn tại</h1>
                <Link to={routes.home}>← Về trang chủ</Link>
            </div>
        )
    }

    const zoneHref = menu.find((item) => item.title === article.zone)?.href
    const related = articles
        .filter((item) => item.id !== article.id && (item.zone === article.zone || item.topics?.some((t) => article.topics?.includes(t))))
        .slice(0, 3)
    const popular = sortPopularNews(articles, views).filter((item) => item.id !== article.id).slice(0, 5)

    function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = event.currentTarget
        const formData = new FormData(form)
        const author = String(formData.get('author') || '').trim() || 'Bạn đọc'
        const text = String(formData.get('text') || '').trim()
        if (!text) {
            setCommentError('Vui lòng nhập nội dung bình luận.')
            return
        }
        setCommentError('')
        setComments((prev) => [{ id: String(Date.now()), author, text, time: 'Vừa xong' }, ...prev])
        form.reset()
    }

    return (
        <div className="container article-detail-layout">
            <article className="home-article">
                <nav className="article-breadcrumb" aria-label="Đường dẫn trang">
                    <Link to={routes.home}>Trang chủ</Link>
                    <span>/</span>
                    {zoneHref ? <Link to={zoneHref}>{article.zone}</Link> : <span>{article.zone}</span>}
                </nav>

                <header>
                    <h1>{article.title}</h1>
                    <div className="article-toolbar">
                        <div>
                            <time dateTime={article.publishedAt}>{article.time}</time>
                        </div>
                        <div className="article-toolbar__actions">
                            <button type="button" aria-pressed={largeText} onClick={() => setLargeText((v) => !v)}>
                                {largeText ? 'Cỡ chữ mặc định' : 'Cỡ chữ lớn (A+)'}
                            </button>
                            <button type="button" aria-pressed={saved} onClick={() => setSaved((v) => !v)}>
                                {saved ? 'Đã lưu bài' : 'Lưu bài'}
                            </button>
                        </div>
                    </div>
                </header>

                {article.sapo && <p className="home-article__summary">{article.sapo}</p>}

                {article.image && (
                    <figure className="home-article__figure">
                        <img src={article.image} alt={article.title} referrerPolicy="no-referrer" />
                        <figcaption>{article.title}</figcaption>
                    </figure>
                )}

                <div className={`home-article__body${largeText ? ' home-article__body--large' : ''}`}>
                    {(hasCachedContent ? article.content ?? [] : articleBody.content).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                    {articleBody.status === 'loading' && <p role="status">Đang tải nội dung bài viết…</p>}
                    {articleBody.status === 'error' && <p role="alert">Chưa tải được toàn văn. <button type="button" onClick={articleBody.retry}>Thử lại</button></p>}
                    <p className="home-article__author">TUỔI TRẺ ONLINE</p>
                </div>
                {article.sourceUrl && <p className="rss-source-note"><a href={article.sourceUrl} target="_blank" rel="noreferrer">Đọc bài gốc trên Tuổi Trẻ ↗</a></p>}

                {article.topics && article.topics.length > 0 && (
                    <ul className="list-tag">
                        {article.topics.map((topic) => (
                            <li key={topic}><Link to={newsTopicPath(topic)} className="item">{topic}</Link></li>
                        ))}
                    </ul>
                )}

                <section className="article-comments" aria-labelledby="article-comments-title">
                    <h2 id="article-comments-title">Bình luận ({comments.length})</h2>
                    <form className="article-comments__form" onSubmit={handleCommentSubmit} noValidate>
                        <input name="author" type="text" placeholder="Họ tên của bạn (không bắt buộc)" maxLength={50} />
                        <textarea name="text" rows={3} placeholder="Ý kiến của bạn về bài viết..." maxLength={800} />
                        {commentError && <p className="community-error" role="alert">{commentError}</p>}
                        <button type="submit">Gửi bình luận</button>
                    </form>
                    {comments.length > 0 && (
                        <ul className="article-comments__list">
                            {comments.map((c) => (
                                <li key={c.id}>
                                    <strong>{c.author}</strong>
                                    <span>{c.time}</span>
                                    <p>{c.text}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {related.length > 0 && (
                    <section className="home-article__related" aria-labelledby="home-related-title">
                        <h2 id="home-related-title">Tin liên quan</h2>
                        <div className="home-article__related-grid">
                            {related.map((item) => (
                                <article key={item.id} className="home-article__related-card">
                                    <Link to={newsArticlePath(item.id)}>
                                        <img src={item.image} alt={item.title} loading="lazy" referrerPolicy="no-referrer" />
                                        <span>{item.title}</span>
                                    </Link>
                                </article>
                            ))}
                        </div>
                    </section>
                )}
            </article>

            <aside className="article-detail-sidebar" aria-label="Tin đọc nhiều">
                {popular.length > 0 && (
                    <div className="mn-side-widget">
                        <h2 className="tt-section-heading"><Link to={routes.popular}>Đọc nhiều</Link></h2>
                        <ol className="mn-popular-list">
                            {popular.map((item, idx) => (
                                <li key={item.id}>
                                    <span className="mn-popular-rank">{idx + 1}</span>
                                    <Link to={newsArticlePath(item.id)}>{item.title}</Link>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}

                <div className="mn-side-widget">
                    <h2 className="tt-section-heading"><Link to={routes.latest}>Tin mới nhất</Link></h2>
                    <ul className="mn-compact-links">
                        {articles.slice(0, 5).map((item) => (
                            <li key={item.id}>
                                <Link to={newsArticlePath(item.id)}>{item.title}</Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </aside>
        </div>
    )
}

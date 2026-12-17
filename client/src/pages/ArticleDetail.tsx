import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useParams, useRouteLoaderData } from 'react-router-dom'
import { sectionLinks } from '../data/menu.ts'
import type { Article } from '../types/Article.ts'
import NewsLoadError from '../components/NewsLoadError.tsx'
import ArticleBookmarkButton from '../components/ArticleBookmarkButton.tsx'
import ArticleComments from '../components/ArticleComments.tsx'
import { newsArticlePath, newsTopicPath, routes } from '../routing/routes.ts'
import { fetchArticleById } from '../services/newsDataService.ts'
import { useAppDispatch, useAppSelector } from '../store/hooks.ts'
import { countArticleView, selectNewsArticles, selectLatestNews, selectPopularNews, selectNewsViews } from '../store/slice/NewsSlice.ts'

type RetainedState = {
    id: string
    attempt: number
    status: 'found' | 'not-found' | 'error'
    article: Article | null
    error?: string
}

export default function ArticleDetail() {
    const rootData = useRouteLoaderData('root') as { newsError?: string } | undefined
    const newsError = rootData?.newsError ?? ''
    const { id } = useParams()
    const { key } = useLocation()
    const dispatch = useAppDispatch()
    const articles = useAppSelector(selectNewsArticles)
    const storeArticle = articles.find(item => String(item.id) === id)
    const [retryCount, setRetryCount] = useState(0)
    const [retained, setRetained] = useState<RetainedState | null>(null)
    useEffect(() => {
        if (storeArticle || !id) return
        const controller = new AbortController()
        fetchArticleById(id, controller.signal)
            .then((found) => {
                if (!controller.signal.aborted) {
                    setRetained({ id, attempt: retryCount, status: found ? 'found' : 'not-found', article: found })
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setRetained({
                        id,
                        attempt: retryCount,
                        status: 'error',
                        article: null,
                        error: err instanceof Error ? err.message : 'Không thể tải thông tin bài viết.',
                    })
                }
            })
        return () => controller.abort()
    }, [id, retryCount, storeArticle])
    const currentRetained = retained && retained.id === id && retained.attempt === retryCount ? retained : null
    const article = storeArticle ?? (currentRetained?.status === 'found' ? currentRetained.article ?? undefined : undefined)
    const loadingRetained = !storeArticle && Boolean(id) && !currentRetained
    const articleId = article?.id
    useEffect(() => {
        if (loadingRetained) return
        const previous = document.title
        document.title = article
            ? `${article.title} | ${article.zone}`
            : currentRetained?.status === 'error'
                ? 'Không thể tải bài viết'
                : !articles.length && newsError && currentRetained?.status !== 'not-found'
                    ? 'Không thể tải tin tức'
                    : 'Bài viết không tồn tại'
        return () => { document.title = previous }
    }, [article, articles.length, currentRetained?.status, loadingRetained, newsError])
    const countedEntry = useRef<string | null>(null)

    useEffect(() => {
        if (articleId === undefined || countedEntry.current === key) return
        countedEntry.current = key
        dispatch(countArticleView(articleId))
    }, [articleId, dispatch, key])

    if (loadingRetained) return <div className="container news-collection"><p role="status">Đang tải thông tin bài viết…</p></div>
    if (article) {
        if (article.canonicalPath) return <Navigate replace to={article.canonicalPath} />
        return <NewsReader key={article.id} article={article} />
    }
    if (currentRetained?.status === 'error') {
        return (
            <div className="container news-collection" role="alert">
                <h1>Không thể tải bài viết</h1>
                <p>{currentRetained.error || 'Đã xảy ra lỗi khi tải thông tin bài viết.'}</p>
                <button type="button" onClick={() => setRetryCount(value => value + 1)}>Thử lại</button>
                {' '}
                <Link to={routes.home}>Về trang chủ</Link>
            </div>
        )
    }
    if (!articles.length && newsError && currentRetained?.status !== 'not-found') return <NewsLoadError />
    return <div className="container news-collection">
        <h1>Bài viết không tồn tại</h1>
        <Link to={routes.home}>Về trang chủ</Link>
    </div>
}

function articlePath(item: Article) {
    return item.canonicalPath ?? newsArticlePath(item.id)
}

function NewsReader({ article }: { article: Article }) {
    const [largeText, setLargeText] = useState(false)
    const [failedImage, setFailedImage] = useState<string>()
    const zone = sectionLinks.find(item => item.title === article.zone)
    const latest = useAppSelector(selectLatestNews)
    const ranked = useAppSelector(selectPopularNews)
    const views = useAppSelector(selectNewsViews)
    const sameTopic = (item: Article) => item.topics?.some(topic => article.topics?.includes(topic))
    const currentPath = articlePath(article)
    const aliasKeys = article.canonicalPath ? [newsArticlePath(article.id)] : []
    const used = new Set([currentPath])
    function pick(items: Article[], limit: number) {
        const selected: Article[] = []
        for (const item of items) {
            const path = articlePath(item)
            if (used.has(path)) continue
            used.add(path)
            selected.push(item)
            if (selected.length === limit) break
        }
        return selected
    }
    const related = pick([...latest.filter(sameTopic), ...latest.filter(item => zone && item.zone === article.zone)], 3)
    const popular = pick(ranked.filter(item => views[item.id] > 0), 5)
    const recent = pick(latest, 5)

    return (
        <div className="container article-detail-layout">
            <article className="home-article">
                <nav className="article-breadcrumb" aria-label="Đường dẫn trang">
                    <Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span>
                    {zone ? <Link to={zone.href}>{article.zone}</Link> : <span>{article.zone}</span>}
                </nav>
                <header>
                    <h1>{article.title}</h1>
                    <div className="article-toolbar">
                        <time dateTime={article.publishedAt}>{article.time}</time>
                        <p className="home-article__note">{article.sourceUrl ? 'Tóm tắt từ RSS công khai' : 'Nội dung minh họa'}</p>
                        <div className="article-toolbar__actions">
                            <button type="button" aria-pressed={largeText} onClick={() => setLargeText(value => !value)}>
                                A+ Cỡ chữ lớn
                            </button>
                            <ArticleBookmarkButton
                                articleKey={currentPath}
                                aliasKeys={aliasKeys}
                                title={article.title}
                                zone={article.zone}
                                summary={article.sapo}
                            />
                        </div>
                    </div>
                </header>
                {article.sapo && <p className="home-article__summary">{article.sapo}</p>}
                {article.image && (failedImage === article.image ? <p>Ảnh minh họa chưa sẵn sàng.</p> : <img src={article.image} alt={article.title} referrerPolicy="no-referrer" onError={() => setFailedImage(article.image)} />)}
                <div className={largeText ? 'home-article__body home-article__body--large' : 'home-article__body'}>
                    {article.content?.length
                        ? article.content.map((paragraph, index) => <p key={index}>{paragraph}</p>)
                        : article.sourceUrl
                            ? <p>Hiển thị tiêu đề và tóm tắt từ nguồn RSS công khai của Tuổi Trẻ Online. Vui lòng đọc toàn văn tại trang bài gốc.</p>
                            : <p>Chưa có nội dung chi tiết.</p>}
                </div>
                {article.sourceUrl && (
                    <p className="rss-source-note">
                        <a href={article.sourceUrl} target="_blank" rel="noopener noreferrer">Đọc bài gốc trên Tuổi Trẻ ↗</a>
                    </p>
                )}
                {article.topics && article.topics.length > 0 && <ul className="list-tag">
                    {article.topics.map(topic => <li key={topic}><Link to={newsTopicPath(topic)} className="item">{topic}</Link></li>)}
                </ul>}
                <Link to={routes.home} className="home-article__back">← Về trang chủ</Link>
                <ArticleComments key={currentPath} articleKey={currentPath} aliasKeys={aliasKeys} />
                {related.length > 0 && <section className="home-article__related" aria-labelledby="home-related-title">
                    <h2 id="home-related-title">Bài liên quan</h2>
                    <ul className="home-article__related-grid">
                        {related.map(item => <li className="home-article__related-card" key={item.id}>
                            <Link to={articlePath(item)}>{item.title}</Link>
                        </li>)}
                    </ul>
                </section>}
            </article>
            <aside className="article-detail-sidebar" aria-label="Tin khác">
                {popular.length > 0 && <section className="mn-side-widget">
                    <h2 className="tt-section-heading"><Link to={routes.popular}>Đọc nhiều trên trình duyệt này</Link></h2>
                    <ol className="mn-popular-list">
                        {popular.map((item, index) => <li key={item.id}>
                            <span className="mn-popular-rank">{index + 1}</span>
                            <Link to={articlePath(item)}>{item.title}</Link>
                        </li>)}
                    </ol>
                </section>}
                {recent.length > 0 && <section className="mn-side-widget">
                    <h2 className="tt-section-heading"><Link to={routes.latest}>Tin mới nhất</Link></h2>
                    <ul className="mn-compact-links">
                        {recent.map(item => <li key={item.id}><Link to={articlePath(item)}>{item.title}</Link></li>)}
                    </ul>
                </section>}
            </aside>
        </div>
    )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { menu } from '../data/menu.ts'
import { newsArticlePath } from '../routing/routes.ts'
import type { Article } from '../types/Article.ts'

interface Props {
    article: Article
    showSapo?: boolean
    priority?: boolean
    viewCount?: number
    badge?: string
}

export default function ArticleCard({ article, showSapo = true, priority = false, viewCount, badge }: Props) {
    const url = article.canonicalPath ?? newsArticlePath(article.id)
    const zoneHref = menu.find((m) => m.title === article.zone)?.href
    const [failedSrc, setFailedSrc] = useState('')
    const hasImage = Boolean(article.image && failedSrc !== article.image)

    return (
        <article className="box-category-item">
            {hasImage && (
                <Link to={url} className="box-category-link-with-avatar img-resize">
                    <img
                        src={article.image}
                        alt={article.title}
                        loading={priority ? 'eager' : 'lazy'}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedSrc(article.image)}
                    />
                </Link>
            )}
            <div className="box-category-content">
                <h3 className="box-category-title-text">
                    {badge && <span className="tt-badge">{badge}</span>}
                    <Link to={url} className="box-category-link-title">{article.title}</Link>
                </h3>
                <div className="box-category-meta">
                    {zoneHref
                        ? <Link to={zoneHref} className="box-category-category">{article.zone}</Link>
                        : <span className="box-category-category">{article.zone}</span>}
                    <time className="box-category-time" dateTime={article.publishedAt}>{article.time}</time>
                    {viewCount !== undefined && <span className="box-category-time news-views">{viewCount} lượt xem</span>}
                </div>
                {showSapo && article.sapo && <p className="box-category-sapo">{article.sapo}</p>}
            </div>
        </article>
    )
}

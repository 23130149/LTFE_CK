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

const FALLBACK_IMAGE = '/images/education/classroom.jpg'

export default function ArticleCard({ article, showSapo = true, priority = false, viewCount, badge }: Props) {
    const url = newsArticlePath(article.id)
    const zoneHref = menu.find((m) => m.title === article.zone)?.href
    const [imgSrc, setImgSrc] = useState(article.image || FALLBACK_IMAGE)

    return (
        <article className="box-category-item">
            <Link to={url} className="box-category-link-with-avatar img-resize">
                <img
                    src={imgSrc}
                    alt={article.title}
                    loading={priority ? 'eager' : 'lazy'}
                    referrerPolicy="no-referrer"
                    onError={() => {
                        if (imgSrc !== FALLBACK_IMAGE) setImgSrc(FALLBACK_IMAGE)
                    }}
                />
            </Link>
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
                {showSapo && <p className="box-category-sapo">{article.sapo}</p>}
            </div>
        </article>
    )
}

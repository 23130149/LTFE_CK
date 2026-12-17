import { useState } from 'react'
import { Link } from 'react-router-dom'
import ArticleCard from './ArticleCard.tsx'
import type { Article } from '../types/Article.ts'
import { newsArticlePath } from '../routing/routes.ts'

interface Props {
    articles: Article[]
    sideList: Article[]
    recommended?: Article
}

const dayFormat = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric',
})

export default function HomeFocus({ articles, sideList, recommended }: Props) {
    const [today] = useState(() => dayFormat.format(new Date()))
    const [lead, ...subFeatures] = articles
    const [spotlight, ...headlines] = sideList

    return (
        <section className="section__home-focus">
            <div className={`container section__hf-flex${recommended ? ' section__hf-flex--with-recommendation' : ''}`}>
                <aside className="section__hf-list" aria-label="Tin đáng chú ý">
                    <div className="hf-utility-row">
                        <p className="time-d">{today}</p>
                    </div>

                    {spotlight && (
                        <div className="hf-spotlight">
                            <span className="hf-spotlight__label">GÓC NHÌN</span>
                            <Link to={spotlight.canonicalPath ?? newsArticlePath(spotlight.id)} className="hf-spotlight__link">
                                <span className="hf-spotlight__avatar" aria-hidden="true">TT</span>
                                <span className="hf-spotlight__title">{spotlight.title}</span>
                            </Link>
                        </div>
                    )}

                    {headlines.map((a) => (
                        <div key={a.id} className="box-category-item side-item">
                            <Link to={a.canonicalPath ?? newsArticlePath(a.id)} className="box-category-link-title">{a.title}</Link>
                        </div>
                    ))}
                </aside>

                <div className="section__hf-main">
                    {lead && (
                        <div className="focus-big">
                            <ArticleCard article={lead} showSapo priority />
                        </div>
                    )}
                    <div className="focus-grid">
                        {subFeatures.map((a) => (
                            <div key={a.id} className="focus-sub-item">
                                <ArticleCard
                                    article={a}
                                    showSapo={false}
                                />
                            </div>
                        ))}
                    </div>
                </div>

                {recommended && (
                    <aside className="section__hf-sub" aria-labelledby="home-recommendation-heading">
                        <div className="hf-side-box">
                            <h2 id="home-recommendation-heading" className="tt-section-heading">Đáng đọc</h2>
                            <ArticleCard article={recommended} />
                        </div>
                    </aside>
                )}
            </div>
        </section>
    )
}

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
                        <p className="hf-weather" title="Thời tiết TP. Hồ Chí Minh">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <circle cx="12" cy="12" r="4" />
                                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                            </svg>
                            <span>TP.HCM · 26°-34°C</span>
                        </p>
                    </div>

                    {spotlight && (
                        <div className="hf-spotlight">
                            <span className="hf-spotlight__label">GÓC NHÌN</span>
                            <Link to={newsArticlePath(spotlight.id)} className="hf-spotlight__link">
                                <span className="hf-spotlight__avatar" aria-hidden="true">TT</span>
                                <span className="hf-spotlight__title">{spotlight.title}</span>
                            </Link>
                        </div>
                    )}

                    {headlines.map((a) => (
                        <div key={a.id} className="box-category-item side-item">
                            <Link to={newsArticlePath(a.id)} className="box-category-link-title">{a.title}</Link>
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
                        {subFeatures.map((a, i) => (
                            <div key={a.id} className="focus-sub-item">
                                <ArticleCard
                                    article={a}
                                    showSapo={false}
                                    badge={i === 1 ? 'NÓNG' : i === 2 ? 'Phân tích' : undefined}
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
                        <div className="hf-market-box" aria-label="Thông tin thị trường tham khảo">
                            <div className="hf-market-box__head">
                                <h3>Thị trường</h3>
                                <span>Cập nhật</span>
                            </div>
                            <ul>
                                <li><span>Giá vàng SJC</span><strong>84,20 - 86,70 tr</strong></li>
                                <li><span>USD / VND</span><strong>25.180 - 25.490</strong></li>
                                <li><span>VN-Index</span><strong className="is-up">1.276,40 (+0,4%)</strong></li>
                            </ul>
                        </div>
                    </aside>
                )}
            </div>
        </section>
    )
}

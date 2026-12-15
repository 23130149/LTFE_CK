import { usePageTitle } from '../hooks/usePageTitle.ts'
import { Link, useRouteLoaderData } from 'react-router-dom'
import { useAppSelector } from '../store/hooks.ts'
import HomeFocus from '../components/HomeFocus.tsx'
import HomeEditorialSections from '../components/HomeEditorialSections.tsx'
import HotTags from '../components/HotTags.tsx'
import NewsLoadError from '../components/NewsLoadError.tsx'
import NewsList from '../components/NewsList.tsx'
import { newsArticlePath, routes } from '../routing/routes.ts'
import { selectGuides, selectNewsArticles, selectPopularNews } from '../store/slice/NewsSlice.ts'

export default function Home() {
    const { newsError } = useRouteLoaderData('root') as { newsError: string }
    usePageTitle(newsError ? 'Không thể tải tin | Trang chủ' : 'Trang chủ | Tin tức và cộng đồng độc lập')
    const news = useAppSelector(selectNewsArticles)
    const popular = useAppSelector(selectPopularNews)
    const otherNews = news.slice(9)
    const recommended = otherNews.find((article) => article.guide) ?? otherNews[0]
    const feedNews = otherNews.filter((article) => article.id !== recommended?.id)
    const guideBoxNews = useAppSelector(selectGuides).slice(0, 3)

    return (
        <>
            {!news.length && <NewsLoadError />}
            <HomeFocus articles={news.slice(0, 4)} sideList={news.slice(4, 10)} recommended={recommended} />
            <HotTags />
            <HomeEditorialSections />
            <NewsList
                    articles={feedNews}
                    sidebar={
                        <>
                            {popular.length > 0 && (
                                <div className="mn-side-widget">
                                    <h2 id="popular-heading" className="tt-section-heading"><Link to={routes.popular}>Xem nhiều</Link></h2>
                                    <ol className="mn-popular-list">
                                        {popular.slice(0, 6).map((article, idx) => (
                                            <li key={article.id}>
                                                <span className="mn-popular-rank">{idx + 1}</span>
                                                <Link to={newsArticlePath(article.id)}>{article.title}</Link>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            )}

                            <div className="mn-side-widget">
                                <h2 className="tt-section-heading"><Link to={routes.video}>Video &amp; Zoom</Link></h2>
                                <Link to={routes.video} className="mn-video-teaser">
                                    <div className="mn-video-teaser__thumb">
                                        <img src="/images/education/reading.jpg" alt="Khám phá không gian đọc sách TP.HCM" loading="lazy" />
                                        <span className="mn-play-badge" aria-hidden="true">▶ Video</span>
                                    </div>
                                    <p>Chuyển động TP.HCM: Những không gian đọc sách truyền cảm hứng</p>
                                </Link>
                            </div>

                            {guideBoxNews.length > 0 && (
                                <div className="mn-side-widget">
                                    <h2 className="tt-section-heading"><Link to={routes.guides}>Cần biết</Link></h2>
                                    <ul className="mn-compact-links">
                                        {guideBoxNews.map((item) => (
                                            <li key={item.id}>
                                                <Link to={newsArticlePath(item.id)}>{item.title}</Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </>
                    }
                />
        </>
    )
}

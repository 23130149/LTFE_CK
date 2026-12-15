import { Link } from 'react-router-dom'
import { useAppSelector } from '../store/hooks.ts'
import HomeFocus from '../components/HomeFocus.tsx'
import HomeEditorialSections from '../components/HomeEditorialSections.tsx'
import HotTags from '../components/HotTags.tsx'
import NewsList from '../components/NewsList.tsx'
import CategoryStates from '../components/category/CategoryStates.tsx'
import { useAPI } from '../hooks/useAPI.ts'
import { newsArticlePath, routes } from '../routing/routes.ts'
import { newsWithContentPath, normalizeArticles } from '../services/articleDataService.ts'
import { selectNewsViews, sortPopularNews } from '../store/slice/NewsSlice.ts'
import { normalizeVideos } from '../services/videoDataService.ts'

export default function Home() {
    const { status, data, error, retry } = useAPI(newsWithContentPath, normalizeArticles)
    const { data: videos } = useAPI('/api/videos', normalizeVideos)
    const views = useAppSelector(selectNewsViews)
    const news = data ?? []
    const popular = sortPopularNews(news, views)
    const otherNews = news.slice(9)
    const recommended = otherNews.find((article) => article.guide) ?? otherNews[0]
    const feedNews = otherNews.filter((article) => article.id !== recommended?.id)
    const guideBoxNews = news.filter((article) => article.guide || article.zone === 'Pháp luật').slice(0, 3)

    return (
        <>
            {status === 'ready' ? (
                news.length > 0
                    ? <HomeFocus articles={news.slice(0, 4)} sideList={news.slice(4, 10)} recommended={recommended} />
                    : <div className="container"><CategoryStates status="empty" /></div>
            ) : <div className="container"><CategoryStates status={status} error={error} onRetry={retry} /></div>}
            <HotTags />
            <HomeEditorialSections />
            {status === 'ready' && (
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

                            {videos?.[0] && <div className="mn-side-widget">
                                <h2 className="tt-section-heading"><Link to={routes.video}>Video &amp; Zoom</Link></h2>
                                <a href={videos[0].href} className="mn-video-teaser" target="_blank" rel="noreferrer">
                                    <div className="mn-video-teaser__thumb">
                                        {videos[0].image && <img src={videos[0].image} alt="" loading="lazy" />}
                                        <span className="mn-play-badge" aria-hidden="true">▶</span>
                                    </div>
                                    <p>{videos[0].title}</p>
                                </a>
                            </div>}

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
            )}
        </>
    )
}

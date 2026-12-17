import { useCallback, useEffect, useRef, useState } from 'react'
import { usePageTitle } from '../hooks/usePageTitle.ts'
import { Link, useRouteLoaderData } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../store/hooks.ts'
import FreshnessBanner from '../components/FreshnessBanner.tsx'
import HomeFocus from '../components/HomeFocus.tsx'
import HomeEditorialSections from '../components/HomeEditorialSections.tsx'
import HotTags from '../components/HotTags.tsx'
import NewsLoadError from '../components/NewsLoadError.tsx'
import NewsList from '../components/NewsList.tsx'
import { newsArticlePath, routes } from '../routing/routes.ts'
import { fetchNewsWithMeta } from '../services/newsDataService.ts'
import { fetchVideos } from '../services/videoDataService.ts'
import type { VideoItem } from '../services/videoDataService.ts'
import { load, markNewsNetworkError, selectGuides, selectNewsArticles, selectNewsFetchedAt, selectNewsFreshness, selectPopularNews } from '../store/slice/NewsSlice.ts'

const HOME_CACHE_TTL_MS = 180_000
const HOME_FOCUS_THROTTLE_MS = 15_000

export default function Home() {
    const rootData = useRouteLoaderData('root') as { newsError?: string; loaderFailedAt?: number } | undefined
    const newsError = rootData?.newsError ?? ''
    const loaderFailedAt = rootData?.loaderFailedAt ?? 0
    usePageTitle(newsError ? 'Không thể tải tin | Trang chủ' : 'Trang chủ | Tin tức và cộng đồng độc lập')
    const dispatch = useAppDispatch()
    const news = useAppSelector(selectNewsArticles)
    const fetchedAt = useAppSelector(selectNewsFetchedAt)
    const freshness = useAppSelector(selectNewsFreshness)
    const popular = useAppSelector(selectPopularNews)
    const [leadVideo, setLeadVideo] = useState<VideoItem | null>(null)
    const [failedVideoImage, setFailedVideoImage] = useState('')
    const lastRevalidate = useRef(loaderFailedAt)
    const requestSeq = useRef(0)
    const activeController = useRef<AbortController | null>(null)
    const fetchedAtRef = useRef(fetchedAt)
    const networkErrorRef = useRef(Boolean(freshness?.networkError))

    useEffect(() => {
        fetchedAtRef.current = fetchedAt
        networkErrorRef.current = Boolean(freshness?.networkError)
        if (loaderFailedAt > lastRevalidate.current) {
            lastRevalidate.current = loaderFailedAt
        }
    }, [fetchedAt, freshness?.networkError, loaderFailedAt])

    const startNewsFetch = useCallback(() => {
        activeController.current?.abort()
        const controller = new AbortController()
        activeController.current = controller
        const seq = ++requestSeq.current
        fetchNewsWithMeta(controller.signal)
            .then(({ articles, freshness: nextFreshness }) => {
                if (!controller.signal.aborted && seq === requestSeq.current && articles.length > 0) {
                    dispatch(load({ articles, freshness: nextFreshness }))
                }
            })
            .catch(() => {
                if (!controller.signal.aborted && seq === requestSeq.current) {
                    dispatch(markNewsNetworkError())
                }
            })
    }, [dispatch])

    const retryRefresh = useCallback(() => {
        lastRevalidate.current = Date.now()
        startNewsFetch()
    }, [startNewsFetch])

    // TTL + throttled focus/visibility revalidation for Homepage news (no continuous idle polling)
    useEffect(() => {
        function refreshIfExpired() {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
            const now = Date.now()
            if (now - lastRevalidate.current < HOME_FOCUS_THROTTLE_MS) return
            if (fetchedAtRef.current > 0 && !networkErrorRef.current && now - fetchedAtRef.current < HOME_CACHE_TTL_MS) return
            lastRevalidate.current = now
            startNewsFetch()
        }
        refreshIfExpired()
        window.addEventListener('focus', refreshIfExpired)
        document.addEventListener('visibilitychange', refreshIfExpired)
        return () => {
            activeController.current?.abort()
            window.removeEventListener('focus', refreshIfExpired)
            document.removeEventListener('visibilitychange', refreshIfExpired)
        }
    }, [startNewsFetch])

    // Load live Video RSS teaser cleanly (falls back gracefully to /video link if empty)
    useEffect(() => {
        const controller = new AbortController()
        fetchVideos(controller.signal)
            .then((items) => {
                if (!controller.signal.aborted && items[0]) setLeadVideo(items[0])
            })
            .catch(() => {})
        return () => controller.abort()
    }, [])

    const otherNews = news.slice(10)
    const recommended = otherNews.find((article) => article.guide) ?? otherNews[0]
    const feedNews = otherNews.filter((article) => article.id !== recommended?.id)
    const guideBoxNews = useAppSelector(selectGuides).slice(0, 3)

    return (
        <>
            {!news.length && <NewsLoadError />}
            {news.length > 0 && freshness && (
                <div className="container">
                    <FreshnessBanner freshness={freshness} onRetry={retryRefresh} />
                </div>
            )}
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
                                            <Link to={article.canonicalPath ?? newsArticlePath(article.id)}>{article.title}</Link>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        )}

                        <div className="mn-side-widget">
                            <h2 className="tt-section-heading"><Link to={routes.video}>Video</Link></h2>
                            {leadVideo ? (
                                <a href={leadVideo.href} target="_blank" rel="noopener noreferrer" className="mn-video-teaser">
                                    <div className="mn-video-teaser__thumb">
                                        {leadVideo.image && failedVideoImage !== leadVideo.image ? (
                                            <img
                                                src={leadVideo.image}
                                                alt=""
                                                loading="lazy"
                                                decoding="async"
                                                referrerPolicy="no-referrer"
                                                onError={() => setFailedVideoImage(leadVideo.image)}
                                            />
                                        ) : (
                                            <div className="video-card__fallback" role="img" aria-label={`Ảnh đại diện video chưa khả dụng: ${leadVideo.title}`}>
                                                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                                                    <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
                                                    <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
                                                </svg>
                                                <span>Xem video trên Tuổi Trẻ</span>
                                            </div>
                                        )}
                                        <span className="mn-play-badge" aria-hidden="true">▶ Video</span>
                                    </div>
                                    <p>{leadVideo.title}</p>
                                </a>
                            ) : (
                                <Link to={routes.video} className="mn-video-teaser">
                                    <div className="mn-video-teaser__thumb">
                                        <img src="/images/education/reading.jpg" alt="Khám phá không gian đọc sách TP.HCM" loading="lazy" />
                                        <span className="mn-play-badge" aria-hidden="true">▶ Video</span>
                                    </div>
                                    <p>Chuyển động TP.HCM: Những không gian đọc sách truyền cảm hứng</p>
                                </Link>
                            )}
                        </div>

                        {guideBoxNews.length > 0 && (
                            <div className="mn-side-widget">
                                <h2 className="tt-section-heading"><Link to={routes.guides}>Cần biết</Link></h2>
                                <ul className="mn-compact-links">
                                    {guideBoxNews.map((item) => (
                                        <li key={item.id}>
                                            <Link to={item.canonicalPath ?? newsArticlePath(item.id)}>{item.title}</Link>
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

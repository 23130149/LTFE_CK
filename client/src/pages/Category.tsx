import { usePageTitle } from '../hooks/usePageTitle.ts'
import { useParams, useRouteLoaderData, useSearchParams } from 'react-router-dom'
import { useAppSelector } from '../store/hooks.ts'
import { menu } from '../data/menu.ts'
import NotFoundPage from './NotFoundPage.tsx'
import NewsLoadError from '../components/NewsLoadError.tsx'
import NewsList from '../components/NewsList.tsx'
import HotTags from '../components/HotTags.tsx'
import { routes } from '../routing/routes.ts'
import { selectGuides, selectNewsTopics, selectLatestNews, selectNewsArticles, selectNewsViews, selectPopularNews } from '../store/slice/NewsSlice.ts'

export default function Category() {
    const { zone = '' } = useParams()
    const [params] = useSearchParams()
    const path = `/${zone.toLowerCase()}`
    const isPopular = path === routes.popular
    const isLatest = path === routes.latest
    const news = useAppSelector(isPopular ? selectPopularNews : isLatest ? selectLatestNews : selectNewsArticles)
    const views = useAppSelector(selectNewsViews)
    const topic = params.get('q') ?? ''

    const guides = useAppSelector(selectGuides)
    const hotTags = useAppSelector(selectNewsTopics)
    const rootData = useRouteLoaderData('root') as { newsError?: string } | undefined
    const newsError = rootData?.newsError ?? ''
    const item = menu.find(entry => entry.href === path)
    let title: string
    let articles = news
    if (path === routes.guides) {
        title = 'Cần biết'
        articles = guides
    } else if (path === routes.topic) {
        const knownTopic = hotTags.includes(topic)
        title = knownTopic ? topic : topic && news.length ? 'Chủ đề không tồn tại' : 'Chủ đề'
        articles = knownTopic ? news.filter(article => article.topics?.includes(topic)) : []
    } else {
        title = item?.title ?? ''
        if (!isLatest && !isPopular) articles = news.filter(article => article.zone === title)
    }

    usePageTitle(title ? (newsError ? 'Không thể tải tin | ' + title : title + ' | Trang độc lập') : undefined)
    if (!title) return <NotFoundPage embedded />
    return (
        <div className="news-collection">
            <div className="container">
                <h1>{title}</h1>
                {isPopular && <p className="news-collection__note">Lượt xem minh họa, có cộng lượt mở bài trên trình duyệt này.</p>}
                {!news.length ? <NewsLoadError /> : !articles.length && <p>Chưa có bài viết nào trong mục này.</p>}
            </div>
            {articles.length > 0 && <NewsList articles={articles} views={isPopular ? views : undefined} />}
            {path === routes.topic && <HotTags />}
        </div>
    )
}

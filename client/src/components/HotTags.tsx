import { Link } from 'react-router-dom'
import { hotTags } from '../data/menu.ts'
import { useAppSelector } from '../store/hooks.ts'
import { selectNewsTopics } from '../store/slice/NewsSlice.ts'
import { newsTopicPath, routes } from '../routing/routes.ts'

export default function HotTags() {
    const available = useAppSelector(selectNewsTopics)
    const topics = hotTags.filter(topic => available.includes(topic))
    return (
        <div className="container">
            <div className="section__ht-flex">
                {topics.length > 0 && <span className="btn-nn">
                    <span className="btn-nn__dot" aria-hidden="true" />
                    Chủ đề nổi bật
                </span>}
                <div className="list-tag">
                    {topics.map((t) => <Link key={t} to={newsTopicPath(t)} className="item">{t}</Link>)}
                </div>
                <div className="ht-actions">
                    <Link to={routes.community} className="ht-action-pill">Góp ý &amp; Cộng đồng</Link>
                    <a href="#site-footer" className="ht-action-pill">Thông tin dự án</a>
                </div>
            </div>
        </div>
    )
}

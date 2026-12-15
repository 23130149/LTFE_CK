import { Link } from 'react-router-dom'
import { hotTags } from '../data/menu.ts'
import { newsTopicPath, routes } from '../routing/routes.ts'

export default function HotTags() {
    return (
        <div className="container">
            <div className="section__ht-flex">
                <span className="btn-nn">
                    <span className="btn-nn__dot" aria-hidden="true" />
                    Chủ đề nổi bật
                </span>
                <div className="list-tag">
                    {hotTags.map((t) => <Link key={t} to={newsTopicPath(t)} className="item">{t}</Link>)}
                </div>
                <div className="ht-actions">
                    <Link to={routes.community} className="ht-action-pill">Hotline: 0918.033.133</Link>
                    <a href="#site-footer" className="ht-action-pill">Quảng cáo</a>
                </div>
            </div>
        </div>
    )
}

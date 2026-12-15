import { Link } from 'react-router-dom'
import { editorialSections } from '../data/editorialSections.ts'
import { useAPI } from '../hooks/useAPI.ts'
import { editorialArticlePath } from '../routing/routes.ts'
import { normalizeEditorialArticles } from '../services/editorialService.ts'
import CategoryImage from './category/CategoryImage.tsx'
import CategoryStates from './category/CategoryStates.tsx'

export default function HomeEditorialSections() {
    const { status, data: articles, error, retry } = useAPI('/api/articles', normalizeEditorialArticles)
    if (status !== 'ready') {
        return (
            <div className="container">
                <CategoryStates status={status} error={error} onRetry={retry} />
            </div>
        )
    }

    return (
        <div className="container home-editorial">
            {editorialSections.map((section) => {
                const [lead, ...supporting] = articles.filter((article) => article.slug === section.slug).slice(0, 3)
                if (!lead) return null

                const headingId = `home-section-${section.slug}`
                return (
                    <section key={section.slug} className="home-editorial__section" aria-labelledby={headingId}>
                        <header className="home-editorial__header">
                            <h2 id={headingId}><Link to={section.path}>{section.title}</Link></h2>
                            <Link to={section.path} className="home-editorial__more" aria-label={`Xem thêm tin ${section.title}`}>Xem thêm</Link>
                        </header>
                        <div className="home-editorial__articles">
                            <article className="home-editorial__lead">
                                <Link to={editorialArticlePath(section.path, lead.id)} className="home-editorial__lead-link">
                                    <CategoryImage image={{ src: lead.image.src, alt: lead.title }} />
                                    <h3>{lead.title}</h3>
                                </Link>
                                <p>{lead.summary}</p>
                            </article>
                            <ul className="home-editorial__supporting">
                                {supporting.map((article) => (
                                    <li key={article.id}>
                                        <h3><Link to={editorialArticlePath(section.path, article.id)}>{article.title}</Link></h3>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>
                )
            })}

        </div>
    )
}

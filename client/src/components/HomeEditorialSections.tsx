import { Link } from 'react-router-dom';
import { editorialSections } from '../data/editorialSections.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import { editorialArticlePath } from '../routing/routes.ts';
import { loadCategoryNewsWithMeta } from '../services/categoryDataService.ts';
import CategoryImage from './category/CategoryImage.tsx';

export default function HomeEditorialSections() {
    return <div className="container home-editorial">
        {editorialSections.map((section) => <HomeEditorialSection key={section.slug} section={section} />)}
    </div>;
}

function HomeEditorialSection({ section }: { section: (typeof editorialSections)[number] }) {
    const { status, articles, error, retry } = useCategoryNews(section.slug, loadCategoryNewsWithMeta);
    const [lead, ...supporting] = articles.slice(0, 3);
    const headingId = `home-section-${section.slug}`;

    return <section className="home-editorial__section" aria-labelledby={headingId}>
        <header className="home-editorial__header">
            <h2 id={headingId}><Link to={section.path}>{section.title}</Link></h2>
            <Link to={section.path} className="home-editorial__more" aria-label={`Xem thêm tin ${section.title}`}>Xem thêm</Link>
        </header>
        {status === 'loading' && <p role="status">Đang tải tin {section.title}…</p>}
        {status === 'error' && <p role="alert">{error} <button type="button" onClick={retry}>Thử lại</button></p>}
        {status === 'ready' && !lead && <p>Chưa có bài viết trong mục này.</p>}
        {status === 'ready' && lead && <div className="home-editorial__articles">
            <article className="home-editorial__lead">
                <Link to={editorialArticlePath(section.path, lead.id)} className="home-editorial__lead-link">
                    <CategoryImage image={lead.image} />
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
        </div>}
    </section>;
}

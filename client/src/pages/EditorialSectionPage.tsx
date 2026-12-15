import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import CategoryArticleCard from '../components/category/CategoryArticleCard.tsx';
import CategoryImage from '../components/category/CategoryImage.tsx';
import CategoryStates from '../components/category/CategoryStates.tsx';
import type { EditorialArticle, EditorialSection } from '../data/editorialSections.ts';
import { useAPI } from '../hooks/useAPI.ts';
import { useArticleContent } from '../hooks/useArticleContent.ts';
import { categoryTopicPath, editorialArticlePath } from '../routing/routes.ts';
import { normalizeEditorialArticles } from '../services/editorialService.ts';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });

function ArticleCard({ article, path, lead = false }: { article: EditorialArticle; path: string; lead?: boolean }) {
    return (
        <article className={`editorial-card${lead ? ' editorial-card--lead' : ''}`}>
            <Link to={path} className="editorial-card__image" aria-label={`Đọc: ${article.title}`}>
                <CategoryImage image={article.image} priority={lead} />
            </Link>
            <div className="editorial-card__body">
                <div className="editorial-card__meta">
                    <span>{article.section}</span>
                    {article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))}</time>}
                </div>
                {lead ? <h2><Link to={path}>{article.title}</Link></h2> : <h3><Link to={path}>{article.title}</Link></h3>}
                <p>{article.summary}</p>
            </div>
        </article>
    );
}

export default function EditorialSectionPage({ section }: { section: EditorialSection }) {
    const { status, data, error, retry } = useAPI(`/api/articles?slug=${section.slug}`, normalizeEditorialArticles);
    const articles = data ?? [];
    const [params, setParams] = useSearchParams();
    const topic = params.get('muc') ?? '';
    const [visibleCount, setVisibleCount] = useState(4);
    const hasTopicLabels = articles.some((article) => section.topics.includes(article.section));
    const activeTopic = hasTopicLabels && section.topics.includes(topic) ? topic : '';
    const filtered = activeTopic ? articles.filter((article) => article.section === activeTopic) : articles;
    const [lead, ...rest] = filtered;
    const detailPath = (id: string) => categoryTopicPath(editorialArticlePath(section.path, id), activeTopic);

    useEffect(() => {
        const previous = document.title;
        document.title = `${section.title} - Tuổi Trẻ Online`;
        return () => { document.title = previous; };
    }, [section.title]);

    function selectTopic(next: string) {
        setVisibleCount(4);
        setParams(next ? { muc: next } : {}, { preventScrollReset: true });
    }

    return (
        <main className="category-page editorial-page" id="main-content">
            <nav className="category-breadcrumb" aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link><span aria-hidden="true">/</span><span aria-current="page">{section.title}</span>
            </nav>
            <header className="category-heading">
                <div className="category-heading__line">
                    <h1>{section.title}</h1>
                    <p>{section.description}</p>
                </div>
            </header>
            {hasTopicLabels ? <nav className="editorial-topics" aria-label={`Chủ đề ${section.title}`}>
                <button type="button" aria-pressed={!topic} onClick={() => selectTopic('')}>Tất cả</button>
                {section.topics.map((item) => (
                    <button key={item} type="button" aria-pressed={topic === item} onClick={() => selectTopic(item)}>{item}</button>
                ))}
            </nav> : null}
            {status === 'ready' && (
                <p className="editorial-count" role="status">
                    {filtered.length} bài viết{activeTopic ? ` trong mục ${activeTopic}` : ''}
                </p>
            )}
            {status !== 'ready' ? (
                <CategoryStates status={status} error={error} onRetry={retry} />
            ) : lead ? (
                <div className="editorial-layout">
                    <div className="editorial-layout__main">
                        <ArticleCard article={lead} path={detailPath(lead.id)} lead />
                        {rest.length > 0 && (
                            <section className="editorial-list" aria-label={`Các bài khác về ${section.title}`}>
                                {rest.slice(0, visibleCount).map((article) => (
                                    <ArticleCard key={article.id} article={article} path={detailPath(article.id)} />
                                ))}
                                {visibleCount < rest.length && (
                                    <button type="button" onClick={() => setVisibleCount((count) => count + 3)}>Xem thêm bài viết</button>
                                )}
                            </section>
                        )}
                    </div>
                    {hasTopicLabels && <aside className="editorial-side">
                        <h2>Chủ đề {section.title}</h2>
                        <p>Lọc nhanh bài viết theo từng mảng nội dung.</p>
                        <ul>
                            {section.topics.map((item) => (
                                <li key={item}>
                                    <button type="button" onClick={() => selectTopic(item)}>
                                        {item}<span>{articles.filter((article) => article.section === item).length} bài</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </aside>}
                </div>
            ) : (
                <div className="category-state">
                    <h2>Chưa có bài viết</h2>
                    <p>Thử chọn một chủ đề khác.</p>
                    <button type="button" onClick={() => selectTopic('')}>Xem tất cả</button>
                </div>
            )}
        </main>
    );
}

export function EditorialArticleDetail({ section }: { section: EditorialSection }) {
    const { id } = useParams();
    const [params] = useSearchParams();
    const { status, data, error, retry } = useAPI(`/api/articles?slug=${section.slug}`, normalizeEditorialArticles);
    const articles = data ?? [];
    const article = articles.find((item) => item.id === id);
    const hasCachedContent = article?.contentSource === 'article-page';
    const articleBody = useArticleContent(
        hasCachedContent ? undefined : article?.id,
        hasCachedContent ? undefined : article?.sourceUrl,
        section.slug,
    );
    const topic = params.get('muc') ?? '';
    const backPath = categoryTopicPath(section.path, section.topics.includes(topic) ? topic : '');
    const related = articles.filter((item) => item.id !== id && item.section === article?.section).slice(0, 3);

    useEffect(() => {
        const previous = document.title;
        document.title = article ? `${article.title} - ${section.title} - Tuổi Trẻ Online` : section.title;
        return () => { document.title = previous; };
    }, [article, section.title]);

    return (
        <main className="category-page editorial-detail" id="main-content">
            <nav className="category-breadcrumb" aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link><span aria-hidden="true">/</span>
                <Link to={backPath}>{section.title}</Link><span aria-hidden="true">/</span>
                <span aria-current="page">Bài viết</span>
            </nav>
            {status !== 'ready' ? (
                <CategoryStates status={status} error={error} onRetry={retry} />
            ) : article ? (
                <>
                    <article className="editorial-detail__article">
                        <p className="editorial-detail__topic">{article.section}</p>
                        <h1>{article.title}</h1>
                        {article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))}</time>}
                        <p className="editorial-detail__summary">{article.summary}</p>
                        <figure><CategoryImage image={article.image} priority /></figure>
                        {(hasCachedContent ? article.content : articleBody.content).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                        {articleBody.status === 'loading' && <p role="status">Đang tải nội dung bài viết…</p>}
                        {articleBody.status === 'error' && <p role="alert">Chưa tải được toàn văn. <button type="button" onClick={articleBody.retry}>Thử lại</button></p>}
                        {article.sourceUrl && <p className="rss-source-note"><a href={article.sourceUrl} target="_blank" rel="noreferrer">Đọc bài gốc trên Tuổi Trẻ ↗</a></p>}
                        <Link className="editorial-detail__back" to={backPath}>← Về chuyên mục {section.title}</Link>
                    </article>
                    {related.length > 0 && (
                        <section className="category-detail__related editorial-detail__related" aria-labelledby="editorial-related-title">
                            <h2 id="editorial-related-title">Cùng chủ đề {article.section}</h2>
                            <div>
                                {related.map((item) => (
                                    <CategoryArticleCard key={item.id} article={{ ...item, path: editorialArticlePath(section.path, item.id) }} variant="compact" />
                                ))}
                            </div>
                        </section>
                    )}
                </>
            ) : (
                <div className="category-state">
                    <h1>Không tìm thấy bài viết</h1>
                    <Link to={backPath}>Về chuyên mục {section.title}</Link>
                </div>
            )}
        </main>
    );
}

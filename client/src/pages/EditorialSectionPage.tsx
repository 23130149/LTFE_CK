import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import CategoryArticleCard from '../components/category/CategoryArticleCard.tsx';
import CategoryImage from '../components/category/CategoryImage.tsx';
import FreshnessBanner from '../components/FreshnessBanner.tsx';
import type { EditorialSection } from '../data/editorialSections.ts';
import type { CategoryArticle } from '../types/category.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import { fetchSingleCategoryArticle, loadCategoryNewsWithMeta } from '../services/categoryDataService.ts';
import CategoryStates from '../components/category/CategoryStates.tsx';
import ArticleBookmarkButton from '../components/ArticleBookmarkButton.tsx';
import ArticleComments from '../components/ArticleComments.tsx';
import { categoryTopicPath, editorialArticlePath } from '../routing/routes.ts';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });

function ArticleCard({ article, path, lead = false }: { article: CategoryArticle; path: string; lead?: boolean }) {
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
    const { status, articles, error, freshness, retry } = useCategoryNews(section.slug, loadCategoryNewsWithMeta);
    const [params, setParams] = useSearchParams();
    const requestedTopic = params.get('muc') ?? '';
    const [visibleCount, setVisibleCount] = useState(4);
    const presentTopics = section.topics.filter((item) => articles.some((article) => article.section === item));
    const topic = presentTopics.includes(requestedTopic) ? requestedTopic : '';
    const filtered = topic ? articles.filter((article) => article.section === topic) : articles;
    const [lead, ...rest] = filtered;
    const detailPath = (article: CategoryArticle) => categoryTopicPath(article.canonicalPath || editorialArticlePath(section.path, article.id), topic);

    useEffect(() => {
        const previous = document.title;
        document.title = status === 'error' ? `Không thể tải tin | ${section.title}` : `${section.title} | Trang độc lập`;
        return () => { document.title = previous; };
    }, [section.title, status]);

    function selectTopic(next: string) {
        setVisibleCount(4);
        setParams(next ? { muc: next } : {}, { preventScrollReset: true });
    }

    if (status !== 'ready') {
        return <main className="category-page editorial-page" id="main-content" tabIndex={-1}>
            <CategoryStates status={status} error={error} onRetry={retry} />
        </main>;
    }

    return (
        <main className="category-page editorial-page" id="main-content" tabIndex={-1}>
            <nav className="category-breadcrumb" aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link><span aria-hidden="true">/</span><span aria-current="page">{section.title}</span>
            </nav>
            <header className="category-heading">
                <div className="category-heading__line">
                    <h1>{section.title}</h1>
                    <p>{section.description}</p>
                </div>
            </header>
            <FreshnessBanner freshness={freshness} onRetry={retry} />
            {presentTopics.length > 0 && (
                <nav className="editorial-topics" aria-label={`Chủ đề ${section.title}`}>
                    <button type="button" aria-pressed={!topic} onClick={() => selectTopic('')}>Tất cả</button>
                    {presentTopics.map((item) => (
                        <button key={item} type="button" aria-pressed={topic === item} onClick={() => selectTopic(item)}>{item}</button>
                    ))}
                </nav>
            )}
            <p className="editorial-count" role="status">
                {filtered.length} bài viết{topic ? ` trong mục ${topic}` : ''}
            </p>
            {lead ? (
                <div className="editorial-layout">
                    <div className="editorial-layout__main">
                        <ArticleCard article={lead} path={detailPath(lead)} lead />
                        {rest.length > 0 && (
                            <section className="editorial-list" aria-label={`Các bài khác về ${section.title}`}>
                                {rest.slice(0, visibleCount).map((article) => (
                                    <ArticleCard key={article.id} article={article} path={detailPath(article)} />
                                ))}
                                {visibleCount < rest.length && (
                                    <button type="button" onClick={() => setVisibleCount((count) => count + 3)}>Xem thêm bài viết</button>
                                )}
                            </section>
                        )}
                    </div>
                    {presentTopics.length > 0 && (
                        <aside className="editorial-side">
                            <h2>Chủ đề {section.title}</h2>
                            <p>Lọc nhanh bài viết theo từng mảng nội dung.</p>
                            <ul>
                                {presentTopics.map((item) => (
                                    <li key={item}>
                                        <button type="button" onClick={() => selectTopic(item)}>
                                            {item}<span>{articles.filter((article) => article.section === item).length} bài</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </aside>
                    )}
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

type RetainedEditorialArticle = {
    id: string;
    attempt: number;
    status: 'found' | 'not-found' | 'error';
    article: CategoryArticle | null;
    error?: string;
};

export function EditorialArticleDetail({ section }: { section: EditorialSection }) {
    const { id } = useParams();
    const [params] = useSearchParams();
    const { articles, error } = useCategoryNews(section.slug, loadCategoryNewsWithMeta);
    const listArticle = articles.find((item) => item.id === id);
    const [retryCount, setRetryCount] = useState(0);
    const [retained, setRetained] = useState<RetainedEditorialArticle | null>(null);
    useEffect(() => {
        if (listArticle || !id) return;
        const controller = new AbortController();
        fetchSingleCategoryArticle(id, controller.signal)
            .then((found) => {
                if (!controller.signal.aborted) {
                    setRetained({ id, attempt: retryCount, status: found ? 'found' : 'not-found', article: found });
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setRetained({
                        id,
                        attempt: retryCount,
                        status: 'error',
                        article: null,
                        error: err instanceof Error ? err.message : 'Không thể tải thông tin bài viết.',
                    });
                }
            });
        return () => controller.abort();
    }, [id, listArticle, retryCount]);
    const currentRetained = retained && retained.id === id && retained.attempt === retryCount ? retained : null;
    const article = listArticle ?? (currentRetained?.status === 'found' ? currentRetained.article ?? undefined : undefined);
    const loadingRetained = !listArticle && Boolean(id) && !currentRetained;
    const topic = params.get('muc') ?? '';
    const backPath = categoryTopicPath(section.path, section.topics.includes(topic) ? topic : '');
    const routePath = article ? editorialArticlePath(section.path, article.id) : '';
    const currentArticleKey = article ? (article.canonicalPath || routePath) : '';
    const aliasKeys = article ? [
        ...(article.numericId ? [`/bai/${article.numericId}`] : []),
        ...(routePath && routePath !== currentArticleKey ? [routePath] : []),
    ] : [];
    const related = articles.filter((item) => item.id !== id && item.section === article?.section).slice(0, 3);

    useEffect(() => {
        if (loadingRetained) return;
        const previous = document.title;
        document.title = article ? article.title + ' | ' + section.title
            : currentRetained?.status === 'error' ? 'Không thể tải bài | ' + section.title
            : 'Không tìm thấy bài viết | ' + section.title;
        return () => { document.title = previous; };
    }, [article, currentRetained?.status, loadingRetained, section.title]);

    if (loadingRetained) {
        return <main className="category-page editorial-detail" id="main-content" tabIndex={-1}>
            <CategoryStates status="loading" error="" onRetry={() => setRetryCount((v) => v + 1)} />
        </main>;
    }

    if (!article && currentRetained?.status === 'error') {
        return <main className="category-page editorial-detail" id="main-content" tabIndex={-1}>
            <CategoryStates status="error" error={currentRetained.error || error || 'Không thể tải thông tin bài viết.'} onRetry={() => setRetryCount((v) => v + 1)} />
        </main>;
    }

    if (article?.canonicalPath && article.canonicalPath !== routePath) {
        return <Navigate replace to={article.canonicalPath} />;
    }

    return (
        <main className="category-page editorial-detail" id="main-content" tabIndex={-1}>
            <nav className="category-breadcrumb" aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link><span aria-hidden="true">/</span>
                <Link to={backPath}>{section.title}</Link><span aria-hidden="true">/</span>
                <span aria-current="page">Bài viết</span>
            </nav>
            {article ? (
                <>
                    <article className="editorial-detail__article">
                        <p className="editorial-detail__topic">{article.section}</p>
                        <h1>{article.title}</h1>
                        {article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))}</time>}
                        <div className="article-actions-bar">
                            <ArticleBookmarkButton
                                articleKey={currentArticleKey}
                                aliasKeys={aliasKeys}
                                title={article.title}
                                zone={section.title}
                                summary={article.summary}
                            />
                        </div>
                        <p className="editorial-detail__summary">{article.summary}</p>
                        <figure><CategoryImage image={article.image} priority /></figure>
                        {article.content?.length
                            ? article.content.map((paragraph, index) => <p key={index}>{paragraph}</p>)
                            : article.sourceUrl
                                ? <p>Hiển thị tiêu đề và tóm tắt từ nguồn RSS công khai. Vui lòng đọc toàn văn tại trang bài gốc.</p>
                                : <p>Chưa có nội dung chi tiết.</p>}
                        {article.sourceUrl && (
                            <p className="rss-source-note">
                                <a href={article.sourceUrl} target="_blank" rel="noopener noreferrer">Đọc bài gốc trên Tuổi Trẻ ↗</a>
                            </p>
                        )}
                        <Link className="editorial-detail__back" to={backPath}>← Về chuyên mục {section.title}</Link>
                        <ArticleComments key={currentArticleKey} articleKey={currentArticleKey} aliasKeys={aliasKeys} />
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
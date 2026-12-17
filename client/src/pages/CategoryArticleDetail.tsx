import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import type { CategoryArticle, CategoryConfig } from '../types/category.ts';
import { useAppSelector } from '../store/hooks.ts';
import { selectCategoryArticles, selectRelatedCategoryArticles } from '../store/categorySelectors.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import { fetchSingleCategoryArticle, loadCategoryNewsWithMeta } from '../services/categoryDataService.ts';
import { categoryMessages, categorySourceNoticeTitle, getCategoryLoadError, getCategorySummary, hasCategorySourceNotice } from '../config/categoryConfig.ts';
import CategoryStates from '../components/category/CategoryStates.tsx';
import CategoryImage from '../components/category/CategoryImage.tsx';
import CategoryArticleCard from '../components/category/CategoryArticleCard.tsx';
import ArticleBookmarkButton from '../components/ArticleBookmarkButton.tsx';
import ArticleComments from '../components/ArticleComments.tsx';
import { categoryArticlePath, categoryTopicPath, routes } from '../routing/routes.ts';
import { getCategoryListEntry, hasCategoryScrollRestoration, useCategoryScrollRestoration } from '../routing/categoryNavigation.ts';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'long', timeStyle: 'short' });

type RetainedCategoryArticle = {
    id: string;
    attempt: number;
    status: 'found' | 'not-found' | 'error';
    article: CategoryArticle | null;
    error?: string;
};

export default function CategoryArticleDetail({ config }: { config: CategoryConfig }) {
    const articles = useAppSelector((state) => selectCategoryArticles(state, config.slug));
    return <ArticleDetailContent config={config} articles={articles} />;
}

export function ApiArticleDetail({ config }: { config: CategoryConfig }) {
    const { articles } = useCategoryNews(config.slug, loadCategoryNewsWithMeta);
    return <ArticleDetailContent config={config} articles={articles} />;
}

function ArticleDetailContent({ config, articles }: { config: CategoryConfig; articles: CategoryArticle[] }) {
    const { id } = useParams();
    const location = useLocation();
    const [params] = useSearchParams();
    const listArticle = articles.find((item) => item.id === id);
    const [retryCount, setRetryCount] = useState(0);
    const [retained, setRetained] = useState<RetainedCategoryArticle | null>(null);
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
                        error: err instanceof Error ? err.message : categoryMessages.errorDescription,
                    });
                }
            });
        return () => controller.abort();
    }, [id, listArticle, retryCount]);
    const currentRetained = retained && retained.id === id && retained.attempt === retryCount ? retained : null;
    const article = listArticle ?? (currentRetained?.status === 'found' ? currentRetained.article ?? undefined : undefined);
    const loadingRetained = !listArticle && Boolean(id) && !currentRetained;
    const related = selectRelatedCategoryArticles(articles, article);
    const showSourceNotice = hasCategorySourceNotice(config.path);
    const title = article
        ? `${article.title} | ${config.title}`
        : currentRetained?.status === 'error'
            ? 'Không thể tải bài | ' + config.title
            : 'Bài viết không tồn tại | ' + config.title;
    useEffect(() => {
        if (loadingRetained) return;
        const previousTitle = document.title;
        document.title = title;
        return () => { document.title = previousTitle; };
    }, [loadingRetained, title]);
    const topic = params.get('muc') ?? '';
    const isEducation = config.path === routes.education;
    const restoreScroll = hasCategoryScrollRestoration(config.path);
    useCategoryScrollRestoration(restoreScroll);
    const list = restoreScroll ? getCategoryListEntry(location) : undefined;
    const backPath = list || isEducation
        ? { pathname: config.path, search: list?.search ?? location.search, hash: list?.hash }
        : categoryTopicPath(config.path, (config.filterSections || config.layout !== 'classic') && config.subcategories.includes(topic) ? topic : '');
    const sectionPath = categoryTopicPath(config.path, article?.section ?? '');
    const routePath = article ? categoryArticlePath(config.path, article.id) : '';
    const currentArticleKey = article ? (article.canonicalPath || article.path || routePath) : '';
    const aliasKeys = article ? [
        ...(article.numericId ? [`/bai/${article.numericId}`] : []),
        ...(routePath && routePath !== currentArticleKey ? [routePath] : []),
    ] : [];

    if (loadingRetained) {
        return <main id="main-content" tabIndex={-1} data-desk={showSourceNotice ? config.slug : undefined} className="category-page category-detail">
            <CategoryStates status="loading" error="" onRetry={() => setRetryCount((v) => v + 1)} />
        </main>;
    }

    if (!article && currentRetained?.status === 'error') {
        return <main id="main-content" tabIndex={-1} data-desk={showSourceNotice ? config.slug : undefined} className="category-page category-detail">
            <CategoryStates status="error" error={getCategoryLoadError(config.path, currentRetained.error || categoryMessages.errorDescription)} onRetry={() => setRetryCount((v) => v + 1)} />
        </main>;
    }

    if (article?.canonicalPath && article.canonicalPath !== routePath) {
        return <Navigate replace to={article.canonicalPath} />;
    }

    return <main id="main-content" tabIndex={-1} data-desk={showSourceNotice ? config.slug : undefined} className="category-page category-page--filterable category-detail">
        <nav aria-label="Đường dẫn trang" className="category-breadcrumb"><Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span><Link to={backPath} state={list?.state}>{config.title}</Link>{article && <>{!isEducation && <><span aria-hidden="true">/</span><Link to={sectionPath}>{article.section}</Link></>}<span aria-hidden="true">/</span><span aria-current="page">Bài viết</span></>}</nav>
        {!article ? <section className="category-state"><h1>Bài viết không tồn tại</h1><p>Hãy chọn bài khác trong chuyên mục {config.title}.</p><Link to={backPath} state={list?.state}>← Về {config.title}</Link></section> : <>
            <article>
                <header>{isEducation || !config.subcategories.includes(article.section) ? <span className="category-detail__section">{article.section}</span> : <Link className="category-detail__section" to={sectionPath}>{article.section}</Link>}<h1>{article.title}</h1>{article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))}{article.sourceUrl ? ' · Nguồn RSS Tuổi Trẻ Online' : showSourceNotice ? ' · Mốc thời gian giả định' : ' · Ngày đăng minh họa'}</time>}{article.author && <p className="category-detail__author">Tác giả: {article.author}</p>}</header>
                <div className="article-actions-bar">
                    <ArticleBookmarkButton
                        articleKey={currentArticleKey}
                        aliasKeys={aliasKeys}
                        title={article.title}
                        zone={config.title}
                        summary={getCategorySummary(config.path, article.summary)}
                    />
                </div>
                {!article.sourceUrl && (
                    <div className="category-source-note"><strong>{showSourceNotice ? categorySourceNoticeTitle : categoryMessages.demo}</strong><p>{config.demoDescription || categoryMessages.demoDescription}</p></div>
                )}
                {getCategorySummary(config.path, article.summary) && <p className="category-detail__summary">{getCategorySummary(config.path, article.summary)}</p>}
                {article.image.src && <figure><CategoryImage image={article.image} priority /><figcaption>{article.sourceUrl ? 'Ảnh đại diện từ nguồn RSS Tuổi Trẻ Online.' : config.imageCaption || 'Ảnh minh họa, không mô tả sự kiện trong bài.'}</figcaption></figure>}
                <div className="category-detail__body">{article.content?.length ? article.content.map((paragraph, index) => <p key={`${article.id}-${index}`}>{paragraph}</p>) : article.sourceUrl ? <p>Nội dung hiển thị là bản tóm tắt từ RSS Tuổi Trẻ Online. Xem toàn văn tại bài gốc.</p> : <p>Chưa có nội dung chi tiết.</p>}</div>
                {article.sourceUrl && <p className="rss-source-note"><a href={article.sourceUrl} target="_blank" rel="noopener noreferrer">Đọc bài gốc trên Tuổi Trẻ ↗</a></p>}
                <Link className="category-detail__back" to={backPath} state={list?.state}>← Về chuyên mục {config.title}</Link>
                <ArticleComments key={currentArticleKey} articleKey={currentArticleKey} aliasKeys={aliasKeys} />
            </article>
            {related.length > 0 && <section className="category-detail__related" aria-labelledby="related-title"><h2 id="related-title">Cùng chủ đề {article.section}</h2><div>{related.map((item) => (
                <CategoryArticleCard key={item.id} article={{ ...item, path: item.path || categoryArticlePath(config.path, item.id), summary: getCategorySummary(config.path, item.summary) }} variant="compact" />
            ))}</div></section>}
        </>}
    </main>;
}

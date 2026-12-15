import { usePageTitle } from '../hooks/usePageTitle.ts';
import { useEffect } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import type { CategoryArticle, CategoryConfig } from '../types/category.ts';
import { useAppSelector } from '../store/hooks.ts';
import { selectCategoryArticles, selectRelatedCategoryArticles } from '../store/categorySelectors.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import { loadCategoryNews } from '../services/categoryDataService.ts';
import { categoryMessages, categorySourceNoticeTitle, getCategoryLoadError, getCategorySummary, hasCategorySourceNotice } from '../config/categoryConfig.ts';
import CategoryStates from '../components/category/CategoryStates.tsx';
import CategoryImage from '../components/category/CategoryImage.tsx';
import CategoryArticleCard from '../components/category/CategoryArticleCard.tsx';
import { categoryArticlePath, categoryTopicPath, routes } from '../routing/routes.ts';
import { getCategoryListEntry, hasCategoryScrollRestoration, useCategoryScrollRestoration } from '../routing/categoryNavigation.ts';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'long', timeStyle: 'short' });

export default function CategoryArticleDetail({ config }: { config: CategoryConfig }) {
    const articles = useAppSelector((state) => selectCategoryArticles(state, config.slug));
    return <ArticleDetailContent config={config} articles={articles} />;
}

export function ApiArticleDetail({ config }: { config: CategoryConfig }) {
    const { status, articles, error, retry } = useCategoryNews(config.slug, loadCategoryNews);
    usePageTitle(status === 'error' ? 'Không thể tải bài | ' + config.title : undefined);
    if (status !== 'ready') {
        return <main id="main-content" tabIndex={-1} data-desk={hasCategorySourceNotice(config.path) ? config.slug : undefined} className="category-page category-detail">
            <CategoryStates status={status} error={getCategoryLoadError(config.path, error)} onRetry={retry} />
        </main>;
    }
    return <ArticleDetailContent config={config} articles={articles} />;
}

function ArticleDetailContent({ config, articles }: { config: CategoryConfig; articles: CategoryArticle[] }) {
    const { id } = useParams();
    const location = useLocation();
    const [params] = useSearchParams();
    const article = articles.find((item) => item.id === id);
    const related = selectRelatedCategoryArticles(articles, article);
    const showSourceNotice = hasCategorySourceNotice(config.path);
    const title = article ? `${article.title} | ${config.title}` : 'Bài viết không tồn tại | ' + config.title;
    useEffect(() => {
        const previousTitle = document.title;
        document.title = title;
        return () => { document.title = previousTitle; };
    }, [title]);
    const topic = params.get('muc') ?? '';
    const isEducation = config.path === routes.education;
    const restoreScroll = hasCategoryScrollRestoration(config.path);
    useCategoryScrollRestoration(restoreScroll);
    const list = restoreScroll ? getCategoryListEntry(location) : undefined;
    const backPath = list || isEducation
        ? { pathname: config.path, search: list?.search ?? location.search, hash: list?.hash }
        : categoryTopicPath(config.path, (config.filterSections || config.layout !== 'classic') && config.subcategories.includes(topic) ? topic : '');
    const sectionPath = categoryTopicPath(config.path, article?.section ?? '');

    return <main id="main-content" tabIndex={-1} data-desk={showSourceNotice ? config.slug : undefined} className="category-page category-page--filterable category-detail">
        <nav aria-label="Đường dẫn trang" className="category-breadcrumb"><Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span><Link to={backPath} state={list?.state}>{config.title}</Link>{article && <>{!isEducation && <><span aria-hidden="true">/</span><Link to={sectionPath}>{article.section}</Link></>}<span aria-hidden="true">/</span><span aria-current="page">Bài viết</span></>}</nav>
        {!article ? <section className="category-state"><h1>Bài viết không tồn tại</h1><p>Hãy chọn bài khác trong chuyên mục {config.title}.</p><Link to={backPath} state={list?.state}>← Về {config.title}</Link></section> : <>
            <article>
                <header>{isEducation ? <span className="category-detail__section">{article.section}</span> : <Link className="category-detail__section" to={sectionPath}>{article.section}</Link>}<h1>{article.title}</h1>{article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))}{showSourceNotice ? ' · Mốc thời gian giả định' : ' · Ngày đăng minh họa'}</time>}</header>
                <div className="category-demo"><strong>{showSourceNotice ? categorySourceNoticeTitle : categoryMessages.demo}</strong><p>{config.demoDescription || categoryMessages.demoDescription}</p></div>
                <p className="category-detail__summary">{getCategorySummary(config.path, article.summary)}</p>
                <figure><CategoryImage image={article.image} priority /><figcaption>{config.imageCaption || 'Ảnh minh họa, không mô tả sự kiện trong bài.'}</figcaption></figure>
                <div className="category-detail__body">{article.content?.length ? article.content.map((paragraph, index) => <p key={`${article.id}-${index}`}>{paragraph}</p>) : <p>Chưa có nội dung chi tiết.</p>}</div>
                <Link className="category-detail__back" to={backPath} state={list?.state}>← Về chuyên mục {config.title}</Link>
            </article>
            {related.length > 0 && <section className="category-detail__related" aria-labelledby="related-title"><h2 id="related-title">Cùng chủ đề {article.section}</h2><div>{related.map((item) => (
                <CategoryArticleCard key={item.id} article={{ ...item, path: item.path || categoryArticlePath(config.path, item.id), summary: getCategorySummary(config.path, item.summary) }} variant="compact" />
            ))}</div></section>}
        </>}
    </main>;
}

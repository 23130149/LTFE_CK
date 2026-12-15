import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { CategoryConfig } from '../types/category.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import { useArticleContent } from '../hooks/useArticleContent.ts';
import CategoryImage from '../components/category/CategoryImage.tsx';
import CategoryArticleCard from '../components/category/CategoryArticleCard.tsx';
import CategoryStates from '../components/category/CategoryStates.tsx';
import { categoryTopicPath, routes } from '../routing/routes.ts';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'long', timeStyle: 'short' });

export default function CategoryArticleDetail({ config }: { config: CategoryConfig }) {
    const { id } = useParams();
    const [params] = useSearchParams();
    const { status, data, error, retry } = useCategoryNews(config.slug);
    const articles = data ?? [];
    const article = articles.find((item) => item.id === id);
    const hasCachedContent = article?.contentSource === 'article-page';
    const articleBody = useArticleContent(
        hasCachedContent ? undefined : article?.id,
        hasCachedContent ? undefined : article?.sourceUrl,
        config.slug,
    );
    const title = article ? `${article.title} | ${config.title} — Tuổi Trẻ` : config.pageTitle;
    useEffect(() => {
        const previousTitle = document.title;
        document.title = title;
        return () => { document.title = previousTitle; };
    }, [title]);
    const topic = params.get('muc') ?? '';
    const backPath = categoryTopicPath(config.path, config.filterSections && config.subcategories.includes(topic) ? topic : '');
    const sectionPath = categoryTopicPath(config.path, config.subcategories.includes(article?.section ?? '') ? article!.section : '');
    const related = articles.filter((item) => item.id !== id && item.section === article?.section).slice(0, 3);

    return <main id="main-content" className="category-page category-page--filterable category-detail">
        <nav aria-label="Đường dẫn trang" className="category-breadcrumb"><Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span><Link to={backPath}>{config.title}</Link>{article && <><span aria-hidden="true">/</span><Link to={sectionPath}>{article.section}</Link><span aria-hidden="true">/</span><span aria-current="page">Bài viết</span></>}</nav>
        {status !== 'ready' ? <CategoryStates status={status} error={error} onRetry={retry} /> : !article ? <section className="category-state"><h1>Bài viết không tồn tại</h1><p>Hãy chọn bài khác trong chuyên mục {config.title}.</p><Link to={backPath}>← Về {config.title}</Link></section> : <>
            <article>
                <header><Link className="category-detail__section" to={sectionPath}>{article.section}</Link><h1>{article.title}</h1>{article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))}</time>}</header>
                <p className="category-detail__summary">{article.summary}</p>
                <figure><CategoryImage image={article.image} priority /><figcaption>Hình ảnh bài viết từ nguồn Tuổi Trẻ (qua dữ liệu RSS).</figcaption></figure>
                {(hasCachedContent ? article.content ?? [] : articleBody.content).length > 0 && <div className="category-detail__body">{(hasCachedContent ? article.content ?? [] : articleBody.content).map((paragraph, index) => <p key={`${article.id}-${index}`}>{paragraph}</p>)}</div>}
                {articleBody.status === 'loading' && <p role="status">Đang tải nội dung bài viết…</p>}
                {articleBody.status === 'error' && <p role="alert">Chưa tải được toàn văn. <button type="button" onClick={articleBody.retry}>Thử lại</button></p>}
                {article.sourceUrl && <p className="rss-source-note"><a href={article.sourceUrl} target="_blank" rel="noreferrer">Đọc bài gốc trên Tuổi Trẻ ↗</a></p>}
                <Link className="category-detail__back" to={backPath}>← Về chuyên mục {config.title}</Link>
            </article>
            {related.length > 0 && <section className="category-detail__related" aria-labelledby="related-title"><h2 id="related-title">Cùng chủ đề {article.section}</h2><div>{related.map((item) => <CategoryArticleCard key={item.id} article={item} variant="compact" />)}</div></section>}
        </>}
    </main>;
}

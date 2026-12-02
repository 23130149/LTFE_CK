import { useEffect } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import type { CategoryConfig } from '../types/category.ts';
import { useAppSelector } from '../store/hooks.ts';
import { selectCategoryArticleById, selectRelatedCategoryArticles } from '../store/categorySelectors.ts';
import CategoryImage from '../components/category/CategoryImage.tsx';
import CategoryArticleCard from '../components/category/CategoryArticleCard.tsx';
import { categoryTopicPath, routes } from '../routing/routes.ts';
import type { EducationArticleState } from '../routing/educationNavigation.ts';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'long', timeStyle: 'short' });

export default function CategoryArticleDetail({ config }: { config: CategoryConfig }) {
    const { id } = useParams();
    const location = useLocation();
    const [params] = useSearchParams();
    const article = useAppSelector((state) => selectCategoryArticleById(state, config.slug, id ?? ''));
    const related = useAppSelector((state) => selectRelatedCategoryArticles(state, config.slug, id ?? ''));
    const title = article ? `${article.title} | ${config.title} — Demo` : config.pageTitle;
    useEffect(() => {
        const previousTitle = document.title;
        document.title = title;
        return () => { document.title = previousTitle; };
    }, [title]);
    const topic = params.get('muc') ?? '';
    const isEducation = config.path === routes.education;
    const list = isEducation ? (location.state as EducationArticleState | null)?.educationList : undefined;
    const backPath = isEducation
        ? { pathname: config.path, search: list?.search ?? location.search, hash: list?.hash }
        : categoryTopicPath(config.path, config.filterSections && config.subcategories.includes(topic) ? topic : '');
    const sectionPath = categoryTopicPath(config.path, article?.section ?? '');

    return <main id="main-content" tabIndex={-1} className="category-page category-page--filterable category-detail">
        <nav aria-label="Đường dẫn trang" className="category-breadcrumb"><Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span><Link to={backPath} state={list?.state}>{config.title}</Link>{article && <>{!isEducation && <><span aria-hidden="true">/</span><Link to={sectionPath}>{article.section}</Link></>}<span aria-hidden="true">/</span><span aria-current="page">Bài viết</span></>}</nav>
        {!article ? <section className="category-state"><h1>Bài viết không tồn tại</h1><p>Hãy chọn bài khác trong chuyên mục {config.title}.</p><Link to={backPath} state={list?.state}>← Về {config.title}</Link></section> : <>
            <article>
                <header>{isEducation ? <span className="category-detail__section">{article.section}</span> : <Link className="category-detail__section" to={sectionPath}>{article.section}</Link>}<h1>{article.title}</h1>{article.publishedAt && <time dateTime={article.publishedAt}>{dateFormatter.format(new Date(article.publishedAt))} · Ngày đăng minh họa</time>}</header>
                <div className="category-demo"><strong>Bản demo học tập</strong><p>{config.demoDescription}</p></div>
                <p className="category-detail__summary">{article.summary}</p>
                <figure><CategoryImage image={article.image} priority /><figcaption>{config.imageCaption || 'Hình minh họa tự tạo cho đồ án, không mô tả bất động sản có thật.'}</figcaption></figure>
                <div className="category-detail__body">{article.content?.length ? article.content.map((paragraph, index) => <p key={`${article.id}-${index}`}>{paragraph}</p>) : <p>Nội dung chi tiết minh họa chưa được bổ sung.</p>}</div>
                <Link className="category-detail__back" to={backPath} state={list?.state}>← Về chuyên mục {config.title}</Link>
            </article>
            {related.length > 0 && <section className="category-detail__related" aria-labelledby="related-title"><h2 id="related-title">Cùng chủ đề {article.section}</h2><div>{related.map((item) => <CategoryArticleCard key={item.id} article={item} variant="compact" />)}</div></section>}
        </>}
    </main>;
}

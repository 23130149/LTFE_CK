import type { CategoryArticle, CategoryConfig, CategoryFreshnessMeta } from '../types/category.ts';
import { usePageTitle } from '../hooks/usePageTitle.ts';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import FreshnessBanner from '../components/FreshnessBanner.tsx';
import CategoryHeader from '../components/category/CategoryHeader.tsx';
import CategoryNavigation from '../components/category/CategoryNavigation.tsx';
import FeaturedArticle from '../components/category/FeaturedArticle.tsx';
import CategoryNewsList from '../components/category/CategoryNewsList.tsx';
import CategoryEmpty from '../components/category/CategoryEmpty.tsx';
import CategoryStates from '../components/category/CategoryStates.tsx';
import CategorySidebar from '../components/category/CategorySidebar.tsx';
import SectionHeader from '../components/section/SectionHeader.tsx';
import ThoiSuLayout from '../components/section/ThoiSuLayout.tsx';
import MagazineLayout from '../components/section/MagazineLayout.tsx';
import { toSectionArticle } from '../components/section/toSectionArticle.ts';
import { categoryMessages, categorySourceNoticeTitle, getCategoryLoadError, getCategorySummary, hasCategorySourceNotice } from '../config/categoryConfig.ts';
import { useAppSelector } from '../store/hooks.ts';
import { selectCategoryArticles, selectCategoryPage } from '../store/categorySelectors.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import { API_CATEGORY_SLUGS, loadCategoryNewsWithMeta } from '../services/categoryDataService.ts';
import { categoryArticlePath } from '../routing/routes.ts';
import { getScrollKey, hasCategoryScrollRestoration, useCategoryScrollRestoration } from '../routing/categoryNavigation.ts';
import type { CategoryListState } from '../routing/categoryNavigation.ts';
import '../styles/section.css';

type ViewProps = {
    config: CategoryConfig;
    articles: CategoryArticle[];
    freshness?: CategoryFreshnessMeta | null;
    onRetry?: () => void;
};

export default function CategoryPage({ config }: { config: CategoryConfig }) {
    return API_CATEGORY_SLUGS.includes(config.slug) ? <ApiCategory config={config} /> : <StoredCategory config={config} />;
}

function StoredCategory({ config }: { config: CategoryConfig }) {
    usePageTitle(config.pageTitle);
    const articles = useAppSelector((state) => selectCategoryArticles(state, config.slug));
    return <CategoryView config={config} articles={articles} />;
}

function CategoryView({ config, articles, freshness, onRetry }: ViewProps) {
    return config.layout === 'classic'
        ? <ClassicCategory key={config.slug} config={config} articles={articles} freshness={freshness} onRetry={onRetry} />
        : <SectionCategory key={config.slug} config={config} articles={articles} freshness={freshness} onRetry={onRetry} />;
}

function ApiCategory({ config }: { config: CategoryConfig }) {
    const { status, articles, error, freshness, retry } = useCategoryNews(config.slug, loadCategoryNewsWithMeta);
    usePageTitle(status === 'error' ? 'Không thể tải tin | ' + config.title : config.pageTitle);
    const classic = config.layout === 'classic';
    const viewArticles = useMemo(() => classic ? articles.map((article) => ({
        ...article,
        path: article.canonicalPath || article.path || categoryArticlePath(config.path, article.id),
        summary: getCategorySummary(config.path, article.summary),
    })) : articles, [articles, classic, config.path]);
    if (status !== 'ready') {
        if (classic) {
            return <ClassicCategory config={config}>
                <div className="category-layout">
                    <div className="category-layout__main"><CategoryStates status={status} error={getCategoryLoadError(config.path, error)} onRetry={retry} /></div>
                    <CategorySidebar config={config} />
                </div>
            </ClassicCategory>;
        }
        return <main id="main-content" tabIndex={-1} className="container sec-page">
            <CategoryStates status={status} error={error} onRetry={retry} />
        </main>;
    }
    return <CategoryView config={config} articles={viewArticles} freshness={freshness} onRetry={retry} />;
}

function ClassicCategory({ config, freshness, onRetry, ...content }: { config: CategoryConfig; freshness?: CategoryFreshnessMeta | null; onRetry?: () => void } & (
    { articles: CategoryArticle[] } | { children: React.ReactNode }
)) {
    const [searchParams] = useSearchParams();
    const articles = 'articles' in content ? content.articles : [];
    const availableSubcategories = 'articles' in content
        ? config.subcategories.filter((label) => articles.some((article) => article.section === label))
        : config.subcategories;
    const requestedSection = config.filterSections ? searchParams.get('muc') || '' : '';
    const activeSection = requestedSection && availableSubcategories.includes(requestedSection) ? requestedSection : '';
    const effectiveConfig = availableSubcategories.length === config.subcategories.length
        ? config
        : { ...config, subcategories: availableSubcategories };
    const showNav = availableSubcategories.length > 0;
    const showCuratedNotice = freshness?.dataSource === 'curated-snapshot'
        || (!freshness && articles.length > 0 && articles.every((article) => !article.sourceUrl));
    return <main id="main-content" tabIndex={-1} data-desk={hasCategorySourceNotice(config.path) ? config.slug : undefined} className={`category-page${config.filterSections ? ' category-page--filterable' : ''}`}>
        <CategoryHeader config={config} />{showNav && <CategoryNavigation config={effectiveConfig} activeSection={activeSection} />}
        <FreshnessBanner freshness={freshness} onRetry={onRetry} />
        {showCuratedNotice && (
            <div className="category-source-note"><strong>{hasCategorySourceNotice(config.path) ? categorySourceNoticeTitle : categoryMessages.demo}</strong><p>{config.demoDescription || categoryMessages.demoDescription}</p></div>
        )}
        {'children' in content ? content.children
            : <ClassicContent key={activeSection} config={effectiveConfig} articles={content.articles} activeSection={activeSection} />}
    </main>;
}

function ClassicContent({ config, articles, activeSection }: ViewProps & { activeSection: string }) {
    const pageSize = config.pageSize ?? 6;
    const location = useLocation();
    const navigate = useNavigate();
    const [localCount, setLocalCount] = useState(pageSize);
    const restoreScroll = hasCategoryScrollRestoration(config.path);
    useCategoryScrollRestoration(restoreScroll);
    const listState = location.state as CategoryListState | null;
    const visibleCount = restoreScroll ? listState?.visibleCount ?? pageSize : localCount;
    const options = useMemo(() => ({ section: activeSection, featuredCount: config.featuredCount, pageSize, visibleCount }), [activeSection, config.featuredCount, pageSize, visibleCount]);
    const page = selectCategoryPage(articles, options);

    function loadMore() {
        const nextCount = Math.min(visibleCount + pageSize, page.listTotal);
        if (restoreScroll) {
            const { pathname, search, hash } = location;
            void navigate({ pathname, search, hash }, {
                replace: true,
                preventScrollReset: true,
                state: { visibleCount: nextCount, scrollKey: getScrollKey(location) } satisfies CategoryListState,
            });
        } else {
            setLocalCount(nextCount);
        }
    }

    return <div className="category-layout">
        <div className="category-layout__main">
            {!activeSection && <FeaturedArticle articles={page.featured} layout={config.featuredLayout} />}
            {activeSection && <p className="category-filter-result" role="status">{page.total} bài viết · {activeSection}</p>}
            {!page.total && <CategoryEmpty />}
            <CategoryNewsList articles={page.visibleArticles} totalCount={page.listTotal} config={activeSection ? { ...config, listTitle: activeSection } : config} visibleCount={visibleCount} onLoadMore={loadMore} />
        </div>
        <CategorySidebar config={config} articles={config.filterSections ? page.sidebar : undefined} />
    </div>;
}

function SectionCategory({ config, articles, freshness, onRetry }: ViewProps) {
    const [params, setParams] = useSearchParams();
    const [today] = useState(() => new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    const isThoiSu = config.layout === 'thoi-su';
    const presentSections = config.subcategories.filter((name) => articles.some((article) => article.section === name));
    const tabs = isThoiSu
        ? (presentSections.includes('Mới nhất') ? presentSections : ['Mới nhất', ...presentSections])
        : ['Tất cả', ...presentSections];

    const tab = Math.max(0, tabs.indexOf(params.get('muc') ?? ''));
    function setTab(index: number) {
        const next = new URLSearchParams(params);
        if (index) next.set('muc', tabs[index]);
        else next.delete('muc');
        setParams(next, { preventScrollReset: true });
    }
    const selectedSection = tabs[tab];
    const selectedArticles = tab === 0 ? articles : articles.filter((article) => article.section === selectedSection);
    const items = selectedArticles.map((article) => toSectionArticle(article, config.path));
    return <main id="main-content" tabIndex={-1} className="container sec-page">
        {isThoiSu && (
            <nav className="sec-crumb" aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link><span>/</span><span>{config.title}</span>
            </nav>
        )}
        {isThoiSu ? (
            <SectionHeader title={config.title} desc={config.description} date={today} tabs={tabs} active={tab} onTab={setTab} />
        ) : (
            <SectionHeader title={config.title} tabs={tabs} active={tab} onTab={setTab} />
        )}
        <FreshnessBanner freshness={freshness} onRetry={onRetry} />
        {(freshness?.dataSource === 'curated-snapshot' || (!freshness && articles.length > 0 && articles.every((article) => !article.sourceUrl))) && (
            <div className="category-source-note"><strong>{categoryMessages.demo}</strong><p>{categoryMessages.demoDescription}</p></div>
        )}
        {items.length === 0 ? <CategoryEmpty /> : isThoiSu
            ? <ThoiSuLayout key={tab} categoryTitle={config.title} articles={items} hot={items.slice(0, 4)} />
            : <MagazineLayout articles={items} />}
    </main>;
}

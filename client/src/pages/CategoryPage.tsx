import type { CategoryArticle, CategoryConfig } from '../types/category.ts';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import CategoryHeader from '../components/category/CategoryHeader.tsx';
import CategoryNavigation from '../components/category/CategoryNavigation.tsx';
import FeaturedArticle from '../components/category/FeaturedArticle.tsx';
import CategoryNewsList from '../components/category/CategoryNewsList.tsx';
import CategoryEmpty from '../components/category/CategoryEmpty.tsx';
import CategorySidebar from '../components/category/CategorySidebar.tsx';
import CategoryStates from '../components/category/CategoryStates.tsx';
import SectionHeader from '../components/section/SectionHeader.tsx';
import ThoiSuLayout from '../components/section/ThoiSuLayout.tsx';
import MagazineLayout from '../components/section/MagazineLayout.tsx';
import { toSectionArticle } from '../components/section/toSectionArticle.ts';
import { useCategoryNews } from '../hooks/useCategoryNews.ts';
import '../styles/section.css';

const TODAY = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

type ViewProps = { config: CategoryConfig; articles: CategoryArticle[] };

export default function CategoryPage({ config }: { config: CategoryConfig }) {
    const { status, data: articles, error, retry } = useCategoryNews(config.slug);
    useEffect(() => {
        const previousTitle = document.title;
        document.title = config.pageTitle;
        return () => { document.title = previousTitle; };
    }, [config.pageTitle]);
    if (status !== 'ready') return <main id="main-content" className="category-page">
        <CategoryHeader config={config} />
        <CategoryStates status={status} error={error} onRetry={retry} />
    </main>;
    return config.layout === 'classic'
        ? <ClassicCategory key={config.slug} config={config} articles={articles} />
        : <SectionCategory key={config.slug} config={config} articles={articles} />;
}

function ClassicCategory({ config, articles }: ViewProps) {
    const [searchParams] = useSearchParams();
    const hasSectionLabels = articles.some((article) => config.subcategories.includes(article.section));
    const activeSection = config.filterSections && hasSectionLabels ? searchParams.get('muc') || '' : '';
    const filteredArticles = activeSection ? articles.filter((article) => article.section === activeSection) : articles;
    return <main id="main-content" className={`category-page${config.filterSections ? ' category-page--filterable' : ''}`}>
        <CategoryHeader config={config} />{config.filterSections && hasSectionLabels && <CategoryNavigation config={config} activeSection={activeSection} />}
        {filteredArticles.length === 0 ? <CategoryEmpty /> : <ClassicContent key={activeSection} config={config} articles={filteredArticles} activeSection={activeSection} />}
    </main>;
}

function ClassicContent({ config, articles, activeSection }: ViewProps & { activeSection: string }) {
    const featuredCount = activeSection ? 0 : config.featuredCount ?? 4;
    const pageSize = config.pageSize ?? 6;
    const [visibleCount, setVisibleCount] = useState(pageSize);
    const sidebarArticles = articles.slice(featuredCount + pageSize, featuredCount + pageSize + 3);
    return <div className="category-layout">
        <div className="category-layout__main">
            {!activeSection && <FeaturedArticle articles={articles.slice(0, featuredCount)} layout={config.featuredLayout} />}
            {activeSection && <p className="category-filter-result" role="status">{articles.length} bài viết · {activeSection}</p>}
            <CategoryNewsList articles={articles.slice(featuredCount)} config={activeSection ? { ...config, listTitle: activeSection } : config} visibleCount={visibleCount} onLoadMore={() => setVisibleCount((count) => Math.min(count + pageSize, articles.length - featuredCount))} />
        </div>
        <CategorySidebar config={config} articles={config.filterSections ? sidebarArticles.length ? sidebarArticles : articles.slice(0, 3) : undefined} />
    </div>;
}

function SectionCategory({ config, articles }: ViewProps) {
    const [tab, setTab] = useState(0);
    const isThoiSu = config.layout === 'thoi-su';
    const tabs = isThoiSu ? [...config.subcategories] : ['Tất cả', ...config.subcategories];

    const selectedSection = tabs[tab];
    const selectedArticles = tab === 0 ? articles : isThoiSu && selectedSection === 'Nổi bật'
        ? articles.slice(0, 4) : articles.filter((article) => article.section === selectedSection);
    const items = selectedArticles.map(toSectionArticle);
    return <main id="main-content" className="container sec-page">
        {isThoiSu && (
            <nav className="sec-crumb" aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link><span>/</span><span>{config.title}</span>
            </nav>
        )}
        {isThoiSu ? (
            <SectionHeader title={config.title} desc={config.description} date={TODAY} tabs={tabs} active={tab} onTab={setTab} />
        ) : (
            <SectionHeader title={config.title} tabs={tabs} active={tab} onTab={setTab} />
        )}
        {items.length === 0 ? <CategoryEmpty /> : isThoiSu
            ? <ThoiSuLayout key={tab} articles={items} hot={items.slice(0, 4)} />
            : <MagazineLayout articles={items} />}
    </main>;
}

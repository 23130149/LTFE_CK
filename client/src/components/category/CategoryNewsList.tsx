import { useEffect, useRef } from 'react';
import type { CategoryArticle, CategoryConfig } from '../../types/category.ts';
import CategoryArticleCard from './CategoryArticleCard.tsx';
import { categoryMessages } from '../../config/categoryConfig.ts';

export default function CategoryNewsList({ articles, config, visibleCount, onLoadMore, totalCount = articles.length }: { articles: CategoryArticle[]; config: CategoryConfig; visibleCount: number; onLoadMore: () => void; totalCount?: number }) {
    const items = useRef<HTMLDivElement>(null);
    const focusIndex = useRef<number | null>(null);
    useEffect(() => {
        if (focusIndex.current === null) return;
        const link = items.current?.children.item(focusIndex.current)?.querySelector<HTMLAnchorElement>('h3 a');
        if (!link) return;
        focusIndex.current = null;
        link.focus();
    }, [articles, visibleCount]);

    if (!articles.length) return null;
    const shown = articles.slice(0, visibleCount);
    return <section className="category-news" aria-labelledby="category-news-title">
        <h2 id="category-news-title">{config.listTitle}</h2>
        <div ref={items} className="category-news__items">{shown.map((article) => <CategoryArticleCard key={article.id} article={article} />)}</div>
        <div className="category-news__more">{config.filterSections && <p className="category-news__count" role="status">Đang hiển thị {Math.min(visibleCount, totalCount)} / {totalCount} bài trong danh sách</p>}{visibleCount < totalCount ? <button type="button" onClick={event => {
            if (event.detail === 0) focusIndex.current = shown.length;
            onLoadMore();
        }}>{categoryMessages.more}<span aria-hidden="true"> ↓</span></button> : <p role="status">{categoryMessages.end}</p>}</div>
    </section>;
}

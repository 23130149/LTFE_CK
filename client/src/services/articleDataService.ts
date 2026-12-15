import type { Article } from '../types/Article.ts';

export const newsWithContentPath = '/api/news?withContent=true';

function stringList(value: unknown): string[] | undefined {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : undefined;
}

export function normalizeArticles(value: unknown): Article[] {
    if (!Array.isArray(value)) throw new Error('Dữ liệu tin không hợp lệ');
    const ids = new Set<number>();
    return value.map((item: unknown) => {
        if (item === null || typeof item !== 'object' || !('id' in item) || !('title' in item)
            || typeof item.id !== 'number' || !Number.isSafeInteger(item.id) || item.id < 1 || typeof item.title !== 'string'
            || !item.title.trim() || ids.has(item.id)) throw new Error('Dữ liệu tin không hợp lệ');
        ids.add(item.id);
        return {
            id: item.id, title: item.title,
            sapo: 'sapo' in item && typeof item.sapo === 'string' ? item.sapo : '',
            zone: 'zone' in item && typeof item.zone === 'string' ? item.zone : '',
            time: 'time' in item && typeof item.time === 'string' ? item.time : '',
            image: 'image' in item && typeof item.image === 'string' ? item.image : '',
            publishedAt: 'publishedAt' in item && typeof item.publishedAt === 'string' ? item.publishedAt : undefined,
            content: 'content' in item ? stringList(item.content) : undefined,
            topics: 'topics' in item ? stringList(item.topics) : undefined,
            demoViews: 'demoViews' in item && typeof item.demoViews === 'number' && Number.isSafeInteger(item.demoViews) && item.demoViews >= 0
                ? item.demoViews : undefined,
            guide: 'guide' in item && item.guide === true,
            sourceUrl: 'sourceUrl' in item && typeof item.sourceUrl === 'string' ? item.sourceUrl : undefined,
            contentSource: 'contentSource' in item && item.contentSource === 'article-page' ? 'article-page' : 'rss-summary',
        };
    });
}

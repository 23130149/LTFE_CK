import type { Article } from '../types/Article.ts';

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

export function normalizeNews(value: unknown): Article[] {
    if (!Array.isArray(value)) throw new Error('Dữ liệu tin tức không hợp lệ.');
    const ids = new Set<number>();
    return value.map((item): Article => {
        if (!record(item) || !Number.isSafeInteger(item.id) || Number(item.id) <= 0 || ids.has(Number(item.id))) {
            throw new Error('Dữ liệu tin tức không hợp lệ.');
        }
        const title = text(item.title), zone = text(item.zone), sapo = text(item.sapo);
        if (!title || !zone) throw new Error('Dữ liệu tin tức không hợp lệ.');
        ids.add(Number(item.id));
        return {
            id: Number(item.id), title, zone, sapo, time: text(item.time), image: text(item.image),
            canonicalPath: /^\/[a-z-]+\/bai\/[\w%-]+$/.test(text(item.canonicalPath)) ? text(item.canonicalPath) : undefined,
            publishedAt: text(item.publishedAt) || undefined,
            content: Array.isArray(item.content) ? item.content.map(text).filter(Boolean) : [],
            demoViews: Number.isSafeInteger(item.demoViews) && Number(item.demoViews) >= 0 ? Number(item.demoViews) : 0,
            guide: item.guide === true,
            topics: Array.isArray(item.topics) ? item.topics.map(text).filter(Boolean) : [],
        };
    });
}

export async function fetchNews(signal?: AbortSignal): Promise<Article[]> {
    const response = await fetch('/api/news?withContent=true', { signal });
    if (!response.ok) throw new Error(`API tin tức trả về lỗi ${response.status}.`);
    return normalizeNews(await response.json());
}

import type { Article } from '../types/Article.ts';

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

function validTimestamp(value: string) {
    const date = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
    return date && Number.isFinite(Date.parse(value)) && new Date(date[1]).toISOString().startsWith(date[1]);
}

function publicationTime(item: Record<string, unknown>) {
    const iso = text(item.publishedAt);
    if (validTimestamp(iso)) return iso;
    const parts = text(item.time).match(/^(\d{2}:\d{2}) (\d{2})\/(\d{2})\/(\d{4})$/);
    if (!parts) return undefined;
    const date = `${parts[4]}-${parts[3]}-${parts[2]}T${parts[1]}:00+07:00`;
    return validTimestamp(date) ? date : undefined;
}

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
            publishedAt: publicationTime(item),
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

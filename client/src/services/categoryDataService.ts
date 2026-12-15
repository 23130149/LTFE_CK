import { categoryMessages } from '../config/categoryConfig.ts';
import type { CategoryArticle } from '../types/category.ts';

export class CategoryDataError extends Error {
    constructor() { super(categoryMessages.invalidData); this.name = 'CategoryDataError'; }
}
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object';

function safeImageSource(value: unknown): string {
    const source = text(value);
    if (source.startsWith('/images/')) return source;
    try { const url = new URL(source); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
    catch { return ''; }
}

function safeSourceUrl(value: unknown): string | undefined {
    try {
        const url = new URL(text(value));
        return url.protocol === 'https:' && (url.hostname === 'tuoitre.vn' || url.hostname.endsWith('.tuoitre.vn')) ? url.href : undefined;
    } catch { return undefined; }
}

export function normalizeCategoryArticles(value: unknown): CategoryArticle[] {
    if (!Array.isArray(value)) throw new CategoryDataError();
    const ids = new Set<string>();
    return value.map((item: unknown) => {
        if (!isRecord(item)) throw new CategoryDataError();
        const id = text(item.id), title = text(item.title);
        if (!id || !title || ids.has(id)) throw new CategoryDataError();
        ids.add(id);
        const date = text(item.publishedAt);
        const image = isRecord(item.image) ? item.image : undefined;
        const path = text(item.path);
        return { id, title, summary: text(item.summary) || categoryMessages.missingSummary,
            section: text(item.section), publishedAt: date && Number.isFinite(Date.parse(date)) ? date : '',
            path: /^\/[a-z0-9][a-z0-9/-]*$/.test(path) ? path : undefined,
            content: Array.isArray(item.content) ? item.content.map(text).filter(Boolean) : undefined,
            sourceUrl: safeSourceUrl(item.sourceUrl),
            contentSource: item.contentSource === 'article-page' ? 'article-page' : 'rss-summary',
            image: { src: safeImageSource(image?.src), alt: text(image?.alt) || title } };
    });
}

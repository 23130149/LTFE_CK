import { categoryMessages, educationConfig, realEstateConfig, healthConfig, factCheckConfig, thoiSuConfig, theGioiConfig, phapLuatConfig, kinhDoanhConfig, congNgheConfig } from '../config/categoryConfig.ts';
import type { CategoryArticle, CategoryFreshnessMeta, CategoryLoadOptions, CategorySources } from '../types/category.ts';
import { EDITORIAL_API_SLUGS } from '../data/editorialSections.ts';
import { parseResponseFreshness } from './newsDataService.ts';

export class CategoryDataError extends Error {
    constructor() { super(categoryMessages.invalidData); this.name = 'CategoryDataError'; }
}
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

const NON_IMAGE_MEDIA_RE = /\.(?:mp4|m3u8|webm|mov|mkv|avi|flv|wmv|mp3|wav|ogg|m4a|aac|pdf|zip)(?:$|[?#])/i;

function safeImageSource(value: unknown): string {
    const source = text(value);
    if (!source || NON_IMAGE_MEDIA_RE.test(source)) return '';
    if (source.startsWith('/images/')) return source;
    try {
        const url = new URL(source);
        if (NON_IMAGE_MEDIA_RE.test(url.pathname)) return '';
        return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
    } catch { return ''; }
}

function safeSourceUrl(value: unknown): string | undefined {
    const raw = text(value);
    if (!raw) return undefined;
    try {
        const url = new URL(raw);
        return url.protocol === 'https:' && (url.hostname === 'tuoitre.vn' || url.hostname.endsWith('.tuoitre.vn'))
            ? url.href : undefined;
    } catch { return undefined; }
}

function parseDataSource(value: unknown): CategoryArticle['dataSource'] {
    return value === 'rss' || value === 'rss-cache' || value === 'curated-snapshot' ? value : undefined;
}

export function normalizeCategoryArticles(value: unknown): CategoryArticle[] {
    if (!Array.isArray(value)) throw new CategoryDataError();
    const seenById = new Map<string, CategoryArticle>();
    const items: CategoryArticle[] = [];
    let droppedInvalid = 0;
    let duplicateCollisions = 0;
    for (const item of value) {
        if (!isRecord(item)) {
            droppedInvalid += 1;
            continue;
        }
        const id = text(item.id), title = text(item.title);
        if (!id || !title) {
            droppedInvalid += 1;
            continue;
        }
        const existing = seenById.get(id);
        if (existing) {
            const incomingSourceUrl = safeSourceUrl(item.sourceUrl);
            const sameIdentity = (existing.sourceUrl && existing.sourceUrl === incomingSourceUrl)
                || existing.title === title;
            if (!sameIdentity) {
                duplicateCollisions += 1;
            }
            continue;
        }
        const date = text(item.publishedAt);
        const image = isRecord(item.image) ? item.image : undefined;
        const path = text(item.path);
        const canonicalPath = text(item.canonicalPath);
        const sourceUrl = safeSourceUrl(item.sourceUrl);
        const author = text(item.author) || undefined;
        const dataSource = parseDataSource(item.dataSource);
        const numericId = Number.isSafeInteger(item.numericId) && Number(item.numericId) > 0 ? Number(item.numericId) : undefined;
        const normalized: CategoryArticle = {
            id,
            numericId,
            title,
            summary: text(item.summary) || (sourceUrl ? '' : categoryMessages.missingSummary),
            section: text(item.section),
            publishedAt: date && Number.isFinite(Date.parse(date)) ? date : '',
            path: /^\/[a-z0-9][a-z0-9/-]*$/.test(path) ? path : undefined,
            canonicalPath: /^\/[a-z-]+\/bai\/[\w%-]+$/.test(canonicalPath) ? canonicalPath : undefined,
            content: Array.isArray(item.content) ? item.content.map(text).filter(Boolean) : undefined,
            sourceUrl,
            author,
            dataSource,
            image: { src: safeImageSource(image?.src), alt: text(image?.alt) || title },
        };
        seenById.set(id, normalized);
        items.push(normalized);
    }
    if (value.length > 0 && items.length === 0) {
        throw new CategoryDataError();
    }
    if (droppedInvalid > 0 || duplicateCollisions > 0) {
        console.warn(`[categoryDataService] Bỏ qua ${droppedInvalid} bản ghi không hợp lệ và ${duplicateCollisions} xung đột ID trùng.`);
    }
    return items;
}

export interface CategoryLoadPayload {
    articles: CategoryArticle[];
    freshness: CategoryFreshnessMeta;
}

export function createCategoryDataService(sources: CategorySources) {
    return async (slug: string, { signal }: CategoryLoadOptions = {}): Promise<CategoryArticle[]> => {
        signal?.throwIfAborted();
        if (!Object.hasOwn(sources, slug) || typeof sources[slug] !== 'function') throw new CategoryDataError();
        const data = await sources[slug]({ signal });
        signal?.throwIfAborted();
        return normalizeCategoryArticles(data);
    };
}

const fetchCategoryFromApiWithMeta = async (slug: string, signal?: AbortSignal): Promise<CategoryLoadPayload> => {
    const response = await fetch(`/api/categories/${encodeURIComponent(slug)}`, { signal });
    if (!response.ok) throw new Error(categoryMessages.errorDescription);
    const freshness = parseResponseFreshness(response.headers);
    try {
        const raw = await response.json();
        return { articles: normalizeCategoryArticles(raw), freshness };
    } catch (error) {
        signal?.throwIfAborted();
        if (error instanceof SyntaxError) throw new CategoryDataError();
        throw error;
    }
};

export async function fetchSingleCategoryArticle(id: string, signal?: AbortSignal): Promise<CategoryArticle | null> {
    const response = await fetch(`/api/article/${encodeURIComponent(id)}`, { signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(categoryMessages.errorDescription);
    const raw = await response.json();
    return normalizeCategoryArticles([raw])[0] ?? null;
}

export const API_CATEGORY_SLUGS: readonly string[] = [
    thoiSuConfig.slug, theGioiConfig.slug, phapLuatConfig.slug, kinhDoanhConfig.slug, congNgheConfig.slug, educationConfig.slug,
    realEstateConfig.slug, healthConfig.slug, factCheckConfig.slug,
    ...EDITORIAL_API_SLUGS,
];

export const loadCategoryNews = createCategoryDataService(
    Object.fromEntries(API_CATEGORY_SLUGS.map((slug) => [
        slug, async ({ signal }: CategoryLoadOptions) => (await fetchCategoryFromApiWithMeta(slug, signal)).articles,
    ])),
);

export async function loadCategoryNewsWithMeta(slug: string, { signal }: CategoryLoadOptions = {}): Promise<CategoryLoadPayload> {
    signal?.throwIfAborted();
    if (!API_CATEGORY_SLUGS.includes(slug)) throw new CategoryDataError();
    const payload = await fetchCategoryFromApiWithMeta(slug, signal);
    signal?.throwIfAborted();
    return payload;
}

import type { Article, FreshnessMeta } from '../types/Article.ts';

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

function safeSourceUrl(value: unknown): string | undefined {
    const raw = text(value);
    if (!raw) return undefined;
    try {
        const url = new URL(raw);
        return url.protocol === 'https:' && (url.hostname === 'tuoitre.vn' || url.hostname.endsWith('.tuoitre.vn'))
            ? url.href : undefined;
    } catch { return undefined; }
}

function parseDataSource(value: unknown): Article['dataSource'] {
    return value === 'rss' || value === 'rss-cache' || value === 'curated-snapshot' ? value : undefined;
}

export function parseResponseFreshness(headers: Headers): FreshnessMeta {
    const rawSource = headers.get('x-data-source');
    const dataSource: FreshnessMeta['dataSource'] =
        rawSource === 'rss' || rawSource === 'rss-cache' || rawSource === 'curated-snapshot'
            ? rawSource
            : 'curated-snapshot';
    const stale = headers.get('x-data-stale') === 'true';
    const refreshStatus = headers.get('x-refresh-status') || (dataSource === 'rss' ? 'fresh' : 'curated-only');
    const lastSuccessfulFetchAt = headers.get('x-last-fetch-at') || null;
    const emptyFeed = headers.get('x-feed-empty') === 'true';
    return {
        dataSource,
        stale,
        refreshStatus,
        lastSuccessfulFetchAt,
        emptyFeed,
        fetchedAt: Date.now(),
        networkError: false,
    };
}

const NON_IMAGE_MEDIA_RE = /\.(?:mp4|m3u8|webm|mov|mkv|avi|flv|wmv|mp3|wav|ogg|m4a|aac|pdf|zip)(?:$|[?#])/i;

function safeNewsImage(raw: string): string {
    if (!raw || NON_IMAGE_MEDIA_RE.test(raw)) return '';
    if (raw.startsWith('/images/')) return raw;
    try {
        const url = new URL(raw);
        if (NON_IMAGE_MEDIA_RE.test(url.pathname)) return '';
        return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

export function normalizeSingleArticle(item: unknown): Article | null {
    if (!record(item)) return null;
    const idNum = Number.isSafeInteger(item.id) && Number(item.id) > 0
        ? Number(item.id)
        : (Number.isSafeInteger(item.numericId) && Number(item.numericId) > 0 ? Number(item.numericId) : 0);
    if (!idNum) return null;
    const title = text(item.title);
    const zone = text(item.zone) || text(item.section);
    const sapo = text(item.sapo) || text(item.summary);
    if (!title || !zone) return null;
    const imageField = typeof item.image === 'string'
        ? text(item.image)
        : (record(item.image) ? text(item.image.src) : '');
    const rssId = text(item.rssId) || (typeof item.id === 'string' && item.id.startsWith('rss-') ? item.id : undefined);
    const canonical = text(item.canonicalPath) || text(item.path);
    return {
        id: idNum,
        rssId,
        title,
        zone,
        sapo,
        time: text(item.time),
        image: safeNewsImage(imageField),
        canonicalPath: /^\/[a-z-]+\/bai\/[\w%-]+$/.test(canonical) ? canonical : undefined,
        publishedAt: publicationTime(item),
        content: Array.isArray(item.content) ? item.content.map(text).filter(Boolean) : [],
        demoViews: Number.isSafeInteger(item.demoViews) && Number(item.demoViews) >= 0 ? Number(item.demoViews) : 0,
        guide: item.guide === true,
        topics: Array.isArray(item.topics) ? item.topics.map(text).filter(Boolean) : [],
        sourceUrl: safeSourceUrl(item.sourceUrl),
        author: text(item.author) || undefined,
        dataSource: parseDataSource(item.dataSource),
    };
}

export function normalizeNews(value: unknown): Article[] {
    if (!Array.isArray(value)) throw new Error('Dữ liệu tin tức không hợp lệ.');
    const seenById = new Map<number, Article>();
    const items: Article[] = [];
    let droppedInvalid = 0;
    let duplicateCollisions = 0;
    for (const item of value) {
        const normalized = normalizeSingleArticle(item);
        if (!normalized) {
            droppedInvalid += 1;
            continue;
        }
        const existing = seenById.get(normalized.id);
        if (existing) {
            const sameIdentity = (existing.sourceUrl && existing.sourceUrl === normalized.sourceUrl)
                || (existing.rssId && existing.rssId === normalized.rssId)
                || existing.title === normalized.title;
            if (!sameIdentity) {
                duplicateCollisions += 1;
            }
            continue;
        }
        seenById.set(normalized.id, normalized);
        items.push(normalized);
    }
    if (value.length > 0 && items.length === 0) {
        throw new Error('Dữ liệu tin tức không hợp lệ.');
    }
    if (droppedInvalid > 0 || duplicateCollisions > 0) {
        console.warn(`[newsDataService] Bỏ qua ${droppedInvalid} bản ghi không hợp lệ và ${duplicateCollisions} xung đột ID trùng.`);
    }
    return items;
}

export async function fetchNewsWithMeta(signal?: AbortSignal): Promise<{ articles: Article[]; freshness: FreshnessMeta }> {
    const response = await fetch('/api/news?withContent=true', { signal });
    if (!response.ok) throw new Error(`API tin tức trả về lỗi ${response.status}.`);
    const freshness = parseResponseFreshness(response.headers);
    const articles = normalizeNews(await response.json());
    return { articles, freshness };
}

export async function fetchNews(signal?: AbortSignal): Promise<Article[]> {
    const { articles } = await fetchNewsWithMeta(signal);
    return articles;
}

export async function fetchArticleById(id: string, signal?: AbortSignal): Promise<Article | null> {
    const response = await fetch(`/api/article/${encodeURIComponent(id)}`, { signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`API chi tiết tin trả về lỗi ${response.status}.`);
    return normalizeSingleArticle(await response.json());
}

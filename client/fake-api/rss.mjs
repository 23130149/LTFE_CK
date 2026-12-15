import { createHash } from 'node:crypto';

const FEEDS = Object.freeze({
    home: { title: 'Trang chủ', url: 'https://tuoitre.vn/home.rss' },
    video: { title: 'Video', url: 'https://tuoitre.vn/video.rss' },
    'thoi-su': { title: 'Thời sự', url: 'https://tuoitre.vn/thoi-su.rss' },
    'the-gioi': { title: 'Thế giới', url: 'https://tuoitre.vn/the-gioi.rss' },
    'phap-luat': { title: 'Pháp luật', url: 'https://tuoitre.vn/phap-luat.rss' },
    'kinh-doanh': { title: 'Kinh doanh', url: 'https://tuoitre.vn/kinh-doanh.rss' },
    'cong-nghe': { title: 'Công nghệ', url: 'https://tuoitre.vn/cong-nghe.rss' },
    xe: { title: 'Xe', url: 'https://tuoitre.vn/xe.rss' },
    'du-lich': { title: 'Du lịch', url: 'https://tuoitre.vn/du-lich.rss' },
    'van-hoa': { title: 'Văn hóa', url: 'https://tuoitre.vn/van-hoa.rss' },
    'giai-tri': { title: 'Giải trí', url: 'https://tuoitre.vn/giai-tri.rss' },
    'the-thao': { title: 'Thể thao', url: 'https://tuoitre.vn/the-thao.rss' },
    'giao-duc': { title: 'Giáo dục', url: 'https://tuoitre.vn/giao-duc.rss' },
    'nha-dat': { title: 'Nhà đất', url: 'https://tuoitre.vn/nha-dat.rss' },
    'suc-khoe': { title: 'Sức khỏe', url: 'https://tuoitre.vn/suc-khoe.rss' },
    'gia-that': { title: 'Giả - Thật', url: 'https://tuoitre.vn/gia-that.rss' },
});

const EDITORIAL_SLUGS = Object.freeze(['xe', 'du-lich', 'van-hoa', 'giai-tri', 'the-thao']);
const CACHE_MS = 3 * 60 * 1000;
const ERROR_CACHE_MS = 30 * 1000;
const cache = new Map();
const errorCache = new Map();
const pending = new Map();
let zoneIndexCache;
let zoneIndexExpiresAt = 0;
let zoneIndexPending;

function decodeXml(value = '') {
    return value
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
        .replace(/&nbsp;/gi, ' ')
        .replace(/&quot;/gi, '"')
        .replace(/&apos;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&amp;/gi, '&');
}

function textContent(value = '') {
    return decodeXml(value)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|div|li)>/gi, '\n')
        .replace(/<[^>]*>/g, ' ')
        .replace(/[\t ]+/g, ' ')
        .replace(/\s*\n\s*/g, '\n')
        .trim();
}

function tag(item, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = item.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
    return match ? decodeXml(match[1]).trim() : '';
}

function attribute(item, tagName, attributeName) {
    const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedAttribute = attributeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = item.match(new RegExp(`<${escapedTag}\\b[^>]*\\b${escapedAttribute}=(['"])(.*?)\\1`, 'i'));
    return match ? decodeXml(match[2]).trim() : '';
}

function stableHash(value) {
    const prefix = createHash('sha256').update(value).digest('hex').slice(0, 13);
    return Number.parseInt(prefix, 16) || 1;
}

function safeSourceUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'https:'
            && (url.hostname === 'tuoitre.vn' || url.hostname.endsWith('.tuoitre.vn')) ? url.href : '';
    } catch {
        return '';
    }
}

function parsePubDate(value) {
    const date = new Date(value.replace(/[\u202f\u00a0]/g, ' '));
    return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function parseFeed(xml, feedSlug) {
    const feed = FEEDS[feedSlug];
    const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((match) => {
        const item = match[1];
        const title = textContent(tag(item, 'title'));
        const summary = textContent(tag(item, 'description'));
        const sourceUrl = safeSourceUrl(tag(item, 'link'));
        if (!title || !sourceUrl) return null;

        const image = attribute(item, 'enclosure', 'url')
            || attribute(item, 'media:content', 'url')
            || attribute(item, 'media:thumbnail', 'url');
        const publishedAt = parsePubDate(tag(item, 'pubDate'));
        const sourceId = tag(item, 'guid') || sourceUrl;
        const sourcePath = new URL(sourceUrl).pathname.split('/').filter(Boolean)[0] || feedSlug;
        const zone = FEEDS[sourcePath]?.title || feed.title;
        const id = stableHash(sourceId);

        return {
            id,
            rssId: String(id),
            title,
            summary,
            section: feed.title,
            zone,
            publishedAt,
            image: { src: image, alt: title },
            content: summary ? [summary] : [],
            sourceUrl,
        };
    }).filter(Boolean);

    if (items.length === 0) throw new Error(`RSS ${feedSlug} không có bài hợp lệ.`);
    return items;
}

export async function getRssArticles(feedSlug) {
    const feed = FEEDS[feedSlug];
    if (!feed) throw new Error(`Không có RSS cho chuyên mục ${feedSlug}.`);

    const cached = cache.get(feedSlug);
    if (cached && cached.expiresAt > Date.now()) return cached.items;
    const cachedError = errorCache.get(feedSlug);
    if (cachedError && cachedError.expiresAt > Date.now()) throw cachedError.error;
    if (pending.has(feedSlug)) return pending.get(feedSlug);

    const task = (async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
            const response = await fetch(feed.url, {
                signal: controller.signal,
                headers: { accept: 'application/rss+xml, application/xml, text/xml' },
            });
            if (!response.ok) throw new Error(`RSS ${feedSlug} trả về HTTP ${response.status}.`);
            const items = parseFeed(await response.text(), feedSlug);
            cache.set(feedSlug, { items, expiresAt: Date.now() + CACHE_MS });
            errorCache.delete(feedSlug);
            return items;
        } catch (error) {
            errorCache.set(feedSlug, { error, expiresAt: Date.now() + ERROR_CACHE_MS });
            throw error;
        } finally {
            clearTimeout(timeout);
            pending.delete(feedSlug);
        }
    })();

    pending.set(feedSlug, task);
    return task;
}

export function getEditorialSlugs() {
    return EDITORIAL_SLUGS;
}

export function getRssFeedTitle(feedSlug) {
    return FEEDS[feedSlug]?.title || 'Tuổi Trẻ';
}

// RSS trang chủ đôi khi không cho biết mục của bài qua URL, nên đối chiếu link với feed từng chuyên mục.
export async function getZoneIndex() {
    if (zoneIndexCache && zoneIndexExpiresAt > Date.now()) return zoneIndexCache;
    if (zoneIndexPending) return zoneIndexPending;
    zoneIndexPending = (async () => {
        const slugs = Object.keys(FEEDS).filter((slug) => slug !== 'home' && slug !== 'video');
        const results = await Promise.allSettled(slugs.map((slug) => getRssArticles(slug)));
        const index = new Map();
        results.forEach((result, position) => {
            if (result.status !== 'fulfilled') return;
            for (const item of result.value) {
                if (!index.has(item.sourceUrl)) index.set(item.sourceUrl, FEEDS[slugs[position]].title);
            }
        });
        zoneIndexCache = index;
        zoneIndexExpiresAt = Date.now() + CACHE_MS;
        return index;
    })().finally(() => { zoneIndexPending = undefined; });
    return zoneIndexPending;
}

export function getFeedSlugs() {
    return Object.keys(FEEDS);
}

export { textContent };


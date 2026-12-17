import { createHash } from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

export const AUTHORIZED_HOSTS = Object.freeze(['tuoitre.vn', 'cdn2.tuoitre.vn']);

export const FEEDS = Object.freeze({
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

export const EDITORIAL_SLUGS = Object.freeze(['xe', 'du-lich', 'van-hoa', 'giai-tri', 'the-thao']);
export const DEFAULT_CACHE_MS = 180_000;
export const DEFAULT_ERROR_CACHE_MS = 30_000;
export const DEFAULT_TIMEOUT_MS = 8_000;
export const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 3;
export const MAX_CONCURRENT_FETCHES = 2;

const TRACKING_PARAMS = new Set([
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid',
]);

export function isPrivateOrReservedIp(ip) {
    if (!net.isIP(ip)) return true;
    if (net.isIPv4(ip)) {
        const parts = ip.split('.').map(Number);
        const [a, b] = parts;
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 198 && (b === 18 || b === 19)) return true;
        if (a >= 224) return true;
        return false;
    }
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true;
    if (lower.startsWith('::ffff:')) {
        return isPrivateOrReservedIp(lower.slice(7));
    }
    return false;
}

export function isAuthorizedHost(hostname, allowedHosts = AUTHORIZED_HOSTS) {
    const host = String(hostname || '').toLowerCase();
    return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export async function validateFetchUrl(rawUrl, options = {}) {
    let parsed;
    try {
        parsed = new URL(rawUrl);
    } catch {
        throw new Error('URL RSS không hợp lệ.');
    }
    const allowTestHttp = Boolean(options.allowTestHttp);
    if (!allowTestHttp && parsed.protocol !== 'https:') {
        throw new Error(`Từ chối giao thức không an toàn: ${parsed.protocol}`);
    }
    if (allowTestHttp && !['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error(`Từ chối giao thức không hợp lệ: ${parsed.protocol}`);
    }
    if (parsed.username || parsed.password) {
        throw new Error('URL RSS không được chứa thông tin xác thực.');
    }
    if (!allowTestHttp) {
        const allowedHosts = options.allowedHosts || AUTHORIZED_HOSTS;
        if (!isAuthorizedHost(parsed.hostname, allowedHosts)) {
            throw new Error(`Tên miền không nằm trong danh sách cho phép: ${parsed.hostname}`);
        }
        if (net.isIP(parsed.hostname)) {
            if (isPrivateOrReservedIp(parsed.hostname)) {
                throw new Error('Từ chối địa chỉ IP nội bộ.');
            }
        } else {
            const lookup = options.dnsLookup || ((h) => dns.lookup(h, { all: true }));
            const records = await lookup(parsed.hostname);
            if (!Array.isArray(records) || records.length === 0) {
                throw new Error(`Không phân giải được DNS cho ${parsed.hostname}`);
            }
            for (const rec of records) {
                if (isPrivateOrReservedIp(rec.address)) {
                    throw new Error(`Chặn SSRF tới địa chỉ nội bộ (${rec.address}).`);
                }
            }
        }
    }
    return parsed.href;
}

export function decodeXml(value = '') {
    return String(value)
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&#x([\da-f]+);/gi, (_, code) => {
            const cp = Number.parseInt(code, 16);
            return cp >= 0x20 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
        })
        .replace(/&#(\d+);/g, (_, code) => {
            const cp = Number(code);
            return cp >= 0x20 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
        })
        .replace(/&nbsp;/gi, ' ')
        .replace(/&quot;/gi, '"')
        .replace(/&apos;|&#39;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&amp;/gi, '&');
}

export function textContent(value = '') {
    return String(value)
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|div|li)>/gi, '\n')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&#x([\da-f]+);/gi, (_, code) => {
            const cp = Number.parseInt(code, 16);
            return cp >= 0x20 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
        })
        .replace(/&#(\d+);/g, (_, code) => {
            const cp = Number(code);
            return cp >= 0x20 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
        })
        .replace(/&nbsp;/gi, ' ')
        .replace(/&quot;/gi, '"')
        .replace(/&apos;|&#39;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&amp;/gi, '&')
        .replace(/[\t ]+/g, ' ')
        .replace(/\s*\n\s*/g, '\n')
        .trim();
}

function readRawTag(block, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
    return match ? match[1].trim() : '';
}

function readTag(block, name) {
    const raw = readRawTag(block, name);
    return raw ? decodeXml(raw).trim() : '';
}

function readAttribute(block, tagName, attrName) {
    const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedAttr = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = block.match(new RegExp(`<${escapedTag}\\b[^>]*\\b${escapedAttr}=(['"])(.*?)\\1`, 'i'));
    return match ? decodeXml(match[2]).trim() : '';
}

export function normalizeCanonicalUrl(rawUrl, options = {}) {
    try {
        const parsed = new URL(String(rawUrl || '').trim());
        const allowTestHttp = Boolean(options.allowTestHttp);
        const isLoopbackTest = allowTestHttp && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
        if (!isLoopbackTest && parsed.protocol !== 'https:') return '';
        if (isLoopbackTest && !['http:', 'https:'].includes(parsed.protocol)) return '';
        if (!isLoopbackTest && !isAuthorizedHost(parsed.hostname, options.allowedHosts || ['tuoitre.vn'])) {
            return '';
        }
        parsed.hash = '';
        for (const key of [...parsed.searchParams.keys()]) {
            if (TRACKING_PARAMS.has(key.toLowerCase())) parsed.searchParams.delete(key);
        }
        return parsed.href;
    } catch {
        return '';
    }
}

const NON_IMAGE_EXT_RE = /\.(?:mp4|m3u8|webm|mov|mkv|avi|flv|wmv|mp3|wav|ogg|m4a|aac|pdf|zip|rar)(?:$|[?#])/i;

function isNonImageMediaUrl(rawUrl) {
    try {
        const parsed = new URL(String(rawUrl || '').trim());
        return NON_IMAGE_EXT_RE.test(parsed.pathname);
    } catch {
        return NON_IMAGE_EXT_RE.test(String(rawUrl || '').trim());
    }
}

function resolveCandidateImageUrl(rawUrl, baseUrl, options = {}) {
    const cleaned = decodeXml(String(rawUrl || '')).trim();
    if (!cleaned) return '';
    let resolved = cleaned;
    if (resolved.startsWith('//')) {
        resolved = `https:${resolved}`;
    } else if (resolved.startsWith('/') && baseUrl) {
        try {
            resolved = new URL(resolved, baseUrl).href;
        } catch {
            return '';
        }
    }
    if (isNonImageMediaUrl(resolved)) return '';
    return safeImageUrl(resolved, options);
}

function readTagAttributes(openTag) {
    const attrs = {};
    for (const m of openTag.matchAll(/\b([a-zA-Z_:][\w:.-]*)\s*=\s*(['"])(.*?)\2/g)) {
        attrs[m[1].toLowerCase()] = decodeXml(m[3]).trim();
    }
    return attrs;
}

export function extractThumbnailUrl(block, rawDesc, sourceUrl, options = {}) {
    // 1) <media:thumbnail> (supports both attribute url="..." AND inner text <media:thumbnail>https://...</media:thumbnail>, including inside <media:group>)
    for (const m of block.matchAll(/<media:thumbnail\b([^>]*?)(?:\/>|>([\s\S]*?)<\/media:thumbnail>)/gi)) {
        const attrs = readTagAttributes(m[1] || '');
        const candidate = attrs.url || (m[2] ? decodeXml(m[2]).trim() : '');
        const valid = resolveCandidateImageUrl(candidate, sourceUrl, options);
        if (valid) return valid;
    }

    // 2) <enclosure> — only accept entries whose MIME type (when present) is image/* and URL is not video/audio
    for (const m of block.matchAll(/<enclosure\b([^>]*?)\/?>/gi)) {
        const attrs = readTagAttributes(m[1] || '');
        const type = (attrs.type || '').toLowerCase();
        if (type && !type.startsWith('image/')) continue;
        const valid = resolveCandidateImageUrl(attrs.url, sourceUrl, options);
        if (valid) return valid;
    }

    // 3) <media:content> — explicitly reject video/audio medium or non-image MIME type (e.g. video/mp4)
    for (const m of block.matchAll(/<media:content\b([^>]*?)\/?>/gi)) {
        const attrs = readTagAttributes(m[1] || '');
        const type = (attrs.type || '').toLowerCase();
        const medium = (attrs.medium || '').toLowerCase();
        if (medium && medium !== 'image') continue;
        if (type && !type.startsWith('image/')) continue;
        const valid = resolveCandidateImageUrl(attrs.url, sourceUrl, options);
        if (valid) return valid;
    }

    // 4) Fallback: <img src="..."> inside decoded <description> / <summary>
    const decodedDesc = decodeXml(rawDesc || '');
    for (const m of decodedDesc.matchAll(/<img\b([^>]*?)\/?>/gi)) {
        const attrs = readTagAttributes(m[1] || '');
        const valid = resolveCandidateImageUrl(attrs.src || attrs['data-src'], sourceUrl, options);
        if (valid) return valid;
    }

    return '';
}

export function safeImageUrl(rawUrl, options = {}) {
    if (!rawUrl) return '';
    try {
        const parsed = new URL(String(rawUrl).trim());
        const allowTestHttp = Boolean(options.allowTestHttp);
        if (!allowTestHttp && parsed.protocol !== 'https:') return '';
        if (allowTestHttp && !['http:', 'https:'].includes(parsed.protocol)) return '';
        if (isNonImageMediaUrl(parsed.href)) return '';
        if (!allowTestHttp && !isAuthorizedHost(parsed.hostname, options.allowedHosts || AUTHORIZED_HOSTS)) {
            return '';
        }
        return parsed.href;
    } catch {
        return '';
    }
}

/**
 * Parses RSS publication dates reliably across both UTC (Linux Docker) and +07:00 hosts.
 * Tuoi Tre RSS emits "12/15/2026 11:36:00 PM" (Asia/Ho_Chi_Minh without TZ offset).
 */
export function parsePubDate(raw) {
    const cleaned = String(raw || '').replace(/[\u202f\u00a0]/g, ' ').trim();
    if (!cleaned) return '';
    const vnLocal = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i);
    if (vnLocal) {
        const month = Number(vnLocal[1]);
        const day = Number(vnLocal[2]);
        const year = Number(vnLocal[3]);
        let hour = Number(vnLocal[4]);
        const minute = Number(vnLocal[5]);
        const second = Number(vnLocal[6] || 0);
        const meridiem = vnLocal[7].toUpperCase();
        if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 1 || hour > 12 || minute > 59 || second > 59) {
            return '';
        }
        if (meridiem === 'PM' && hour < 12) hour += 12;
        if (meridiem === 'AM' && hour === 12) hour = 0;
        const pad = (n) => String(n).padStart(2, '0');
        const iso = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}+07:00`;
        const parsed = new Date(iso);
        if (Number.isNaN(parsed.getTime())) return '';
        // Guard against impossible calendar dates (e.g. Feb 31)
        const check = new Date(Date.UTC(year, month - 1, day));
        if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) {
            return '';
        }
        return parsed.toISOString();
    }
    const parsed = new Date(cleaned);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

export function buildArticleIdentity(guidOrUrl, canonicalUrl) {
    const key = String(guidOrUrl || canonicalUrl || '').trim();
    const digest = createHash('sha256').update(key).digest('hex');
    const id = `rss-${digest.slice(0, 12)}`;
    // Safe integer >= 100_000 so it never collides with curated static db.news IDs (1..48)
    const numericId = 100_000 + (Number.parseInt(digest.slice(0, 9), 16) % 900_000_000);
    return { id, numericId, fingerprint: digest.slice(0, 16) };
}

export function parseRssXml(xml, feedSlug, feeds = FEEDS, options = {}) {
    const raw = String(xml || '');
    if (!raw.trim()) throw new Error(`RSS ${feedSlug} rỗng.`);
    // Security: reject DTD / XML entity expansion declarations
    if (/<!(?:DOCTYPE|ENTITY)\b/i.test(raw)) {
        throw new Error(`RSS ${feedSlug} chứa khai báo DTD/ENTITY không được phép.`);
    }
    const isRss = /<rss\b[^>]*>/i.test(raw) && /<channel\b[^>]*>/i.test(raw) && /<\/channel>/i.test(raw);
    const isAtom = /<feed\b[^>]*>/i.test(raw) && /<\/feed>/i.test(raw);
    if (!isRss && !isAtom) {
        throw new Error(`RSS ${feedSlug} không phải XML RSS/Atom hợp lệ.`);
    }

    const feed = feeds[feedSlug] || { title: feedSlug };
    const blocks = isRss
        ? [...raw.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((m) => m[1])
        : [...raw.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)].map((m) => m[1]);

    const items = [];
    const seenKeys = new Set();
    const seenIds = new Set();

    for (const block of blocks) {
        const title = textContent(readTag(block, 'title'));
        const rawLink = isRss
            ? readTag(block, 'link')
            : readAttribute(block, 'link', 'href') || readTag(block, 'link');
        const sourceUrl = normalizeCanonicalUrl(rawLink, options);
        if (!title || !sourceUrl) continue;

        const guid = textContent(readTag(block, 'guid')) || textContent(readTag(block, 'id'));
        const dedupeKey = guid || sourceUrl;
        if (seenKeys.has(dedupeKey) || seenKeys.has(sourceUrl)) continue;
        seenKeys.add(dedupeKey);
        seenKeys.add(sourceUrl);

        const rawDesc = readRawTag(block, 'description') || readRawTag(block, 'summary');
        const summary = textContent(rawDesc);
        const imageSrc = extractThumbnailUrl(block, rawDesc, sourceUrl, options);
        const publishedAt = parsePubDate(readTag(block, 'pubDate') || readTag(block, 'updated') || readTag(block, 'published'));
        const author = textContent(readTag(block, 'author') || readTag(block, 'dc:creator'));

        let { id, numericId, fingerprint } = buildArticleIdentity(guid || sourceUrl, sourceUrl);
        let probe = 0;
        while (seenIds.has(id)) {
            probe += 1;
            ({ id, numericId, fingerprint } = buildArticleIdentity(`${guid || sourceUrl}#${probe}`, sourceUrl));
        }
        seenIds.add(id);

        let zone = feed.title;
        try {
            const firstPath = new URL(sourceUrl).pathname.split('/').filter(Boolean)[0] || '';
            if (feeds[firstPath] && firstPath !== 'home' && firstPath !== 'video') {
                zone = feeds[firstPath].title;
            }
        } catch {
            // Keep feed title
        }

        items.push({
            id,
            numericId,
            fingerprint,
            title,
            summary,
            section: feed.title,
            zone,
            publishedAt,
            author: author || undefined,
            image: { src: imageSrc, alt: title },
            content: [],
            sourceUrl,
            dataSource: 'rss',
        });
    }

    return {
        items,
        emptyFeed: blocks.length === 0,
        rawItemCount: blocks.length,
    };
}

function isXmlContentType(contentType) {
    const ct = String(contentType || '').toLowerCase().split(';')[0].trim();
    if (!ct) return true;
    return ct === 'application/rss+xml'
        || ct === 'application/xml'
        || ct === 'text/xml'
        || ct === 'application/atom+xml'
        || ct.endsWith('+xml');
}

async function cancelResponseBody(response) {
    const body = response?.body;
    if (!body || body.locked || typeof body.cancel !== 'function') return;
    try {
        await body.cancel();
    } catch {
        // Ignore cleanup cancellation failures so original errors remain intact
    }
}

async function readStreamWithLimit(response, maxBytes) {
    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
        await cancelResponseBody(response);
        throw new Error(`Phản hồi RSS vượt quá giới hạn ${maxBytes} bytes.`);
    }
    if (!response.body) {
        const text = await response.text();
        if (Buffer.byteLength(text, 'utf8') > maxBytes) {
            throw new Error(`Phản hồi RSS vượt quá giới hạn ${maxBytes} bytes.`);
        }
        return text;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > maxBytes) {
                await reader.cancel();
                throw new Error(`Phản hồi RSS vượt quá giới hạn ${maxBytes} bytes.`);
            }
            chunks.push(Buffer.from(value));
        }
    } finally {
        reader.releaseLock();
    }
    return Buffer.concat(chunks).toString('utf8');
}

export function createRssIngestor(options = {}) {
    const feeds = options.feeds || FEEDS;
    const cacheMs = Number(options.cacheMs ?? process.env.RSS_CACHE_TTL_MS) || DEFAULT_CACHE_MS;
    const errorCacheMs = Number(options.errorCacheMs) || DEFAULT_ERROR_CACHE_MS;
    const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS;
    const maxBytes = Number(options.maxBytes) || DEFAULT_MAX_BYTES;
    const maxConcurrent = Number(options.maxConcurrent) || MAX_CONCURRENT_FETCHES;
    const maxRetries = Number.isInteger(options.maxRetries) ? options.maxRetries : 1;
    const fetchImpl = options.fetch || globalThis.fetch;
    const allowTestHttp = Boolean(options.allowTestHttp);
    const allowedHosts = options.allowedHosts || AUTHORIZED_HOSTS;
    const dnsLookup = options.dnsLookup;
    const enabled = options.enabled ?? (process.env.RSS_INGEST_ENABLED !== 'false');

    const memoryCache = new Map();
    const errorCache = new Map();
    const inFlight = new Map();

    // Global bounded concurrency semaphore (default max 2 concurrent fetches)
    let activeFetches = 0;
    const waitQueue = [];
    async function withConcurrencySlot(task) {
        if (activeFetches >= maxConcurrent) {
            await new Promise((resolve) => waitQueue.push(resolve));
        }
        activeFetches += 1;
        try {
            return await task();
        } finally {
            activeFetches -= 1;
            const next = waitQueue.shift();
            if (next) next();
        }
    }

    async function fetchWithValidatedRedirects(initialUrl, headers, signal) {
        let currentUrl = await validateFetchUrl(initialUrl, { allowTestHttp, allowedHosts, dnsLookup });
        for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
            const response = await fetchImpl(currentUrl, {
                method: 'GET',
                redirect: 'manual',
                signal,
                headers,
            });
            if ([301, 302, 303, 307, 308].includes(response.status)) {
                const location = response.headers.get('location');
                await cancelResponseBody(response);
                if (!location) throw new Error(`RSS trả về chuyển hướng ${response.status} không có Location.`);
                if (hop === MAX_REDIRECTS) throw new Error('RSS vượt quá số lần chuyển hướng tối đa.');
                const nextUrl = new URL(location, currentUrl).href;
                currentUrl = await validateFetchUrl(nextUrl, { allowTestHttp, allowedHosts, dnsLookup });
                continue;
            }
            return { response, finalUrl: currentUrl };
        }
        throw new Error('RSS vượt quá số lần chuyển hướng tối đa.');
    }

    async function fetchOnce(feedSlug, conditional = {}) {
        const feed = feeds[feedSlug];
        if (!feed) throw new Error(`Không có cấu hình RSS cho chuyên mục ${feedSlug}.`);

        const headers = {
            'user-agent': 'LTFE-TuoiTre-Redesign-Audit/1.0 (+metadata-only)',
            accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
        };
        if (conditional.etag) headers['if-none-match'] = conditional.etag;
        if (conditional.lastModified) headers['if-modified-since'] = conditional.lastModified;

        let lastError;
        for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);
            try {
                const { response } = await fetchWithValidatedRedirects(feed.url, headers, controller.signal);
                if (response.status === 304) {
                    await cancelResponseBody(response);
                    return {
                        notModified: true,
                        etag: response.headers.get('etag') || conditional.etag || '',
                        lastModified: response.headers.get('last-modified') || conditional.lastModified || '',
                        fetchedAt: new Date().toISOString(),
                    };
                }
                if (response.status === 429 || (response.status >= 400 && response.status < 500)) {
                    await cancelResponseBody(response);
                    throw Object.assign(new Error(`RSS ${feedSlug} trả về HTTP ${response.status}.`), { nonRetryable: true, status: response.status });
                }
                if (!response.ok) {
                    await cancelResponseBody(response);
                    throw Object.assign(new Error(`RSS ${feedSlug} trả về HTTP ${response.status}.`), { status: response.status });
                }
                const ct = response.headers.get('content-type') || '';
                if (!isXmlContentType(ct)) {
                    await cancelResponseBody(response);
                    throw Object.assign(new Error(`RSS ${feedSlug} trả về Content-Type không hợp lệ: ${ct}`), { nonRetryable: true });
                }
                const xml = await readStreamWithLimit(response, maxBytes);
                const parsed = parseRssXml(xml, feedSlug, feeds, { allowTestHttp, allowedHosts });
                return {
                    notModified: false,
                    items: parsed.items,
                    emptyFeed: parsed.emptyFeed,
                    etag: response.headers.get('etag') || '',
                    lastModified: response.headers.get('last-modified') || '',
                    fetchedAt: new Date().toISOString(),
                };
            } catch (error) {
                lastError = error?.name === 'AbortError'
                    ? new Error(`RSS ${feedSlug} hết thời gian chờ (${timeoutMs}ms).`)
                    : error;
                if (lastError?.nonRetryable || /DTD|ENTITY|không nằm trong danh sách|SSRF|Content-Type|vượt quá giới hạn|không phải XML/i.test(String(lastError?.message))) {
                    break;
                }
                if (attempt < maxRetries) {
                    await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
                }
            } finally {
                clearTimeout(timer);
            }
        }
        throw lastError;
    }

    async function fetchFeed(feedSlug, opts = {}) {
        if (!enabled) {
            throw new Error('RSS ingestion đang tắt (RSS_INGEST_ENABLED=false).');
        }
        if (!feeds[feedSlug]) {
            throw new Error(`Không có cấu hình RSS cho chuyên mục ${feedSlug}.`);
        }
        const now = Date.now();
        if (!opts.force) {
            const cached = memoryCache.get(feedSlug);
            if (cached && cached.expiresAt > now) {
                return { ...cached.result, fromMemoryCache: true };
            }
            const cachedErr = errorCache.get(feedSlug);
            if (cachedErr && cachedErr.expiresAt > now) {
                throw cachedErr.error;
            }
        }
        if (inFlight.has(feedSlug)) {
            return inFlight.get(feedSlug);
        }

        const task = withConcurrencySlot(async () => {
            try {
                const res = await fetchOnce(feedSlug, opts.conditional);
                if (res.notModified) {
                    const prev = memoryCache.get(feedSlug)?.result;
                    const updated = {
                        items: prev?.items || opts.previousItems || [],
                        emptyFeed: prev?.emptyFeed ?? false,
                        etag: res.etag,
                        lastModified: res.lastModified,
                        fetchedAt: res.fetchedAt,
                        notModified: true,
                    };
                    memoryCache.set(feedSlug, { result: updated, expiresAt: Date.now() + cacheMs });
                    errorCache.delete(feedSlug);
                    return updated;
                }
                memoryCache.set(feedSlug, { result: res, expiresAt: Date.now() + cacheMs });
                errorCache.delete(feedSlug);
                return res;
            } catch (error) {
                errorCache.set(feedSlug, { error, expiresAt: Date.now() + errorCacheMs });
                throw error;
            } finally {
                inFlight.delete(feedSlug);
            }
        });

        inFlight.set(feedSlug, task);
        return task;
    }

    return {
        feeds,
        enabled,
        cacheMs,
        fetchFeed,
        getFeedSlugs: () => Object.keys(feeds),
        getEditorialSlugs: () => EDITORIAL_SLUGS,
        clearMemoryCache: () => { memoryCache.clear(); errorCache.clear(); },
    };
}

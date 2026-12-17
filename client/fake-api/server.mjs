import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { renderFeed } from './rss.mjs';
import { createRssIngestor, EDITORIAL_SLUGS, FEEDS } from './rss-ingest.mjs';
import { createMetadataStore, computeCanonicalPath, resolvePrimarySlug } from './metadata-store.mjs';

const zoneToSlug = new Map([
    ['Thời sự', 'thoi-su'], ['Thế giới', 'the-gioi'], ['Pháp luật', 'phap-luat'],
    ['Kinh doanh', 'kinh-doanh'], ['Công nghệ', 'cong-nghe'], ['Xe', 'xe'],
    ['Du lịch', 'du-lich'], ['Văn hóa', 'van-hoa'], ['Giải trí', 'giai-tri'],
    ['Thể thao', 'the-thao'], ['Giáo dục', 'giao-duc'], ['Nhà đất', 'nha-dat'],
    ['Sức khỏe', 'suc-khoe'], ['Giả - Thật', 'gia-that'], ['Giả thật', 'gia-that'],
]);

const CURATED_FALLBACK_VIDEOS = Object.freeze([
    {
        title: 'Người dân thay đổi thói quen di chuyển nhờ sự tiện lợi của metro',
        image: '/images/sections/xe.svg',
        href: 'https://tuoitre.vn/video/nguoi-dan-thay-doi-thoi-quen-di-chuyen-nho-su-tien-loi-cua-metro-202368.htm',
        publishedAt: '',
        dataSource: 'curated-snapshot',
    },
    {
        title: 'Khám phá những không gian đọc sách tại TP.HCM',
        image: '/images/education/reading.jpg',
        href: 'https://tuoitre.vn/video/chuyen-dong-tphcm-san-toa-do-tri-thuc-diem-danh-nhung-khong-gian-doc-sach-truyen-cam-hung-tai-tphcm-202940.htm',
        publishedAt: '',
        dataSource: 'curated-snapshot',
    },
    {
        title: 'Khám phá hang động Bo Cúng ở Thanh Hóa',
        image: '/images/sections/du-lich.svg',
        href: 'https://tuoitre.vn/video/ngam-ve-dep-hoang-so-cua-hang-dong-bo-cung-dep-nhat-xu-thanh-203128.htm',
        publishedAt: '',
        dataSource: 'curated-snapshot',
    },
]);

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit', minute: '2-digit',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour12: false,
});

function foldText(value = '') {
    return String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim().replace(/\s+/g, ' ');
}

function newsDetail(item, categories) {
    const content = Array.isArray(item.content) ? item.content.filter((p) => p.trim() && p.trim() !== item.sapo?.trim()) : [];
    if (content.length || !item.sapo) return { ...item, content, dataSource: item.dataSource || 'curated-snapshot' };
    const slug = item.zone.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').replaceAll(' ', '-');
    const matches = categories?.[slug]?.filter((article) => {
        if (article.title !== item.title || article.summary !== item.sapo) return false;
        const date = article.publishedAt?.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d:\d\d):00\+07:00$/);
        return date && item.time === date[4] + ' ' + date[3] + '/' + date[2] + '/' + date[1];
    });
    if (matches?.length !== 1) return { ...item, content, dataSource: item.dataSource || 'curated-snapshot' };
    return { ...item, content, canonicalPath: '/' + slug + '/bai/' + encodeURIComponent(matches[0].id), dataSource: item.dataSource || 'curated-snapshot' };
}

function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : timeFormatter.format(d);
}

function rssItemToNewsArticle(item, store, fallbackZone = 'Tin mới', effectiveDataSource = 'rss') {
    const primarySlug = resolvePrimarySlug(item.primarySlug, item.feedSlugs) || store.getKnownPrimarySlugForUrl(item.sourceUrl);
    const knownZone = item.zone && item.zone !== 'Trang chủ'
        ? item.zone
        : store.getKnownZoneForUrl(item.sourceUrl) || fallbackZone;
    const canonicalPath = primarySlug
        ? `/${primarySlug}/bai/${encodeURIComponent(item.id)}`
        : undefined;
    return {
        id: item.numericId,
        rssId: item.id,
        title: item.title,
        sapo: item.summary || '',
        zone: knownZone,
        time: formatTime(item.publishedAt),
        image: item.image?.src || '',
        canonicalPath,
        publishedAt: item.publishedAt || undefined,
        content: [],
        sourceUrl: item.sourceUrl,
        author: item.author,
        dataSource: effectiveDataSource,
        topics: [],
        guide: knownZone === 'Pháp luật',
    };
}

function rssItemToCategoryArticle(item, slug, effectiveDataSource = 'rss') {
    const primarySlug = resolvePrimarySlug(item.primarySlug, item.feedSlugs) || slug;
    const canonicalPath = `/${primarySlug}/bai/${encodeURIComponent(item.id)}`;
    return {
        id: item.id,
        numericId: item.numericId,
        path: canonicalPath,
        canonicalPath,
        title: item.title,
        summary: item.summary || '',
        section: item.section || FEEDS[slug]?.title || slug,
        publishedAt: item.publishedAt || '',
        image: item.image || { src: '', alt: item.title },
        content: [],
        sourceUrl: item.sourceUrl,
        author: item.author,
        dataSource: effectiveDataSource,
    };
}

function rssItemToEditorialArticle(item, slug, effectiveDataSource = 'rss') {
    return {
        ...rssItemToCategoryArticle(item, slug, effectiveDataSource),
        slug,
    };
}

function setFreshnessHeaders(response, freshness) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Data-Source', freshness.dataSource);
    response.setHeader('X-Data-Stale', String(Boolean(freshness.stale)));
    response.setHeader('X-Refresh-Status', freshness.refreshStatus);
    response.setHeader('X-Feed-Empty', String(Boolean(freshness.emptyFeed)));
    if (freshness.lastSuccessfulFetchAt) {
        response.setHeader('X-Last-Fetch-At', freshness.lastSuccessfulFetchAt);
    }
}

export function createApiServer(options = {}) {
    const dbUrl = options.dbPath ? pathToFileURL(path.resolve(options.dbPath)) : new URL('./db.json', import.meta.url);
    const ingestor = options.ingestor || createRssIngestor(options.rssOptions);
    const store = options.store || createMetadataStore(options.storeOptions);
    const startupWarmSlugs = options.startupWarmSlugs ?? ['home', 'thoi-su'];

    let cachedDbPromise = null;
    async function readCuratedDb() {
        if (!cachedDbPromise) {
            cachedDbPromise = readFile(dbUrl, 'utf8').then((raw) => JSON.parse(raw)).catch((err) => {
                cachedDbPromise = null;
                throw err;
            });
        }
        return cachedDbPromise;
    }

    const inFlightRefreshes = new Map();
    async function refreshFeedIfNeeded(feedSlug, { force = false } = {}) {
        if (!force && inFlightRefreshes.has(feedSlug)) {
            return inFlightRefreshes.get(feedSlug);
        }
        const task = runRefreshFeed(feedSlug, { force }).finally(() => {
            if (inFlightRefreshes.get(feedSlug) === task) {
                inFlightRefreshes.delete(feedSlug);
            }
        });
        inFlightRefreshes.set(feedSlug, task);
        return task;
    }

    async function runRefreshFeed(feedSlug, { force = false } = {}) {
        await store.load();
        const prevMeta = store.getFeedMeta(feedSlug);
        const now = Date.now();
        const lastOkMs = prevMeta?.lastSuccessfulFetchAt ? Date.parse(prevMeta.lastSuccessfulFetchAt) : 0;
        const isFreshInStore = !force && lastOkMs > 0 && (now - lastOkMs) < ingestor.cacheMs;

        if (!ingestor.enabled) {
            const persisted = store.getFeedArticles(feedSlug);
            if (persisted.length > 0) {
                return {
                    items: persisted,
                    freshness: {
                        dataSource: 'rss-cache',
                        lastSuccessfulFetchAt: prevMeta?.lastSuccessfulFetchAt || null,
                        stale: true,
                        refreshStatus: 'disabled',
                        emptyFeed: Boolean(prevMeta?.emptyFeed),
                    },
                };
            }
            return {
                items: [],
                freshness: {
                    dataSource: 'curated-snapshot',
                    lastSuccessfulFetchAt: null,
                    stale: true,
                    refreshStatus: 'disabled',
                    emptyFeed: false,
                },
            };
        }

        if (isFreshInStore && prevMeta && (prevMeta.activeIds.length > 0 || prevMeta.emptyFeed)) {
            return {
                items: store.getFeedArticles(feedSlug),
                freshness: {
                    dataSource: 'rss',
                    lastSuccessfulFetchAt: prevMeta.lastSuccessfulFetchAt,
                    stale: false,
                    refreshStatus: 'fresh',
                    emptyFeed: prevMeta.emptyFeed,
                },
            };
        }

        try {
            const fetched = await ingestor.fetchFeed(feedSlug, {
                force,
                conditional: prevMeta ? { etag: prevMeta.etag, lastModified: prevMeta.lastModified } : {},
                previousItems: store.getFeedArticles(feedSlug),
            });
            const meta = await store.recordSuccess(feedSlug, fetched);
            return {
                items: store.getFeedArticles(feedSlug),
                freshness: {
                    dataSource: 'rss',
                    lastSuccessfulFetchAt: meta.lastSuccessfulFetchAt,
                    stale: false,
                    refreshStatus: fetched.notModified ? 'not-modified' : 'updated',
                    emptyFeed: meta.emptyFeed,
                },
            };
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            const meta = await store.recordFailure(feedSlug, msg);
            const cached = store.getFeedArticles(feedSlug);
            if (cached.length > 0 || meta.lastSuccessfulFetchAt) {
                return {
                    items: cached,
                    freshness: {
                        dataSource: 'rss-cache',
                        lastSuccessfulFetchAt: meta.lastSuccessfulFetchAt,
                        stale: true,
                        refreshStatus: 'error-using-last-good',
                        emptyFeed: meta.emptyFeed,
                        error: msg,
                    },
                };
            }
            return {
                items: [],
                freshness: {
                    dataSource: 'curated-snapshot',
                    lastSuccessfulFetchAt: null,
                    stale: true,
                    refreshStatus: 'unavailable',
                    emptyFeed: false,
                    error: msg,
                },
            };
        }
    }

    async function handleNews(data, params) {
        const requestedZone = params.get('zone') || '';
        const requestedTopic = params.get('q')?.trim() || '';
        const withContent = params.get('withContent') === 'true';
        const feedSlug = zoneToSlug.get(requestedZone) || 'home';

        const { items: rssItems, freshness } = await refreshFeedIfNeeded(feedSlug);
        const rssDataSource = freshness.dataSource === 'rss-cache' ? 'rss-cache' : 'rss';
        const retainedItems = store.getFeedArticles(feedSlug, { includeRetained: true });
        const rssMapped = rssItems.map((item) => rssItemToNewsArticle(item, store, requestedZone || 'Tin mới', rssDataSource));
        const activeIds = new Set(rssMapped.map((a) => a.id));
        const retainedExtras = retainedItems
            .filter((item) => !activeIds.has(item.numericId))
            .map((item) => rssItemToNewsArticle(item, store, requestedZone || 'Tin mới', 'rss-cache'));

        const curatedRaw = requestedZone ? data.news.filter((item) => item.zone === requestedZone) : data.news;
        const curated = curatedRaw.map((item) => (withContent ? newsDetail(item, data.categories) : { ...item, dataSource: 'curated-snapshot' }));

        // Merge live RSS first (when available), keeping retained RSS + curated baseline reachable for stable URLs/bookmarks
        let merged = [...rssMapped, ...retainedExtras, ...curated];

        if (requestedTopic) {
            const key = foldText(requestedTopic);
            const terms = key.split(/\s+/).filter(Boolean);
            merged = merged.filter((article) => {
                const hay = foldText(`${article.title} ${article.sapo} ${article.zone} ${(article.topics || []).join(' ')}`);
                return terms.every((t) => hay.includes(t));
            });
        }

        return { body: merged, freshness };
    }

    async function handleCategory(data, slug) {
        const curatedRaw = data.categories?.[slug];
        if (!Array.isArray(curatedRaw)) return null;

        const curated = curatedRaw.map((item) => ({ ...item, dataSource: 'curated-snapshot' }));
        if (!ingestor.feeds[slug]) {
            return {
                body: curated,
                freshness: { dataSource: 'curated-snapshot', lastSuccessfulFetchAt: null, stale: false, refreshStatus: 'curated-only', emptyFeed: false },
            };
        }

        const { items: rssItems, freshness } = await refreshFeedIfNeeded(slug);
        const rssDataSource = freshness.dataSource === 'rss-cache' ? 'rss-cache' : 'rss';
        const rssMapped = rssItems.map((item) => rssItemToCategoryArticle(item, slug, rssDataSource));
        // Include retained RSS articles only for direct resolution if not already active (keeps list clean while preserving detail routes)
        const activeIds = new Set(rssMapped.map((a) => a.id));
        const retainedExtras = store.getFeedArticles(slug, { includeRetained: true })
            .filter((item) => !activeIds.has(item.id))
            .map((item) => rssItemToCategoryArticle(item, slug, 'rss-cache'));

        return {
            body: [...rssMapped, ...curated, ...retainedExtras],
            freshness,
        };
    }

    async function handleEditorialArticles(data, params) {
        const requestedSlug = params.get('slug') || '';
        const slugs = requestedSlug ? [requestedSlug] : [...EDITORIAL_SLUGS];
        const valid = slugs.every((s) => EDITORIAL_SLUGS.includes(s));
        if (!valid) {
            const curated = (data.articles || []).filter((a) => !requestedSlug || a.slug === requestedSlug);
            return {
                body: curated.map((a) => ({ ...a, dataSource: 'curated-snapshot' })),
                freshness: { dataSource: 'curated-snapshot', lastSuccessfulFetchAt: null, stale: false, refreshStatus: 'curated-only', emptyFeed: false },
            };
        }

        const combined = [];
        const seen = new Set();
        let anyRss = false;
        let anyStale = false;
        let latestFetch = null;

        // Sequential/bounded refresh per slug (respects global max 2 concurrency)
        for (const slug of slugs) {
            const { items, freshness } = await refreshFeedIfNeeded(slug);
            if (freshness.dataSource === 'rss') anyRss = true;
            if (freshness.stale) anyStale = true;
            if (freshness.lastSuccessfulFetchAt && (!latestFetch || freshness.lastSuccessfulFetchAt > latestFetch)) {
                latestFetch = freshness.lastSuccessfulFetchAt;
            }
            const rssDataSource = freshness.dataSource === 'rss-cache' ? 'rss-cache' : 'rss';
            for (const item of items) {
                if (seen.has(item.id)) continue;
                seen.add(item.id);
                combined.push(rssItemToEditorialArticle(item, slug, rssDataSource));
            }
            for (const curated of (data.categories?.[slug] || [])) {
                if (seen.has(curated.id)) continue;
                seen.add(curated.id);
                combined.push({ ...curated, slug, dataSource: 'curated-snapshot' });
            }
        }

        return {
            body: combined,
            freshness: {
                dataSource: anyRss ? 'rss' : latestFetch ? 'rss-cache' : 'curated-snapshot',
                lastSuccessfulFetchAt: latestFetch,
                stale: anyStale,
                refreshStatus: anyRss ? 'updated' : 'curated-fallback',
                emptyFeed: false,
            },
        };
    }

    async function handleVideos() {
        const { items, freshness } = await refreshFeedIfNeeded('video');
        if (items.length > 0) {
            return {
                body: items.map((item) => ({
                    title: item.title,
                    image: item.image?.src || '',
                    href: item.sourceUrl,
                    publishedAt: item.publishedAt || '',
                    dataSource: freshness.dataSource,
                })),
                freshness,
            };
        }
        return {
            body: [...CURATED_FALLBACK_VIDEOS],
            freshness: { ...freshness, dataSource: freshness.emptyFeed ? 'rss' : 'curated-snapshot' },
        };
    }

    async function handleSearchCategories(data) {
        await store.load();
        const index = {};
        let latestFetch = null;
        let hasRss = false;
        const globalSeenRss = new Set();

        for (const [slug, items] of Object.entries(data.categories || {})) {
            const entries = [];
            const seen = new Set();
            // Include active + retained persisted RSS metadata ONLY under each article's deterministic primarySlug to prevent duplicate Search hits!
            const rssRecords = store.getFeedArticles(slug, { includeRetained: true });
            const meta = store.getFeedMeta(slug);
            if (meta?.lastSuccessfulFetchAt && (!latestFetch || meta.lastSuccessfulFetchAt > latestFetch)) {
                latestFetch = meta.lastSuccessfulFetchAt;
            }
            for (const item of rssRecords) {
                const primarySlug = resolvePrimarySlug(item.primarySlug, item.feedSlugs) || slug;
                if (primarySlug !== slug) continue;
                if (seen.has(item.id) || globalSeenRss.has(item.id)) continue;
                seen.add(item.id);
                globalSeenRss.add(item.id);
                hasRss = true;
                entries.push({
                    id: item.id,
                    numericId: item.numericId,
                    canonicalPath: computeCanonicalPath(item) || `/${primarySlug}/bai/${encodeURIComponent(item.id)}`,
                    title: item.title,
                    summary: item.summary || '',
                    section: item.section || FEEDS[slug]?.title || slug,
                    sourceUrl: item.sourceUrl,
                });
            }
            if (Array.isArray(items)) {
                for (const { id, title, summary, section } of items) {
                    if (seen.has(id)) continue;
                    seen.add(id);
                    entries.push({ id, title, summary, section });
                }
            }
            index[slug] = entries;
        }

        return {
            body: index,
            freshness: {
                dataSource: hasRss ? 'rss' : 'curated-snapshot',
                lastSuccessfulFetchAt: latestFetch,
                stale: false,
                refreshStatus: hasRss ? 'indexed-with-rss' : 'curated-only',
                emptyFeed: false,
            },
        };
    }

    async function handleSingleArticle(data, rawId) {
        await store.load();
        const stored = store.getArticleById(rawId);
        if (stored) {
            const primarySlug = resolvePrimarySlug(stored.primarySlug, stored.feedSlugs);
            return {
                body: primarySlug
                    ? rssItemToCategoryArticle(stored, primarySlug, 'rss-cache')
                    : rssItemToNewsArticle(stored, store, 'Tin mới', 'rss-cache'),
                freshness: { dataSource: 'rss-cache', lastSuccessfulFetchAt: stored.lastSeenAt, stale: false, refreshStatus: 'retained', emptyFeed: false },
            };
        }
        for (const [slug, items] of Object.entries(data.categories || {})) {
            const found = Array.isArray(items) && items.find((a) => a.id === rawId);
            if (found) {
                return {
                    body: { ...found, path: `/${slug}/bai/${encodeURIComponent(found.id)}`, dataSource: 'curated-snapshot' },
                    freshness: { dataSource: 'curated-snapshot', lastSuccessfulFetchAt: null, stale: false, refreshStatus: 'curated-only', emptyFeed: false },
                };
            }
        }
        const newsHit = (data.news || []).find((n) => String(n.id) === String(rawId));
        if (newsHit) {
            return {
                body: newsDetail(newsHit, data.categories),
                freshness: { dataSource: 'curated-snapshot', lastSuccessfulFetchAt: null, stale: false, refreshStatus: 'curated-only', emptyFeed: false },
            };
        }
        return null;
    }

    async function handleFreshness() {
        await store.load();
        const feeds = {};
        const now = Date.now();
        for (const slug of ingestor.getFeedSlugs()) {
            const meta = store.getFeedMeta(slug);
            const lastOkMs = meta?.lastSuccessfulFetchAt ? Date.parse(meta.lastSuccessfulFetchAt) : 0;
            const stale = !lastOkMs || (now - lastOkMs) >= ingestor.cacheMs;
            feeds[slug] = {
                dataSource: meta?.lastSuccessfulFetchAt ? (stale ? 'rss-cache' : 'rss') : 'curated-snapshot',
                lastSuccessfulFetchAt: meta?.lastSuccessfulFetchAt || null,
                lastAttemptedFetchAt: meta?.lastAttemptedFetchAt || null,
                stale,
                refreshStatus: meta?.lastError ? 'error' : meta?.lastSuccessfulFetchAt ? 'ok' : 'not-fetched',
                activeCount: meta?.activeIds?.length || 0,
                retainedCount: meta?.retainedIds?.length || 0,
                emptyFeed: Boolean(meta?.emptyFeed),
                error: meta?.lastError || '',
            };
        }
        return {
            enabled: ingestor.enabled,
            cacheTtlMs: ingestor.cacheMs,
            store: store.getStats(),
            feeds,
        };
    }

    const server = createServer(async (request, response) => {
        let url;
        try {
            url = new URL(request.url, 'http://localhost');
        } catch {
            response.writeHead(400).end();
            return;
        }

        if (request.method !== 'GET') {
            response.writeHead(404).end();
            return;
        }

        const categoryMatch = url.pathname.match(/^\/api\/categories\/([a-z-]+)$/);
        const articleByIdMatch = url.pathname.match(/^\/api\/article\/([A-Za-z0-9_-]+)$/);
        const knownStatic = ['/rss.xml', '/api/health', '/api/freshness', '/api/articles', '/api/news', '/api/search/categories', '/api/categories', '/api/videos'];
        if (!categoryMatch && !articleByIdMatch && !knownStatic.includes(url.pathname)) {
            response.writeHead(404).end();
            return;
        }

        try {
            if (url.pathname === '/api/freshness') {
                const payload = await handleFreshness();
                response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
                    .end(JSON.stringify(payload));
                return;
            }

            const data = await readCuratedDb();

            if (url.pathname === '/api/health') {
                await store.load();
                const ok = Array.isArray(data.categories?.['giao-duc']) && data.categories['giao-duc'].length > 0;
                response.writeHead(ok ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
                    .end(JSON.stringify({
                        status: ok ? 'healthy' : 'unhealthy',
                        rssEnabled: ingestor.enabled,
                        store: store.getStats(),
                    }));
                return;
            }

            if (url.pathname === '/rss.xml') {
                const feed = renderFeed(data.categories, process.env.SITE_ORIGIN, process.env.RSS_APPROVED_PATHS);
                response.writeHead(200, { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store' }).end(feed);
                return;
            }

            if (url.pathname === '/api/search/categories') {
                const { body, freshness } = await handleSearchCategories(data);
                setFreshnessHeaders(response, freshness);
                response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
                return;
            }

            if (url.pathname === '/api/videos') {
                const { body, freshness } = await handleVideos();
                setFreshnessHeaders(response, freshness);
                response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
                return;
            }

            if (articleByIdMatch) {
                const res = await handleSingleArticle(data, articleByIdMatch[1]);
                if (!res) {
                    response.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: 'Bài viết không tồn tại' }));
                    return;
                }
                setFreshnessHeaders(response, res.freshness);
                response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(res.body));
                return;
            }

            if (categoryMatch || url.pathname === '/api/categories') {
                const slug = categoryMatch ? categoryMatch[1] : (url.searchParams.get('slug') || '');
                const res = await handleCategory(data, slug);
                if (!res) {
                    response.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: 'Chuyên mục không tồn tại' }));
                    return;
                }
                setFreshnessHeaders(response, res.freshness);
                response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(res.body));
                return;
            }

            if (url.pathname === '/api/articles') {
                const { body, freshness } = await handleEditorialArticles(data, url.searchParams);
                setFreshnessHeaders(response, freshness);
                response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
                return;
            }

            // /api/news
            const { body, freshness } = await handleNews(data, url.searchParams);
            setFreshnessHeaders(response, freshness);
            response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
        } catch (error) {
            console.error('[api] Lỗi xử lý yêu cầu:', error instanceof Error ? error.message : String(error));
            response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: 'Không tải được dữ liệu.' }));
        }
    });

    async function warmOnStartup() {
        try {
            await store.load();
        } catch (error) {
            console.warn('[api] Không thể nạp metadata store lúc khởi động (sẽ thử lại khi có yêu cầu):', error instanceof Error ? error.message : String(error));
            return;
        }
        if (!ingestor.enabled || !startupWarmSlugs.length) return;
        // Bounded non-blocking warm of priority feeds only (max 2 concurrent enforced by ingestor)
        for (const slug of startupWarmSlugs) {
            refreshFeedIfNeeded(slug).catch(() => {});
        }
    }

    return { server, ingestor, store, refreshFeedIfNeeded, warmOnStartup };
}

const isDirectMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectMain) {
    const host = process.env.API_HOST || '127.0.0.1';
    const port = Number(process.env.API_PORT || process.env.FAKE_API_PORT) || 4000;
    const { server, warmOnStartup } = createApiServer();
    server.listen(port, host, () => {
        console.log(`API listening on ${host}:${port} (RSS_INGEST_ENABLED=${process.env.RSS_INGEST_ENABLED !== 'false'})`);
        void warmOnStartup();
    });
    process.once('SIGTERM', () => server.close());
    process.once('SIGINT', () => server.close());
}

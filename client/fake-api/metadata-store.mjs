import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STORE_SCHEMA_VERSION = 1;
export const DEFAULT_MAX_ARTICLES = 1500;
export const DEFAULT_MAX_FEED_ITEMS = 60;
export const DEFAULT_MAX_STORE_BYTES = 3 * 1024 * 1024;

// Deterministic priority order so canonical primarySlug never depends on which feed finished fetching first.
export const CANONICAL_SLUG_PRIORITY = Object.freeze([
    'thoi-su',
    'the-gioi',
    'phap-luat',
    'kinh-doanh',
    'cong-nghe',
    'xe',
    'du-lich',
    'van-hoa',
    'giai-tri',
    'the-thao',
    'giao-duc',
    'nha-dat',
    'suc-khoe',
    'gia-that',
]);

const CATEGORY_SLUG_SET = new Set(CANONICAL_SLUG_PRIORITY);

function emptyStore() {
    return {
        version: STORE_SCHEMA_VERSION,
        updatedAt: null,
        feeds: {},
        articles: {},
        numericIndex: {},
    };
}

function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function resolvePrimarySlug(existingPrimarySlug, feedSlugs = []) {
    const slugSet = new Set(Array.isArray(feedSlugs) ? feedSlugs : []);
    if (typeof existingPrimarySlug === 'string' && CATEGORY_SLUG_SET.has(existingPrimarySlug)) {
        slugSet.add(existingPrimarySlug);
    }
    for (const candidate of CANONICAL_SLUG_PRIORITY) {
        if (slugSet.has(candidate)) return candidate;
    }
    return '';
}

export function computeCanonicalPath(article) {
    const primarySlug = resolvePrimarySlug(article.primarySlug, article.feedSlugs);
    if (primarySlug) {
        return `/${primarySlug}/bai/${encodeURIComponent(article.id)}`;
    }
    if (Number.isSafeInteger(article.numericId) && article.numericId > 0) {
        return `/bai/${article.numericId}`;
    }
    return '';
}

function normalizeSourceUrlKey(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return '';
    try {
        const u = new URL(raw.trim());
        u.hash = '';
        for (const key of [...u.searchParams.keys()]) {
            if (/^(utm_|fbclid|gclid|zarsrc|ref)/i.test(key)) u.searchParams.delete(key);
        }
        return u.href;
    } catch {
        return raw.trim();
    }
}

function rebuildDerivedIndexes(state, sourceUrlIndex) {
    const numericIndex = {};
    if (sourceUrlIndex) sourceUrlIndex.clear();
    for (const [id, item] of Object.entries(state.articles)) {
        if (Number.isSafeInteger(item.numericId) && item.numericId > 0) {
            numericIndex[String(item.numericId)] = id;
        }
        if (sourceUrlIndex && item.sourceUrl) {
            const urlKey = normalizeSourceUrlKey(item.sourceUrl);
            if (urlKey) sourceUrlIndex.set(urlKey, id);
        }
    }
    state.numericIndex = numericIndex;
    for (const meta of Object.values(state.feeds)) {
        meta.activeIds = meta.activeIds.filter((id) => Object.hasOwn(state.articles, id));
        meta.retainedIds = meta.retainedIds.filter((id) => Object.hasOwn(state.articles, id));
    }
}

const NON_IMAGE_EXT_RE = /\.(?:mp4|m3u8|webm|mov|mkv|avi|flv|wmv|mp3|wav|ogg|m4a|aac|pdf|zip|rar)(?:$|[?#])/i;

function isBrokenMediaImageSrc(src) {
    if (typeof src !== 'string' || !src.trim()) return false;
    try {
        return NON_IMAGE_EXT_RE.test(new URL(src.trim()).pathname);
    } catch {
        return NON_IMAGE_EXT_RE.test(src.trim());
    }
}

export function validateStoreData(raw) {
    if (!isRecord(raw) || raw.version !== STORE_SCHEMA_VERSION) return null;
    if (!isRecord(raw.feeds) || !isRecord(raw.articles)) return null;
    const articles = {};
    const repairedIds = new Set();
    for (const [id, item] of Object.entries(raw.articles)) {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string' || !item.title.trim()) {
            continue;
        }
        const feedSlugs = Array.isArray(item.feedSlugs)
            ? [...new Set(item.feedSlugs.filter((s) => typeof s === 'string' && s.trim()))]
            : [];
        const primarySlug = resolvePrimarySlug(item.primarySlug, feedSlugs);
        let image = item.image;
        if (isRecord(image) && isBrokenMediaImageSrc(image.src)) {
            image = { ...image, src: '' };
            repairedIds.add(id);
        }
        const normalized = {
            ...item,
            id,
            image,
            feedSlugs,
            primarySlug,
        };
        normalized.canonicalPath = computeCanonicalPath(normalized);
        articles[id] = normalized;
    }
    const feeds = {};
    for (const [slug, meta] of Object.entries(raw.feeds)) {
        if (!isRecord(meta)) continue;
        const activeIds = Array.isArray(meta.activeIds)
            ? [...new Set(meta.activeIds.filter((id) => typeof id === 'string' && Object.hasOwn(articles, id)))]
            : [];
        const retainedIds = Array.isArray(meta.retainedIds)
            ? [...new Set(meta.retainedIds.filter((id) => typeof id === 'string' && Object.hasOwn(articles, id)))]
            : [...activeIds];
        // Self-heal Release 10 feeds whose persisted items had non-image (.mp4) URLs so they immediately revalidate cleanly on first request without wiping store!
        const needsRevalidate = activeIds.some((id) => repairedIds.has(id));
        feeds[slug] = {
            activeIds,
            retainedIds,
            lastSuccessfulFetchAt: needsRevalidate ? null : (typeof meta.lastSuccessfulFetchAt === 'string' ? meta.lastSuccessfulFetchAt : null),
            lastAttemptedFetchAt: typeof meta.lastAttemptedFetchAt === 'string' ? meta.lastAttemptedFetchAt : null,
            lastError: typeof meta.lastError === 'string' ? meta.lastError : '',
            etag: needsRevalidate ? '' : (typeof meta.etag === 'string' ? meta.etag : ''),
            lastModified: needsRevalidate ? '' : (typeof meta.lastModified === 'string' ? meta.lastModified : ''),
            emptyFeed: Boolean(meta.emptyFeed),
        };
    }
    const validated = {
        version: STORE_SCHEMA_VERSION,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
        feeds,
        articles,
        numericIndex: {},
    };
    rebuildDerivedIndexes(validated);
    return validated;
}

export function createMetadataStore(options = {}) {
    const filePath = options.filePath
        || process.env.RSS_STORE_PATH
        || path.join(path.dirname(fileURLToPath(import.meta.url)), '.rss-store.json');
    const maxArticles = Math.max(1, Number(options.maxArticles) || DEFAULT_MAX_ARTICLES);
    const maxFeedItems = Math.max(1, Number(options.maxFeedItems) || DEFAULT_MAX_FEED_ITEMS);
    const maxStoreBytes = Math.max(1024, Number(options.maxStoreBytes) || DEFAULT_MAX_STORE_BYTES);

    let state = emptyStore();
    let loadPromise = null;
    let lastSerializedBytes = 0;
    const sourceUrlIndex = new Map();
    let writable = true;
    let writeWarning = '';
    let corruptRecovered = false;
    let capacityDegraded = false;
    let capacityWarning = '';
    let writeQueue = Promise.resolve();
    let writeSeq = 0;

    // Track retired numericIds in-process so an evicted item's numericId is not immediately reused for an unrelated colliding article.
    const retiredNumericIds = new Set();

    async function load() {
        if (!loadPromise) {
            const pending = (async () => {
                try {
                    const rawText = await readFile(filePath, 'utf8');
                    let parsed;
                    try {
                        parsed = JSON.parse(rawText);
                    } catch (parseError) {
                        corruptRecovered = true;
                        console.warn(`[metadata-store] JSON lưu trữ bị hỏng tại ${filePath} (${parseError?.message}), khởi tạo lại an toàn.`);
                        state = emptyStore();
                        rebuildDerivedIndexes(state, sourceUrlIndex);
                        lastSerializedBytes = Buffer.byteLength(JSON.stringify(state), 'utf8');
                        return state;
                    }
                    const validated = validateStoreData(parsed);
                    if (!validated) {
                        corruptRecovered = true;
                        console.warn(`[metadata-store] Phát hiện schema lưu trữ không hợp lệ tại ${filePath}, khởi tạo lại an toàn.`);
                        state = emptyStore();
                    } else {
                        state = validated;
                    }
                    rebuildDerivedIndexes(state, sourceUrlIndex);
                    lastSerializedBytes = Buffer.byteLength(JSON.stringify(state), 'utf8');
                    return state;
                } catch (error) {
                    if (error?.code === 'ENOENT') {
                        state = emptyStore();
                        rebuildDerivedIndexes(state, sourceUrlIndex);
                        lastSerializedBytes = Buffer.byteLength(JSON.stringify(state), 'utf8');
                        return state;
                    }
                    if (loadPromise === pending) {
                        loadPromise = null;
                    }
                    console.warn(`[metadata-store] Lỗi đọc file lưu trữ tạm thời (${error?.code || error?.message}), giữ nguyên trạng thái để thử lại.`);
                    throw error;
                }
            })();
            loadPromise = pending;
        }
        return loadPromise;
    }

    function buildEvictionOrder(targetState) {
        const allIds = Object.keys(targetState.articles);
        const activeDepth = new Map();
        const feedSizes = new Map();
        for (const [slug, meta] of Object.entries(targetState.feeds)) {
            feedSizes.set(slug, meta.activeIds.length);
            meta.activeIds.forEach((id, pos) => {
                // Keep highest priority (smallest position / smallest feed) when an article is active in multiple feeds
                const rank = { pos, feedSize: meta.activeIds.length };
                const prev = activeDepth.get(id);
                if (!prev || pos < prev.pos) activeDepth.set(id, rank);
            });
        }

        // Priority to evict:
        // 1) Inactive (retained-only) articles ALWAYS before active articles
        // 2) Among inactive articles: oldest lastSeenAt first, then deterministic id
        // 3) Among active articles (only when unavoidable): tail items of largest feeds first (fair bounded allocation so no single feed is wiped to 0!), then oldest lastSeenAt, then id
        return allIds.sort((a, b) => {
            const aActive = activeDepth.has(a);
            const bActive = activeDepth.has(b);
            if (aActive !== bActive) return Number(aActive) - Number(bActive);
            if (!aActive) {
                const aTs = Date.parse(targetState.articles[a]?.lastSeenAt || '') || 0;
                const bTs = Date.parse(targetState.articles[b]?.lastSeenAt || '') || 0;
                if (aTs !== bTs) return aTs - bTs;
                return a.localeCompare(b);
            }
            const ra = activeDepth.get(a);
            const rb = activeDepth.get(b);
            // Deeper position in feed evicted first (e.g., item #55 before item #1) -> preserves top items of EVERY feed!
            if (ra.pos !== rb.pos) return rb.pos - ra.pos;
            if (ra.feedSize !== rb.feedSize) return rb.feedSize - ra.feedSize;
            const aTs = Date.parse(targetState.articles[a]?.lastSeenAt || '') || 0;
            const bTs = Date.parse(targetState.articles[b]?.lastSeenAt || '') || 0;
            if (aTs !== bTs) return aTs - bTs;
            return a.localeCompare(b);
        });
    }

    function removeArticleIds(targetState, idsToRemove) {
        if (!idsToRemove.size) return;
        for (const id of idsToRemove) {
            const item = targetState.articles[id];
            if (item && Number.isSafeInteger(item.numericId)) {
                retiredNumericIds.add(item.numericId);
                delete targetState.numericIndex[String(item.numericId)];
            }
            delete targetState.articles[id];
        }
        for (const meta of Object.values(targetState.feeds)) {
            meta.activeIds = meta.activeIds.filter((id) => !idsToRemove.has(id));
            meta.retainedIds = meta.retainedIds.filter((id) => !idsToRemove.has(id));
        }
    }

    function enforceCapacityLimits(targetState) {
        capacityDegraded = false;
        capacityWarning = '';

        // 1) Enforce maxArticles ceiling (inactive-first, then fair tail-first among active)
        const currentIds = Object.keys(targetState.articles);
        if (currentIds.length > maxArticles) {
            const ordered = buildEvictionOrder(targetState);
            const drop = new Set(ordered.slice(0, currentIds.length - maxArticles));
            removeArticleIds(targetState, drop);
        }

        // 2) Enforce strict UTF-8 byte ceiling (no hardcoded 50-item floor; inactive-first, then fair tail-first active)
        let serialized = JSON.stringify(targetState);
        while (Buffer.byteLength(serialized, 'utf8') > maxStoreBytes) {
            const ordered = buildEvictionOrder(targetState);
            if (ordered.length === 0) {
                // Even an empty articles dictionary exceeds a tiny configured byte limit (feed metadata only)
                capacityDegraded = true;
                capacityWarning = `Giới hạn dung lượng (${maxStoreBytes} B) nhỏ hơn phần metadata tối thiểu.`;
                break;
            }
            // Drop proportionally when far above limit, or 1-by-1 near boundary to keep maximum valid records <= maxStoreBytes
            const currentBytes = Buffer.byteLength(serialized, 'utf8');
            const excessRatio = (currentBytes - maxStoreBytes) / currentBytes;
            const dropCount = Math.max(1, Math.min(ordered.length, Math.ceil(ordered.length * Math.min(0.35, excessRatio * 1.15))));
            const drop = new Set(ordered.slice(0, dropCount));
            removeArticleIds(targetState, drop);
            capacityDegraded = true;
            capacityWarning = `Đã cắt tỉa dữ liệu lưu trữ để giữ dưới trần ${maxStoreBytes} bytes.`;
            serialized = JSON.stringify(targetState);
        }

        rebuildDerivedIndexes(targetState, sourceUrlIndex);
        const finalJson = JSON.stringify(targetState);
        lastSerializedBytes = Buffer.byteLength(finalJson, 'utf8');
        return finalJson;
    }

    async function persistNow() {
        const serialized = enforceCapacityLimits(state);
        if (Buffer.byteLength(serialized, 'utf8') > maxStoreBytes) {
            writable = false;
            writeWarning = capacityWarning || `Dữ liệu vượt quá giới hạn ${maxStoreBytes} bytes.`;
            console.warn(`[metadata-store] ${writeWarning}`);
            return false;
        }

        const dir = path.dirname(filePath);
        writeSeq += 1;
        const tmpPath = `${filePath}.tmp.${process.pid}.${writeSeq}`;
        try {
            await mkdir(dir, { recursive: true });
            await writeFile(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
            await rename(tmpPath, filePath);
            writable = true;
            writeWarning = '';
            return true;
        } catch (error) {
            try { await unlink(tmpPath); } catch { /* ignore cleanup error */ }
            writable = false;
            writeWarning = error?.code === 'EROFS'
                ? 'Filesystem chỉ đọc (EROFS), giữ metadata RSS trong RAM.'
                : `Không ghi được metadata store: ${error?.message || 'unknown'}`;
            console.warn(`[metadata-store] ${writeWarning}`);
            return false;
        }
    }

    function schedulePersist() {
        writeQueue = writeQueue.catch(() => {}).then(() => persistNow());
        return writeQueue;
    }

    function findExistingBySourceUrl(sourceUrl) {
        const key = normalizeSourceUrlKey(sourceUrl);
        if (!key) return null;
        const id = sourceUrlIndex.get(key);
        return id ? state.articles[id] || null : null;
    }

    async function recordSuccess(feedSlug, payload) {
        await load();
        const nowIso = payload.fetchedAt || new Date().toISOString();
        const prevMeta = state.feeds[feedSlug] || {
            activeIds: [], retainedIds: [], lastSuccessfulFetchAt: null, lastAttemptedFetchAt: null,
            lastError: '', etag: '', lastModified: '', emptyFeed: false,
        };

        if (payload.notModified) {
            state.feeds[feedSlug] = {
                ...prevMeta,
                lastSuccessfulFetchAt: nowIso,
                lastAttemptedFetchAt: nowIso,
                lastError: '',
                etag: payload.etag || prevMeta.etag,
                lastModified: payload.lastModified || prevMeta.lastModified,
            };
            state.updatedAt = nowIso;
            await schedulePersist();
            return state.feeds[feedSlug];
        }

        const incoming = Array.isArray(payload.items) ? payload.items.slice(0, maxFeedItems) : [];
        const activeIds = [];
        const activeSeen = new Set();

        for (const item of incoming) {
            // Deduplicate across feeds by persisted ID OR normalized sourceUrl so cross-listed RSS articles share ONE canonical identity!
            const existing = state.articles[item.id] || findExistingBySourceUrl(item.sourceUrl);
            const canonicalId = existing?.id || item.id;
            if (activeSeen.has(canonicalId)) continue;
            activeSeen.add(canonicalId);

            const feedSlugs = new Set(existing?.feedSlugs || []);
            feedSlugs.add(feedSlug);
            const slugList = [...feedSlugs];

            // Stable deterministic primarySlug (never flip an already-assigned category slug; promote home-only when a category slug appears)
            const primarySlug = resolvePrimarySlug(existing?.primarySlug, slugList);

            // Resolve numericId collision without overwriting any existing or recently-retired numericId
            let numericId = existing?.numericId ?? item.numericId;
            while (
                (state.numericIndex[String(numericId)] && state.numericIndex[String(numericId)] !== canonicalId)
                || (!existing && retiredNumericIds.has(numericId))
            ) {
                numericId += 1;
            }

            const merged = {
                ...existing,
                ...item,
                id: canonicalId,
                numericId,
                feedSlugs: slugList,
                primarySlug,
                // Preserve first non-'Trang chủ' zone if incoming is from 'home'
                zone: (item.zone && item.zone !== 'Trang chủ') ? item.zone : (existing?.zone || item.zone),
                firstSeenAt: existing?.firstSeenAt || nowIso,
                lastSeenAt: nowIso,
                dataSource: 'rss',
            };
            merged.canonicalPath = computeCanonicalPath(merged);
            if (existing?.sourceUrl && existing.sourceUrl !== merged.sourceUrl) {
                const prevUrlKey = normalizeSourceUrlKey(existing.sourceUrl);
                if (prevUrlKey && sourceUrlIndex.get(prevUrlKey) === canonicalId) {
                    sourceUrlIndex.delete(prevUrlKey);
                }
            }
            state.articles[canonicalId] = merged;
            state.numericIndex[String(numericId)] = canonicalId;
            if (merged.sourceUrl) {
                const urlKey = normalizeSourceUrlKey(merged.sourceUrl);
                if (urlKey) sourceUrlIndex.set(urlKey, canonicalId);
            }
            activeIds.push(canonicalId);
        }

        // Preserve previous IDs in retainedIds so direct article URLs remain resolvable after RSS rolloff
        const retainedSet = new Set(activeIds);
        for (const oldId of prevMeta.retainedIds || []) {
            if (Object.hasOwn(state.articles, oldId) && retainedSet.size < maxFeedItems * 3) {
                retainedSet.add(oldId);
            }
        }

        state.feeds[feedSlug] = {
            activeIds,
            retainedIds: [...retainedSet],
            lastSuccessfulFetchAt: nowIso,
            lastAttemptedFetchAt: nowIso,
            lastError: '',
            etag: payload.etag || '',
            lastModified: payload.lastModified || '',
            emptyFeed: Boolean(payload.emptyFeed),
        };
        state.updatedAt = nowIso;
        await schedulePersist();
        return state.feeds[feedSlug];
    }

    async function recordFailure(feedSlug, errorMessage) {
        await load();
        const nowIso = new Date().toISOString();
        const prevMeta = state.feeds[feedSlug] || {
            activeIds: [], retainedIds: [], lastSuccessfulFetchAt: null, lastAttemptedFetchAt: null,
            lastError: '', etag: '', lastModified: '', emptyFeed: false,
        };
        state.feeds[feedSlug] = {
            ...prevMeta,
            lastAttemptedFetchAt: nowIso,
            lastError: String(errorMessage || 'Lỗi kết nối RSS.'),
        };
        // Persist failure timestamp only if already writable; never overwrite lastSuccessfulFetchAt or activeIds!
        if (writable) await schedulePersist();
        return state.feeds[feedSlug];
    }

    function getFeedMeta(feedSlug) {
        return state.feeds[feedSlug] || null;
    }

    function getFeedArticles(feedSlug, { includeRetained = false } = {}) {
        const meta = state.feeds[feedSlug];
        if (!meta) return [];
        const ids = includeRetained ? meta.retainedIds : meta.activeIds;
        return ids.map((id) => state.articles[id]).filter(Boolean);
    }

    function getArticleById(id) {
        if (Object.hasOwn(state.articles, id)) return state.articles[id];
        const mapped = state.numericIndex[String(id)];
        return mapped ? state.articles[mapped] || null : null;
    }

    function getKnownZoneForUrl(sourceUrl) {
        const found = findExistingBySourceUrl(sourceUrl);
        if (found && found.zone && found.zone !== 'Trang chủ') return found.zone;
        return '';
    }

    function getKnownPrimarySlugForUrl(sourceUrl) {
        const found = findExistingBySourceUrl(sourceUrl);
        return found ? resolvePrimarySlug(found.primarySlug, found.feedSlugs) : '';
    }

    function getStats() {
        const serializedBytes = lastSerializedBytes || Buffer.byteLength(JSON.stringify(state), 'utf8');
        return {
            filePath,
            version: state.version,
            updatedAt: state.updatedAt,
            totalArticles: Object.keys(state.articles).length,
            maxArticles,
            maxStoreBytes,
            serializedBytes,
            feedCount: Object.keys(state.feeds).length,
            writable,
            writeWarning,
            corruptRecovered,
            capacityDegraded,
            capacityWarning,
        };
    }

    return {
        load,
        recordSuccess,
        recordFailure,
        getFeedMeta,
        getFeedArticles,
        getArticleById,
        getKnownZoneForUrl,
        getKnownPrimarySlugForUrl,
        getStats,
        flush: () => writeQueue,
    };
}

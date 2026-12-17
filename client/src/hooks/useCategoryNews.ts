import { useCallback, useEffect, useRef, useState } from 'react';
import { categoryMessages } from '../config/categoryConfig.ts';
import { CategoryDataError, normalizeCategoryArticles } from '../services/categoryDataService.ts';
import type { CategoryLoadPayload } from '../services/categoryDataService.ts';
import type { CategoryFreshnessMeta, CategoryLoader, CategoryLoadState } from '../types/category.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { loadCategory, markCategoryNetworkError } from '../store/slice/CategoryNewsSlice.ts';
import { selectCategoryArticles, selectCategoryMeta } from '../store/categorySelectors.ts';

export const CATEGORY_CACHE_TTL_MS = 180_000;
const STALE_RETRY_WINDOW_MS = 30_000;
const FOCUS_REVALIDATE_THROTTLE_MS = 15_000;

type RequestSnapshot = CategoryLoadState & { slug?: string; loader?: CategoryLoader; attempt?: number };

function isCategoryPayload(value: unknown): value is CategoryLoadPayload {
    return value !== null && typeof value === 'object' && 'articles' in value && 'freshness' in value;
}

export function useCategoryNews(slug: string, loader: CategoryLoader, ttlMs = CATEGORY_CACHE_TTL_MS) {
    const dispatch = useAppDispatch();
    const cachedArticles = useAppSelector((state) => selectCategoryArticles(state, slug));
    const meta = useAppSelector((state) => selectCategoryMeta(state, slug));
    const hasCachedData = useAppSelector((state) => Object.hasOwn(state.categoryNews.bySlug, slug));

    const [retryState, setRetryState] = useState({ slug, count: 0 });
    const attempt = retryState.slug === slug ? retryState.count : 0;
    const [state, setState] = useState<RequestSnapshot>({ status: 'loading', articles: [], error: '' });
    const requestSeq = useRef(0);
    const lastFocusCheck = useRef(0);
    const hasValidCache = hasCachedData && (cachedArticles.length > 0 || Boolean(meta?.emptyFeed));
    const hasCachedRef = useRef(hasValidCache);
    const metaRef = useRef(meta);

    useEffect(() => {
        hasCachedRef.current = hasValidCache;
        metaRef.current = meta;
    }, [hasValidCache, meta]);

    useEffect(() => {
        const currentMeta = metaRef.current;
        const isFresh = Boolean(
            hasCachedRef.current
            && currentMeta?.fetchedAt
            && !currentMeta.networkError
            && (Date.now() - currentMeta.fetchedAt) < ttlMs,
        );
        if (isFresh && attempt === 0) return;
        const seq = ++requestSeq.current;
        const controller = new AbortController();

        async function load() {
            try {
                const raw = await loader(slug, { signal: controller.signal });
                if (controller.signal.aborted || seq !== requestSeq.current) return;
                let articles;
                let freshness: CategoryFreshnessMeta;
                if (isCategoryPayload(raw)) {
                    articles = normalizeCategoryArticles(raw.articles);
                    freshness = raw.freshness;
                } else {
                    articles = normalizeCategoryArticles(raw);
                    const dataSource = articles.some((a) => a.dataSource === 'rss')
                        ? 'rss'
                        : articles.some((a) => a.dataSource === 'rss-cache')
                            ? 'rss-cache'
                            : 'curated-snapshot';
                    freshness = {
                        fetchedAt: Date.now(),
                        dataSource,
                        stale: dataSource !== 'rss',
                        refreshStatus: dataSource === 'rss' ? 'fresh' : 'curated-only',
                        lastSuccessfulFetchAt: null,
                        emptyFeed: false,
                        networkError: false,
                    };
                }
                // Do NOT grant a full fresh 180s TTL if upstream failed (stale=true); allow prompt recovery after 30s
                const effectiveFetchedAt = freshness.stale
                    ? Date.now() - Math.max(0, ttlMs - STALE_RETRY_WINDOW_MS)
                    : Date.now();
                dispatch(loadCategory({
                    slug,
                    articles,
                    fetchedAt: effectiveFetchedAt,
                    dataSource: freshness.dataSource,
                    stale: freshness.stale,
                    refreshStatus: freshness.refreshStatus,
                    lastSuccessfulFetchAt: freshness.lastSuccessfulFetchAt,
                    emptyFeed: freshness.emptyFeed,
                }));
                setState({ slug, loader, attempt, status: 'ready', articles, error: '' });
            } catch (error) {
                if (controller.signal.aborted || seq !== requestSeq.current) return;
                if (hasCachedRef.current) {
                    dispatch(markCategoryNetworkError(slug));
                }
                const cancelled = typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
                const message = cancelled ? categoryMessages.cancelled
                    : error instanceof CategoryDataError ? error.message : categoryMessages.errorDescription;
                setState({ slug, loader, attempt, status: 'error', articles: [], error: message });
            }
        }

        void load();
        return () => controller.abort();
    }, [slug, loader, attempt, dispatch, ttlMs]);

    // Throttled focus/visibility revalidation when TTL expires (lightweight, no continuous idle polling)
    useEffect(() => {
        function maybeRevalidate() {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            const now = Date.now();
            if (now - lastFocusCheck.current < FOCUS_REVALIDATE_THROTTLE_MS) return;
            lastFocusCheck.current = now;
            const currentMeta = metaRef.current;
            if (!currentMeta?.fetchedAt || currentMeta.networkError || (now - currentMeta.fetchedAt) >= ttlMs) {
                setRetryState((prev) => ({ slug, count: prev.slug === slug ? prev.count + 1 : 1 }));
            }
        }
        window.addEventListener('focus', maybeRevalidate);
        document.addEventListener('visibilitychange', maybeRevalidate);
        return () => {
            window.removeEventListener('focus', maybeRevalidate);
            document.removeEventListener('visibilitychange', maybeRevalidate);
        };
    }, [slug, ttlMs]);

    const retry = useCallback(() => {
        setRetryState((prev) => ({ slug, count: prev.slug === slug ? prev.count + 1 : 1 }));
    }, [slug]);

    // Preserve valid cached records during background revalidation or temporary refresh error
    if (hasValidCache) {
        return {
            status: 'ready' as const,
            articles: cachedArticles,
            error: '',
            dataSource: meta?.dataSource,
            fetchedAt: meta?.fetchedAt,
            freshness: meta ?? null,
            retry,
        };
    }

    const currentState: CategoryLoadState = state.slug === slug && state.loader === loader && state.attempt === attempt
        ? state : { status: 'loading', articles: [], error: '' };
    return {
        ...currentState,
        dataSource: meta?.dataSource,
        fetchedAt: meta?.fetchedAt,
        freshness: meta ?? null,
        retry,
    };
}

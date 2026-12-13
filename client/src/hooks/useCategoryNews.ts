import { useEffect, useRef, useState } from 'react';
import { categoryMessages } from '../config/categoryConfig.ts';
import { CategoryDataError, normalizeCategoryArticles } from '../services/categoryDataService.ts';
import type { CategoryLoader, CategoryLoadState } from '../types/category.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { loadCategory } from '../store/slice/CategoryNewsSlice.ts';
import { selectCategoryArticles } from '../store/categorySelectors.ts';

type RequestSnapshot = CategoryLoadState & { slug?: string; loader?: CategoryLoader; attempt?: number };

export function useCategoryNews(slug: string, loader: CategoryLoader) {
    const dispatch = useAppDispatch();
    const cachedArticles = useAppSelector((state) => selectCategoryArticles(state, slug));
    const hasCachedData = useAppSelector((state) => Object.hasOwn(state.categoryNews, slug));
    const completedRequest = useRef<{ slug?: string; loader?: CategoryLoader; attempt?: number }>({});
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<RequestSnapshot>({ status: 'loading', articles: [], error: '' });
    useEffect(() => {
        if (hasCachedData && attempt === 0) return;
        if (completedRequest.current.slug === slug && completedRequest.current.loader === loader && completedRequest.current.attempt === attempt) return;
        const controller = new AbortController();
        async function load() {
            try {
                const articles = normalizeCategoryArticles(await loader(slug, { signal: controller.signal }));
                if (!controller.signal.aborted) {
                    completedRequest.current = { slug, loader, attempt };
                    dispatch(loadCategory({ slug, articles }));
                    setState({ slug, loader, attempt, status: 'ready', articles, error: '' });
                }
            } catch (error) {
                if (controller.signal.aborted) return;
                const cancelled = typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
                const message = cancelled ? categoryMessages.cancelled
                    : error instanceof CategoryDataError ? error.message : categoryMessages.errorDescription;
                setState({ slug, loader, attempt, status: 'error', articles: [], error: message });
            }
        }
        load();
        return () => controller.abort();
    }, [slug, loader, attempt, dispatch, hasCachedData, cachedArticles]);
    if (hasCachedData && attempt === 0) {
        return { status: 'ready' as const, articles: cachedArticles, error: '', retry: () => setAttempt((value) => value + 1) };
    }
    const currentState: CategoryLoadState = state.slug === slug && state.loader === loader && state.attempt === attempt
        ? state : { status: 'loading', articles: [], error: '' };
    return { ...currentState, retry: () => setAttempt((value) => value + 1) };
}

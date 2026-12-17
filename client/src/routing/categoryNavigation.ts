import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { routes } from './routes.ts';

export type CategoryListState = {
    visibleCount?: number;
    scrollKey?: string;
};

type CategoryListEntry = {
    search: string;
    hash: string;
    state: CategoryListState;
};

type CategoryArticleState = {
    categoryList?: CategoryListEntry;
    educationList?: CategoryListEntry;
};

export function hasCategoryScrollRestoration(pathname: string) {
    const path = pathname.replace(/\/+$/, '').toLowerCase();
    return path === routes.education || path === routes.realEstate || path === routes.health || path === routes.factCheck;
}

export function getScrollKey(location: Location) {
    const { key, pathname, search, hash } = location;
    const listState = hasCategoryScrollRestoration(pathname) ? location.state as CategoryListState | null : null;
    return listState?.scrollKey ?? (key === 'default' ? `${pathname}${search}${hash}` : key);
}

const MAX_SCROLL_ENTRIES = 50;
const scrollPositions = new Map<string, number>();

export function useCategoryScrollRestoration(enabled: boolean) {
    const location = useLocation();
    const key = getScrollKey(location);
    const { hash } = location;
    useLayoutEffect(() => {
        if (!enabled) return;
        const savedPosition = scrollPositions.get(key);
        if (savedPosition !== undefined) {
            window.scrollTo(0, savedPosition);
        } else if (hash) {
            document.getElementById(hash.slice(1))?.scrollIntoView();
        }
        return () => {
            scrollPositions.delete(key);
            scrollPositions.set(key, window.scrollY);
            if (scrollPositions.size > MAX_SCROLL_ENTRIES) {
                const oldestKey = scrollPositions.keys().next().value;
                if (oldestKey !== undefined) scrollPositions.delete(oldestKey);
            }
        };
    }, [enabled, key, hash]);
}

export function getCategoryListEntry(location: Location) {
    const state = location.state as CategoryArticleState | null;
    return state?.categoryList ?? state?.educationList;
}

export function getCategoryArticleState(location: Location): CategoryArticleState | undefined {
    if (!hasCategoryScrollRestoration(location.pathname)) return location.state as CategoryArticleState | undefined;

    const { search, hash } = location;
    const listState = location.state as CategoryListState | null;
    return {
        categoryList: {
            search,
            hash,
            state: { visibleCount: listState?.visibleCount, scrollKey: getScrollKey(location) },
        },
    };
}

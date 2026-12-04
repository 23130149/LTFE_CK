import type { Location } from 'react-router-dom';
import { routes } from './routes.ts';

export type EducationListState = {
    visibleCount?: number;
    scrollKey?: string;
};

export type EducationArticleState = {
    educationList?: {
        search: string;
        hash: string;
        state: EducationListState;
    };
};

function isEducationList(pathname: string) {
    return pathname.replace(/\/+$/, '').toLowerCase() === routes.education;
}

export function getScrollKey(location: Location) {
    const { key, pathname, search, hash } = location;
    const listState = isEducationList(pathname) ? location.state as EducationListState | null : null;
    return listState?.scrollKey ?? (key === 'default' ? `${pathname}${search}${hash}` : key);
}

export function getEducationArticleState(location: Location): EducationArticleState | undefined {
    if (!isEducationList(location.pathname)) return location.state as EducationArticleState | undefined;

    const { search, hash } = location;
    const listState = location.state as EducationListState | null;
    return {
        educationList: {
            search,
            hash,
            state: { visibleCount: listState?.visibleCount, scrollKey: getScrollKey(location) },
        },
    };
}

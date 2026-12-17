export interface FreshnessMeta {
    dataSource: 'rss' | 'rss-cache' | 'curated-snapshot';
    stale: boolean;
    refreshStatus: string;
    lastSuccessfulFetchAt: string | null;
    emptyFeed?: boolean;
    fetchedAt: number;
    networkError?: boolean;
}

export interface Article {
    id: number;
    rssId?: string;
    title: string;
    sapo: string;
    zone: string;
    time: string;
    image: string;
    publishedAt?: string;
    canonicalPath?: string;
    content?: string[];
    demoViews?: number;
    guide?: boolean;
    topics?: string[];
    sourceUrl?: string;
    author?: string;
    dataSource?: 'rss' | 'rss-cache' | 'curated-snapshot';
}

export type { NavigationItem as MenuItem } from './navigation.ts';

export interface SectionArticle {
    id: number | string;
    title: string;
    sapo: string;
    zone: string;
    time: string;
    image: string;
    href?: string;
}

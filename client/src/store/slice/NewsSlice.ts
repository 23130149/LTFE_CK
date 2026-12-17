import { createSelector, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { Article, FreshnessMeta } from '../../types/Article.ts'
import type { RootState } from '../Store.ts'

type NewsViews = Record<number, number>
type NewsState = {
    articles: Article[]
    views: NewsViews
    fetchedAt: number
    freshness: FreshnessMeta | null
}

type LoadNewsPayload = Article[] | { articles: Article[]; freshness?: FreshnessMeta | null }

const storageKey = 'ltfe-ck:news-views:v1'

function readNewsViews(): NewsViews {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
        if (!value || typeof value !== 'object' || Array.isArray(value)) return {}

        const views: NewsViews = {}
        for (const [key, count] of Object.entries(value)) {
            const id = Number(key)
            if (String(id) === key && Number.isSafeInteger(id) && id > 0 && Number.isSafeInteger(count) && count > 0) {
                views[id] = count
            }
        }
        return views
    } catch {
        return {}
    }
}

const MAX_STORED_NEWS_VIEWS = 200;
const recentViewedIds = new Set<number>();

export function saveNewsViews(views: NewsViews) {
    try {
        const entries = Object.entries(views);
        let trimmed: NewsViews = views;
        if (entries.length > MAX_STORED_NEWS_VIEWS) {
            // Retain most recently viewed entries first, then highest-count entries, without changing the ltfe-ck:news-views:v1 JSON schema
            const recentOrder = [...recentViewedIds];
            const recentRank = new Map(recentOrder.map((id, idx) => [id, idx]));
            const sorted = entries.toSorted(([aKey, aCount], [bKey, bCount]) => {
                const aRank = recentRank.get(Number(aKey)) ?? -1;
                const bRank = recentRank.get(Number(bKey)) ?? -1;
                if (aRank !== bRank) return bRank - aRank;
                return bCount - aCount;
            });
            trimmed = Object.fromEntries(sorted.slice(0, MAX_STORED_NEWS_VIEWS));
        }
        localStorage.setItem(storageKey, JSON.stringify(trimmed))
    } catch {
        //Redux giữ count cho session hiện tại khi storage không khả dụng
    }
}

const initialState = (): NewsState => ({ articles: [], views: readNewsViews(), fetchedAt: 0, freshness: null })

const newsSlice = createSlice({
    name: 'news',
    initialState,
    reducers: {
        load: (state, action: PayloadAction<LoadNewsPayload>) => {
            const articles = Array.isArray(action.payload) ? action.payload : action.payload.articles
            const freshness = Array.isArray(action.payload) ? null : (action.payload.freshness ?? null)
            state.articles = articles
            state.freshness = freshness
            // Do not grant a full fresh TTL window if the upstream response was stale/failed
            if (articles.length === 0) {
                state.fetchedAt = 0
            } else if (freshness?.stale) {
                state.fetchedAt = Date.now() - 150_000
            } else {
                state.fetchedAt = Date.now()
            }
        },
        markNewsNetworkError: (state) => {
            if (state.freshness) {
                state.freshness = { ...state.freshness, stale: true, networkError: true }
            } else if (state.articles.length > 0) {
                state.freshness = {
                    dataSource: 'curated-snapshot',
                    stale: true,
                    refreshStatus: 'network-error',
                    lastSuccessfulFetchAt: null,
                    fetchedAt: state.fetchedAt,
                    networkError: true,
                }
            }
        },
        countArticleView: (state, action: PayloadAction<number>) => {
            const id = action.payload
            if (Number.isSafeInteger(id) && id > 0) {
                state.views[id] = Math.min((state.views[id] ?? 0) + 1, Number.MAX_SAFE_INTEGER)
                recentViewedIds.delete(id)
                recentViewedIds.add(id)
            }
        },
    },
})

export const { load, markNewsNetworkError, countArticleView } = newsSlice.actions
export default newsSlice.reducer

export const selectNewsArticles = (state: RootState) => state.news.articles
export const selectNewsViews = (state: RootState) => state.news.views
export const selectNewsFetchedAt = (state: RootState) => state.news.fetchedAt
export const selectNewsFreshness = (state: RootState) => state.news.freshness

export function getNewsViewCount(article: Article, views: NewsViews) {
    return (article.demoViews ?? 0) + (views[article.id] ?? 0)
}

export const selectGuides = createSelector([selectNewsArticles], articles => articles.filter(article => article.guide))
export const selectNewsTopics = createSelector([selectNewsArticles], articles =>
    [...new Set(articles.flatMap(article => article.topics ?? []))],
)

function newestFirst(a: Article, b: Article) {
    if (!a.publishedAt || !b.publishedAt) return Number(Boolean(b.publishedAt)) - Number(Boolean(a.publishedAt))
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
}

export const selectLatestNews = createSelector([selectNewsArticles], articles => articles.toSorted(newestFirst))

export const selectPopularNews = createSelector([selectNewsArticles, selectNewsViews], (articles, views) =>
    articles.toSorted((a, b) => getNewsViewCount(b, views) - getNewsViewCount(a, views) || newestFirst(a, b)),
)

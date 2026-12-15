import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { Article } from '../../types/Article.ts'
import type { RootState } from '../Store.ts'

type NewsViews = Record<number, number>
type NewsState = { views: NewsViews }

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

export function saveNewsViews(views: NewsViews) {
    try {
        localStorage.setItem(storageKey, JSON.stringify(views))
    } catch {
        // Redux keeps the count for the current session when storage is unavailable.
    }
}

const initialState = (): NewsState => ({ views: readNewsViews() })

const newsSlice = createSlice({
    name: 'news',
    initialState,
    reducers: {
        countArticleView: (state, action: PayloadAction<number>) => {
            const id = action.payload
            state.views[id] = Math.min((state.views[id] ?? 0) + 1, Number.MAX_SAFE_INTEGER)
        },
    },
})

export const { countArticleView } = newsSlice.actions
export default newsSlice.reducer

export const selectNewsViews = (state: RootState) => state.news.views

export function getNewsViewCount(article: Article, views: NewsViews) {
    return (article.demoViews ?? 0) + (views[article.id] ?? 0)
}

function newestFirst(a: Article, b: Article) {
    return (Date.parse(b.publishedAt ?? '') || 0) - (Date.parse(a.publishedAt ?? '') || 0)
}

export function sortLatestNews(articles: Article[]) {
    return articles.toSorted(newestFirst)
}

export function sortPopularNews(articles: Article[], views: NewsViews) {
    return articles.toSorted((a, b) => getNewsViewCount(b, views) - getNewsViewCount(a, views) || newestFirst(a, b))
}

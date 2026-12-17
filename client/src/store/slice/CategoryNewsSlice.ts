import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { CategoryArticle, CategoryFreshnessMeta } from '../../types/category.ts'

export interface CategoryNewsState {
    bySlug: Partial<Record<string, CategoryArticle[]>>
    meta: Partial<Record<string, CategoryFreshnessMeta>>
}

const initialState: CategoryNewsState = {
    bySlug: {},
    meta: {},
}

const categoryNewsSlice = createSlice({
    name: 'categoryNews',
    initialState,
    reducers: {
        loadCategory: (
            state,
            action: PayloadAction<{
                slug: string
                articles: CategoryArticle[]
                fetchedAt?: number
                dataSource?: 'rss' | 'rss-cache' | 'curated-snapshot'
                stale?: boolean
                refreshStatus?: string
                lastSuccessfulFetchAt?: string | null
                emptyFeed?: boolean
            }>,
        ) => {
            const {
                slug,
                articles,
                fetchedAt = Date.now(),
                dataSource = 'curated-snapshot',
                stale = false,
                refreshStatus = dataSource === 'rss' ? 'fresh' : 'curated-only',
                lastSuccessfulFetchAt = null,
                emptyFeed = false,
            } = action.payload
            state.bySlug[slug] = articles
            state.meta[slug] = {
                fetchedAt,
                dataSource,
                stale,
                refreshStatus,
                lastSuccessfulFetchAt,
                emptyFeed,
                networkError: false,
            }
        },
        markCategoryNetworkError: (state, action: PayloadAction<string>) => {
            const slug = action.payload
            const prev = state.meta[slug]
            if (prev) {
                state.meta[slug] = {
                    ...prev,
                    stale: true,
                    networkError: true,
                }
            }
        },
        invalidateCategory: (state, action: PayloadAction<string>) => {
            delete state.meta[action.payload]
        },
    },
})

export const { loadCategory, markCategoryNetworkError, invalidateCategory } = categoryNewsSlice.actions
export { selectCategoryArticles, selectCategoryMeta } from '../categorySelectors.ts'
export default categoryNewsSlice.reducer

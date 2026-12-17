import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { SavedArticleRecord } from '../../services/bookmarksStorage.ts'

export type BookmarksPersistenceStatus = 'ready' | 'unavailable' | 'protected'

export type BookmarksState = {
    items: SavedArticleRecord[]
    persistence: BookmarksPersistenceStatus
    warning: string
}

const initialState: BookmarksState = {
    items: [],
    persistence: 'ready',
    warning: '',
}

const bookmarksSlice = createSlice({
    name: 'bookmarks',
    initialState,
    reducers: {
        bookmarksSynced(state, action: PayloadAction<{ items: SavedArticleRecord[]; persistence: BookmarksPersistenceStatus; warning: string }>) {
            state.items = action.payload.items
            state.persistence = action.payload.persistence
            state.warning = action.payload.warning
        },
    },
})

export const { bookmarksSynced } = bookmarksSlice.actions
export default bookmarksSlice.reducer

import { matchesArticleIdentity } from '../../services/articleIdentity.ts'

export const selectSavedArticles = (state: { bookmarks: BookmarksState }) => state.bookmarks.items
export const selectIsArticleSaved = (
    state: { bookmarks: BookmarksState },
    key: string | null,
    aliasKeys: readonly string[] = [],
) => Boolean(key && state.bookmarks.items.some((item) => matchesArticleIdentity(item.key, key, aliasKeys)))

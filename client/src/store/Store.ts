import { configureStore } from '@reduxjs/toolkit'
import newsReducer, { saveNewsViews } from './slice/NewsSlice.ts'
import categoryNewsReducer from './slice/CategoryNewsSlice.ts'
import communityReducer from './slice/CommunitySlice.ts'
import bookmarksReducer from './slice/BookmarksSlice.ts'
import { readInitialCommunityState, subscribeCommunityPersistence } from './communityPersistence.ts'
import { readInitialBookmarksState, subscribeBookmarksPersistence } from './bookmarksPersistence.ts'

export const store = configureStore({
    reducer: {
        news: newsReducer,
        categoryNews: categoryNewsReducer,
        community: communityReducer,
        bookmarks: bookmarksReducer,
    },
    preloadedState: {
        community: readInitialCommunityState(),
        bookmarks: readInitialBookmarksState(),
    },
})

subscribeCommunityPersistence(store)
subscribeBookmarksPersistence(store)

let lastNewsViews = store.getState().news.views
store.subscribe(() => {
    const { views } = store.getState().news
    if (views !== lastNewsViews) {
        lastNewsViews = views
        saveNewsViews(views)
    }
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

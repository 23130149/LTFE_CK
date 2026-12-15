import { configureStore } from '@reduxjs/toolkit'
import newsReducer, { saveNewsViews } from './slice/NewsSlice.ts'

export const store = configureStore({
    reducer: {
        news: newsReducer,
    },
})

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

import {
    bookmarksMaxItems,
    bookmarksStorageKey,
    bookmarksStorageLimit,
    buildBookmarkRecord,
    parseBookmarksPayload,
    serializeBookmarksPayload,
} from '../services/bookmarksStorage.ts'
import type { BookmarkInput, SavedArticleRecord } from '../services/bookmarksStorage.ts'
import { matchesArticleIdentity, normalizeArticleKey } from '../services/articleIdentity.ts'
import { bookmarksSynced } from './slice/BookmarksSlice.ts'
import type { BookmarksPersistenceStatus, BookmarksState } from './slice/BookmarksSlice.ts'

const protectedMessage = 'Dữ liệu bài đã lưu hiện có không đúng định dạng và được giữ nguyên để tránh mất dữ liệu.'
const unavailableMessage = 'Không thể lưu bài viết vào bộ nhớ trình duyệt này. Thay đổi chỉ giữ trong phiên hiện tại.'
const limitMessage = `Đã đạt giới hạn ${bookmarksMaxItems} bài đã lưu trên trình duyệt này. Hãy bỏ lưu bớt trước khi thêm mới.`

type BookmarksStore = {
    getState: () => { bookmarks: BookmarksState }
    dispatch: (action: ReturnType<typeof bookmarksSynced>) => unknown
}

let activeStore: BookmarksStore | null = null
let sessionItems: SavedArticleRecord[] = []

function readStorage(): { items: SavedArticleRecord[]; persistence: BookmarksPersistenceStatus; warning: string; raw: string | null } {
    let raw: string | null
    try {
        raw = localStorage.getItem(bookmarksStorageKey)
    } catch {
        return { items: sessionItems, persistence: 'unavailable', warning: unavailableMessage, raw: null }
    }
    if (raw === null) {
        return { items: [], persistence: 'ready', warning: '', raw: null }
    }
    if (raw.length > bookmarksStorageLimit) {
        return { items: sessionItems, persistence: 'protected', warning: protectedMessage, raw }
    }
    try {
        const parsed = parseBookmarksPayload(JSON.parse(raw))
        if (!parsed) return { items: sessionItems, persistence: 'protected', warning: protectedMessage, raw }
        return { items: parsed, persistence: 'ready', warning: '', raw }
    } catch {
        return { items: sessionItems, persistence: 'protected', warning: protectedMessage, raw }
    }
}

export function readInitialBookmarksState(): BookmarksState {
    const result = readStorage()
    sessionItems = result.items
    return { items: result.items, persistence: result.persistence, warning: result.warning }
}

async function withBookmarksLock<T>(task: () => T): Promise<T> {
    if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
        try {
            return await navigator.locks.request(bookmarksStorageKey, task)
        } catch {
            // Fall back to direct execution when Web Locks is unavailable in this context.
        }
    }
    return task()
}

export function refreshBookmarksFromStorage() {
    if (!activeStore) return
    const result = readStorage()
    if (result.persistence === 'ready') {
        sessionItems = result.items
    }
    activeStore.dispatch(bookmarksSynced({ items: result.items, persistence: result.persistence, warning: result.warning }))
}

export function subscribeBookmarksPersistence(store: BookmarksStore) {
    activeStore = store
    if (typeof window === 'undefined') return () => {}
    const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === bookmarksStorageKey) refreshBookmarksFromStorage()
    }
    const onFocus = () => refreshBookmarksFromStorage()
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onFocus)
    return () => {
        window.removeEventListener('storage', onStorage)
        window.removeEventListener('focus', onFocus)
        window.removeEventListener('pageshow', onFocus)
    }
}

export async function toggleArticleBookmark(
    input: BookmarkInput & { aliasKeys?: readonly string[] },
): Promise<{ ok: boolean; saved: boolean; persisted: boolean; error: string }> {
    const key = normalizeArticleKey(input.key)
    if (!key) return { ok: false, saved: false, persisted: false, error: 'Đường dẫn bài viết không hợp lệ.' }
    const aliases = input.aliasKeys ?? []

    return withBookmarksLock(() => {
        const current = readStorage()
        const baseItems = current.persistence === 'ready' ? current.items : sessionItems
        const exists = baseItems.some((item) => matchesArticleIdentity(item.key, key, aliases))
        let nextItems: SavedArticleRecord[]
        let saved: boolean

        if (exists) {
            nextItems = baseItems.filter((item) => !matchesArticleIdentity(item.key, key, aliases))
            saved = false
        } else {
            if (baseItems.length >= bookmarksMaxItems) {
                return { ok: false, saved: false, persisted: current.persistence === 'ready', error: limitMessage }
            }
            const record = buildBookmarkRecord({ ...input, key })
            if (!record) return { ok: false, saved: false, persisted: false, error: 'Thiếu thông tin bài viết để lưu.' }
            nextItems = [record, ...baseItems]
            saved = true
        }

        if (current.persistence !== 'ready') {
            sessionItems = nextItems
            activeStore?.dispatch(bookmarksSynced({ items: nextItems, persistence: current.persistence, warning: current.warning }))
            return { ok: true, saved, persisted: false, error: current.warning }
        }

        const serialized = serializeBookmarksPayload(nextItems)
        if (!serialized) {
            return { ok: false, saved: exists, persisted: true, error: limitMessage }
        }

        try {
            localStorage.setItem(bookmarksStorageKey, serialized)
            sessionItems = nextItems
            activeStore?.dispatch(bookmarksSynced({ items: nextItems, persistence: 'ready', warning: '' }))
            return { ok: true, saved, persisted: true, error: '' }
        } catch {
            sessionItems = nextItems
            activeStore?.dispatch(bookmarksSynced({ items: nextItems, persistence: 'unavailable', warning: unavailableMessage }))
            return { ok: true, saved, persisted: false, error: unavailableMessage }
        }
    })
}

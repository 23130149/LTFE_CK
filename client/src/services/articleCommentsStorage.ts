import { createLocalId, matchesArticleIdentity, normalizeArticleKey } from './articleIdentity.ts'

export const articleCommentsStorageKey = 'ltfe-ck:article-comments:v1'
export const articleCommentsMaxItems = 300
export const articleCommentsMaxBodyLength = 1000
export const articleCommentsMaxAuthorLength = 50
export const articleCommentsStorageLimit = 300_000
const DUPLICATE_WINDOW_MS = 5000
const SAME_TAB_EVENT = 'ltfe-ck:article-comments-updated'

export type ArticleCommentRecord = {
    id: string
    articleKey: string
    author: string
    body: string
    createdAt: string
    updatedAt?: string
}

export type ArticleCommentsStatus = 'ready' | 'unavailable' | 'protected'

export type ArticleCommentsSnapshot = {
    items: ArticleCommentRecord[]
    status: ArticleCommentsStatus
    warning: string
}

type CommentsPayloadV1 = {
    version: 1
    items: ArticleCommentRecord[]
}

const protectedMessage = 'Dữ liệu bình luận hiện có trên trình duyệt không đúng định dạng và được giữ nguyên.'
const unavailableMessage = 'Không thể lưu bình luận trên trình duyệt này (bộ nhớ đầy hoặc bị chặn).'
const limitMessage = `Đã đạt giới hạn ${articleCommentsMaxItems} bình luận trên trình duyệt này. Hãy xóa bớt bình luận cũ trước khi gửi thêm.`

function isIsoDate(value: unknown): value is string {
    return typeof value === 'string' && value.length >= 10 && !Number.isNaN(Date.parse(value))
}

export function parseArticleCommentsPayload(value: unknown): ArticleCommentRecord[] | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const record = value as Record<string, unknown>
    if (record.version !== 1 || !Array.isArray(record.items)) return null
    const seen = new Set<string>()
    const items: ArticleCommentRecord[] = []
    for (const entry of record.items) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
        const row = entry as Record<string, unknown>
        const id = typeof row.id === 'string' ? row.id.trim() : ''
        const articleKey = normalizeArticleKey(typeof row.articleKey === 'string' ? row.articleKey : '')
        const author = typeof row.author === 'string' ? row.author.trim().slice(0, articleCommentsMaxAuthorLength) : ''
        const body = typeof row.body === 'string' ? row.body.trim() : ''
        if (!id || !articleKey || !author || !body || body.length > articleCommentsMaxBodyLength || !isIsoDate(row.createdAt)) return null
        if (row.updatedAt !== undefined && !isIsoDate(row.updatedAt)) return null
        if (seen.has(id)) continue
        seen.add(id)
        items.push(row.updatedAt ? { id, articleKey, author, body, createdAt: row.createdAt, updatedAt: row.updatedAt } : { id, articleKey, author, body, createdAt: row.createdAt })
        if (items.length > articleCommentsMaxItems) return null
    }
    return items
}

export function readArticleCommentsSnapshot(): ArticleCommentsSnapshot {
    let raw: string | null
    try {
        raw = localStorage.getItem(articleCommentsStorageKey)
    } catch {
        return { items: [], status: 'unavailable', warning: unavailableMessage }
    }
    if (raw === null) return { items: [], status: 'ready', warning: '' }
    if (raw.length > articleCommentsStorageLimit) return { items: [], status: 'protected', warning: protectedMessage }
    try {
        const parsed = parseArticleCommentsPayload(JSON.parse(raw))
        if (!parsed) return { items: [], status: 'protected', warning: protectedMessage }
        return { items: parsed, status: 'ready', warning: '' }
    } catch {
        return { items: [], status: 'protected', warning: protectedMessage }
    }
}

async function withCommentsLock<T>(task: () => T): Promise<T> {
    if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
        try {
            return await navigator.locks.request(articleCommentsStorageKey, task)
        } catch {
            // Fall back to direct execution when Web Locks is unavailable.
        }
    }
    return task()
}

function notifySameTab() {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(SAME_TAB_EVENT))
    }
}

export function subscribeArticleComments(onChange: (snapshot: ArticleCommentsSnapshot) => void): () => void {
    if (typeof window === 'undefined') return () => {}
    const emit = () => onChange(readArticleCommentsSnapshot())
    const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === articleCommentsStorageKey) emit()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', emit)
    window.addEventListener('pageshow', emit)
    window.addEventListener(SAME_TAB_EVENT, emit)
    return () => {
        window.removeEventListener('storage', onStorage)
        window.removeEventListener('focus', emit)
        window.removeEventListener('pageshow', emit)
        window.removeEventListener(SAME_TAB_EVENT, emit)
    }
}

export async function addArticleComment(input: { articleKey: string; author: string; body: string }): Promise<{ ok: boolean; comment?: ArticleCommentRecord; error: string }> {
    const articleKey = normalizeArticleKey(input.articleKey)
    if (!articleKey) return { ok: false, error: 'Định danh bài viết không hợp lệ.' }
    const author = input.author.trim().slice(0, articleCommentsMaxAuthorLength) || 'Bạn đọc'
    const body = input.body.trim()
    if (!body) return { ok: false, error: 'Vui lòng nhập nội dung bình luận.' }
    if (body.length > articleCommentsMaxBodyLength) {
        return { ok: false, error: `Bình luận tối đa ${articleCommentsMaxBodyLength} ký tự.` }
    }

    return withCommentsLock(() => {
        const snapshot = readArticleCommentsSnapshot()
        if (snapshot.status !== 'ready') {
            return { ok: false, error: snapshot.warning || unavailableMessage }
        }
        const nowMs = Date.now()
        const duplicate = snapshot.items.find(
            (item) =>
                item.articleKey === articleKey &&
                item.author === author &&
                item.body === body &&
                Math.abs(nowMs - Date.parse(item.createdAt)) < DUPLICATE_WINDOW_MS,
        )
        if (duplicate) {
            return { ok: false, error: 'Bình luận này vừa được gửi.' }
        }
        if (snapshot.items.length >= articleCommentsMaxItems) {
            return { ok: false, error: limitMessage }
        }
        const comment: ArticleCommentRecord = {
            id: createLocalId('cmt'),
            articleKey,
            author,
            body,
            createdAt: new Date(nowMs).toISOString(),
        }
        const nextItems = [comment, ...snapshot.items]
        const payload: CommentsPayloadV1 = { version: 1, items: nextItems }
        const raw = JSON.stringify(payload)
        if (raw.length > articleCommentsStorageLimit) {
            return { ok: false, error: limitMessage }
        }
        try {
            localStorage.setItem(articleCommentsStorageKey, raw)
            notifySameTab()
            return { ok: true, comment, error: '' }
        } catch {
            return { ok: false, error: unavailableMessage }
        }
    })
}

export async function editArticleComment(input: { id: string; articleKey: string; aliasKeys?: readonly string[]; body: string }): Promise<{ ok: boolean; error: string }> {
    const articleKey = normalizeArticleKey(input.articleKey)
    if (!articleKey) return { ok: false, error: 'Định danh bài viết không hợp lệ.' }
    const aliases = input.aliasKeys ?? []
    const body = input.body.trim()
    if (!body) return { ok: false, error: 'Nội dung bình luận không được để trống.' }
    if (body.length > articleCommentsMaxBodyLength) {
        return { ok: false, error: `Bình luận tối đa ${articleCommentsMaxBodyLength} ký tự.` }
    }

    return withCommentsLock(() => {
        const snapshot = readArticleCommentsSnapshot()
        if (snapshot.status !== 'ready') return { ok: false, error: snapshot.warning || unavailableMessage }
        const target = snapshot.items.find((item) => item.id === input.id && matchesArticleIdentity(item.articleKey, articleKey, aliases))
        if (!target) return { ok: false, error: 'Không tìm thấy bình luận để chỉnh sửa.' }
        const updatedAt = new Date().toISOString()
        const nextItems = snapshot.items.map((item) => (item.id === input.id ? { ...item, articleKey, body, updatedAt } : item))
        const payload: CommentsPayloadV1 = { version: 1, items: nextItems }
        const raw = JSON.stringify(payload)
        if (raw.length > articleCommentsStorageLimit) return { ok: false, error: limitMessage }
        try {
            localStorage.setItem(articleCommentsStorageKey, raw)
            notifySameTab()
            return { ok: true, error: '' }
        } catch {
            return { ok: false, error: unavailableMessage }
        }
    })
}

export async function deleteArticleComment(input: { id: string; articleKey: string; aliasKeys?: readonly string[] }): Promise<{ ok: boolean; error: string }> {
    const articleKey = normalizeArticleKey(input.articleKey)
    if (!articleKey) return { ok: false, error: 'Định danh bài viết không hợp lệ.' }
    const aliases = input.aliasKeys ?? []

    return withCommentsLock(() => {
        const snapshot = readArticleCommentsSnapshot()
        if (snapshot.status !== 'ready') return { ok: false, error: snapshot.warning || unavailableMessage }
        const nextItems = snapshot.items.filter((item) => !(item.id === input.id && matchesArticleIdentity(item.articleKey, articleKey, aliases)))
        if (nextItems.length === snapshot.items.length) return { ok: false, error: 'Bình luận không tồn tại.' }
        const payload: CommentsPayloadV1 = { version: 1, items: nextItems }
        try {
            localStorage.setItem(articleCommentsStorageKey, JSON.stringify(payload))
            notifySameTab()
            return { ok: true, error: '' }
        } catch {
            return { ok: false, error: unavailableMessage }
        }
    })
}

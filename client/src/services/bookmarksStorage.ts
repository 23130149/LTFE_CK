import { normalizeArticleKey } from './articleIdentity.ts'

export const bookmarksStorageKey = 'ltfe-ck:bookmarks:v1'
export const bookmarksMaxItems = 200
export const bookmarksStorageLimit = 200_000

export type SavedArticleRecord = {
    key: string
    title: string
    zone: string
    summary?: string
    savedAt: string
}

export type BookmarkInput = {
    key: string
    title: string
    zone: string
    summary?: string
}

type BookmarksPayloadV1 = {
    version: 1
    items: SavedArticleRecord[]
}

function isIsoDate(value: unknown): value is string {
    return typeof value === 'string' && value.length >= 10 && !Number.isNaN(Date.parse(value))
}

function cleanText(value: unknown, maxLength: number): string {
    if (typeof value !== 'string') return ''
    return value.trim().slice(0, maxLength)
}

export function parseBookmarksPayload(value: unknown): SavedArticleRecord[] | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const record = value as Record<string, unknown>
    if (record.version !== 1 || !Array.isArray(record.items)) return null
    const seen = new Set<string>()
    const items: SavedArticleRecord[] = []
    for (const entry of record.items) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
        const row = entry as Record<string, unknown>
        const key = normalizeArticleKey(typeof row.key === 'string' ? row.key : '')
        const title = cleanText(row.title, 300)
        const zone = cleanText(row.zone, 100)
        const summary = cleanText(row.summary, 600)
        if (!key || !title || !zone || !isIsoDate(row.savedAt)) return null
        if (seen.has(key)) continue
        seen.add(key)
        items.push(summary ? { key, title, zone, summary, savedAt: row.savedAt } : { key, title, zone, savedAt: row.savedAt })
        if (items.length > bookmarksMaxItems) return null
    }
    return items
}

export function serializeBookmarksPayload(items: SavedArticleRecord[]): string | null {
    if (items.length > bookmarksMaxItems) return null
    const payload: BookmarksPayloadV1 = { version: 1, items }
    const raw = JSON.stringify(payload)
    return raw.length <= bookmarksStorageLimit ? raw : null
}

export function buildBookmarkRecord(input: BookmarkInput): SavedArticleRecord | null {
    const key = normalizeArticleKey(input.key)
    const title = cleanText(input.title, 300)
    const zone = cleanText(input.zone, 100)
    const summary = cleanText(input.summary, 600)
    if (!key || !title || !zone) return null
    const savedAt = new Date().toISOString()
    return summary ? { key, title, zone, summary, savedAt } : { key, title, zone, savedAt }
}

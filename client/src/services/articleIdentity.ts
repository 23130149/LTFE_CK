const VALID_CATEGORY_SLUGS = new Set([
    'giao-duc',
    'thoi-su',
    'the-gioi',
    'phap-luat',
    'kinh-doanh',
    'cong-nghe',
    'nha-dat',
    'suc-khoe',
    'gia-that',
    'xe',
    'du-lich',
    'van-hoa',
    'giai-tri',
    'the-thao',
])

export function normalizeArticleKey(rawPath: string): string | null {
    if (typeof rawPath !== 'string') return null
    const trimmed = rawPath.trim()
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null
    const pathname = trimmed.split(/[?#]/, 1)[0]
    if (/^\/bai\/\d+$/.test(pathname)) return pathname
    const match = pathname.match(/^\/([a-z-]+)\/bai\/([a-zA-Z0-9_%-]+)$/)
    if (!match) return null
    const [, slug, encodedId] = match
    if (!VALID_CATEGORY_SLUGS.has(slug)) return null
    let decoded: string
    try {
        decoded = decodeURIComponent(encodedId)
    } catch {
        return null
    }
    if (!decoded || decoded.includes('/') || decoded.includes('..')) return null
    return `/${slug}/bai/${encodeURIComponent(decoded)}`
}

export function isValidArticleKey(key: string): boolean {
    return normalizeArticleKey(key) === key
}

export function extractRssIdFromKey(key: string | null | undefined): string | null {
    if (typeof key !== 'string') return null
    const match = key.match(/^\/[a-z-]+\/bai\/(rss-[a-zA-Z0-9_-]+)$/)
    return match ? match[1] : null
}

export function matchesArticleIdentity(
    storedKey: string,
    targetKey: string | null,
    aliasKeys: readonly string[] = [],
): boolean {
    if (!targetKey) return false
    if (storedKey === targetKey) return true
    for (const alias of aliasKeys) {
        const normalizedAlias = normalizeArticleKey(alias)
        if (normalizedAlias && storedKey === normalizedAlias) return true
    }
    const targetRssId = extractRssIdFromKey(targetKey)
    if (targetRssId) {
        const storedRssId = extractRssIdFromKey(storedKey)
        if (storedRssId && storedRssId === targetRssId) return true
    }
    return false
}

export function createLocalId(prefix: string): string {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
        return `${prefix}-${globalThis.crypto.randomUUID()}`
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

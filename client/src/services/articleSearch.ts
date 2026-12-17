import { sectionLinks } from '../data/menu.ts'
import { categoryArticlePath, newsArticlePath } from '../routing/routes.ts'
import type { Article } from '../types/Article.ts'
import { API_CATEGORY_SLUGS, normalizeCategoryArticles } from './categoryDataService.ts'

export function fold(value: string) {
    return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim().replace(/\s+/g, ' ')
}

function entry(
    source: string,
    id: string | number,
    path: string,
    title: string,
    zone: string,
    summary: string,
    metadata: string,
    identityKey: string,
    sourceUrl?: string,
) {
    return {
        source,
        id,
        path,
        title,
        zone,
        summary,
        identityKey,
        sourceUrl,
        headline: fold(title),
        keywords: fold([zone, summary, metadata].join(' ')),
    }
}

export type SearchEntry = ReturnType<typeof entry>

export async function fetchCategoryIndex(signal: AbortSignal) {
    const response = await fetch('/api/search/categories', { signal })
    if (!response.ok) throw new Error('Không tải được danh mục tin.')
    const data = await response.json()
    const entries: SearchEntry[] = []
    const missing: string[] = []
    for (const slug of API_CATEGORY_SLUGS) {
        const path = '/' + slug
        const zone = sectionLinks.find(link => link.href === path)?.title ?? slug
        try {
            for (const item of normalizeCategoryArticles(data[slug])) {
                const canonical = item.canonicalPath || categoryArticlePath(path, item.id)
                const identityKey = item.id.startsWith('rss-') ? `rss:${item.id}` : `path:${canonical}`
                entries.push(entry(slug, item.id, canonical, item.title, zone, item.summary, item.section, identityKey, item.sourceUrl))
            }
        } catch {
            missing.push(zone)
        }
    }
    return { entries, missing }
}

export function indexArticles(categories: SearchEntry[], news: Article[]) {
    const byIdentity = new Map<string, SearchEntry>()
    const seenPaths = new Set<string>()
    const seenSourceUrls = new Set<string>()

    function add(item: SearchEntry) {
        if (byIdentity.has(item.identityKey) || seenPaths.has(item.path)) return
        if (item.sourceUrl && seenSourceUrls.has(item.sourceUrl)) return
        byIdentity.set(item.identityKey, item)
        seenPaths.add(item.path)
        if (item.sourceUrl) seenSourceUrls.add(item.sourceUrl)
    }

    for (const item of categories) {
        add(item)
    }
    for (const item of news) {
        const path = item.canonicalPath ?? newsArticlePath(item.id)
        const identityKey = item.rssId ? `rss:${item.rssId}` : `path:${path}`
        add(entry(
            'news',
            item.id,
            path,
            item.title,
            item.zone,
            item.sapo,
            [...item.topics ?? [], ...item.content ?? []].join(' '),
            identityKey,
            item.sourceUrl,
        ))
    }
    return [...byIdentity.values()]
}

export function searchArticles(index: SearchEntry[], query: string) {
    const key = fold(query)
    if (!key) return []
    const rank = (item: SearchEntry) => item.headline === key ? 0 : item.headline.includes(key) ? 1 : 2
    return index.filter(item => item.headline.includes(key) || item.keywords.includes(key))
        .sort((a, b) => rank(a) - rank(b)).slice(0, 6)
}

import type { FreshnessMeta } from '../types/Article.ts';
import { parseResponseFreshness } from './newsDataService.ts';

export interface VideoItem {
    title: string;
    image: string;
    href: string;
    publishedAt?: string;
    dataSource?: 'rss' | 'rss-cache' | 'curated-snapshot';
}

const NON_IMAGE_MEDIA_RE = /\.(?:mp4|m3u8|webm|mov|mkv|avi|flv|wmv|mp3|wav|ogg|m4a|aac|pdf|zip)(?:$|[?#])/i;

function safeVideoImage(value: unknown): string {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed || NON_IMAGE_MEDIA_RE.test(trimmed)) return '';
    if (trimmed.startsWith('/images/')) return trimmed;
    try {
        const url = new URL(trimmed);
        if (NON_IMAGE_MEDIA_RE.test(url.pathname)) return '';
        return url.protocol === 'https:' && (url.hostname === 'tuoitre.vn' || url.hostname.endsWith('.tuoitre.vn'))
            ? url.href : '';
    } catch {
        return '';
    }
}

export function normalizeVideos(value: unknown): VideoItem[] {
    if (!Array.isArray(value)) throw new Error('Dữ liệu video không hợp lệ.');
    const items: VideoItem[] = [];
    const seen = new Set<string>();
    for (const video of value) {
        if (!video || typeof video !== 'object') continue;
        const row = video as Record<string, unknown>;
        const title = typeof row.title === 'string' ? row.title.trim() : '';
        const href = typeof row.href === 'string' ? row.href.trim() : '';
        if (!title || !href || seen.has(href)) continue;
        try {
            const parsed = new URL(href);
            if (parsed.protocol !== 'https:' || (parsed.hostname !== 'tuoitre.vn' && !parsed.hostname.endsWith('.tuoitre.vn'))) {
                continue;
            }
        } catch {
            continue;
        }
        seen.add(href);
        const dataSource = row.dataSource === 'rss' || row.dataSource === 'rss-cache' || row.dataSource === 'curated-snapshot'
            ? row.dataSource : undefined;
        items.push({
            title,
            image: safeVideoImage(row.image),
            href,
            publishedAt: typeof row.publishedAt === 'string' ? row.publishedAt : '',
            dataSource,
        });
    }
    return items;
}

export async function fetchVideosWithMeta(signal?: AbortSignal): Promise<{ videos: VideoItem[]; freshness: FreshnessMeta }> {
    const response = await fetch('/api/videos', { signal });
    if (!response.ok) throw new Error(`API video trả về lỗi ${response.status}.`);
    const freshness = parseResponseFreshness(response.headers);
    const videos = normalizeVideos(await response.json());
    return { videos, freshness };
}

export async function fetchVideos(signal?: AbortSignal): Promise<VideoItem[]> {
    const { videos } = await fetchVideosWithMeta(signal);
    return videos;
}

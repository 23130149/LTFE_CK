import { useEffect, useState } from 'react';

type ContentResult = { content: string[] };
type ContentState =
    | { key: string; status: 'ready'; data: ContentResult; error: '' }
    | { key: string; status: 'error'; data: null; error: string };

export function useArticleContent(articleId?: string, sourceUrl?: string, feedSlug?: string) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<ContentState>();
    const key = articleId && sourceUrl && feedSlug
        ? `${articleId}|${sourceUrl}|${feedSlug}|${attempt}` : '';

    useEffect(() => {
        if (!key || !articleId || !sourceUrl || !feedSlug) return;
        const requestId = articleId;
        const requestUrl = sourceUrl;
        const requestFeed = feedSlug;
        const controller = new AbortController();
        const query = new URLSearchParams({ feed: requestFeed, url: requestUrl });

        async function load() {
            try {
                const response = await fetch(`/api/articles/${encodeURIComponent(requestId)}/content?${query}`, {
                    signal: controller.signal,
                });
                const payload: unknown = await response.json();
                if (!response.ok) {
                    const message = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
                        ? payload.error : `Máy chủ trả về lỗi HTTP ${response.status}.`;
                    throw new Error(message);
                }
                if (!payload || typeof payload !== 'object' || !('content' in payload)
                    || !Array.isArray(payload.content) || !payload.content.every((part) => typeof part === 'string')) {
                    throw new Error('Nội dung bài viết không đúng định dạng.');
                }
                if (!controller.signal.aborted) {
                    setResult({ key, status: 'ready', data: { content: payload.content }, error: '' });
                }
            } catch (cause) {
                if (controller.signal.aborted) return;
                setResult({ key, status: 'error', data: null,
                    error: cause instanceof Error ? cause.message : 'Không tải được nội dung bài viết.' });
            }
        }

        void load();
        return () => controller.abort();
    }, [articleId, feedSlug, key, sourceUrl]);

    const current = key && result?.key === key ? result : undefined;
    return {
        status: !key ? 'idle' as const : current?.status ?? 'loading' as const,
        content: current?.status === 'ready' ? current.data.content : [],
        error: current?.status === 'error' ? current.error : '',
        retry: () => setAttempt((value) => value + 1),
    };
}

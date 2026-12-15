import { useEffect, useState } from 'react';

type APIResult<T> =
    | { status: 'loading'; data: null; error: '' }
    | { status: 'ready'; data: T; error: '' }
    | { status: 'error'; data: null; error: string };

type CompletedRequest<T> = {
    path: string;
    attempt: number;
    result: Exclude<APIResult<T>, { status: 'loading' }>;
};

export function useAPI<T>(path: string, normalize: (value: unknown) => T) {
    const [attempt, setAttempt] = useState(0);
    const [completed, setCompleted] = useState<CompletedRequest<T>>();

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                const response = await fetch(path, { signal: controller.signal });
                if (!response.ok) throw new Error(`Máy chủ trả về lỗi HTTP ${response.status}.`);
                const data = normalize(await response.json());
                if (!controller.signal.aborted) {
                    setCompleted({ path, attempt, result: { status: 'ready', data, error: '' } });
                }
            } catch (cause) {
                if (controller.signal.aborted) return;
                const error = cause instanceof TypeError
                    ? 'Không kết nối được máy chủ dữ liệu.'
                    : cause instanceof Error ? cause.message : 'Không tải được dữ liệu.';
                setCompleted({ path, attempt, result: { status: 'error', data: null, error } });
            }
        }

        void load();
        return () => controller.abort();
    }, [path, normalize, attempt]);

    const current: APIResult<T> = completed?.path === path && completed.attempt === attempt
        ? completed.result : { status: 'loading', data: null, error: '' };
    return { ...current, retry: () => setAttempt(value => value + 1) };
}

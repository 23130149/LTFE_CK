export interface VideoItem {
    title: string;
    image: string;
    href: string;
}

export function normalizeVideos(value: unknown): VideoItem[] {
    if (!Array.isArray(value)) throw new Error('Dữ liệu video không hợp lệ.');
    return value.map((video: unknown) => {
        if (!video || typeof video !== 'object'
            || !('title' in video) || typeof video.title !== 'string'
            || !('image' in video) || typeof video.image !== 'string'
            || !('href' in video) || typeof video.href !== 'string' || !video.href.startsWith('https://')) {
            throw new Error('Dữ liệu video không hợp lệ.');
        }
        return { title: video.title, image: video.image, href: video.href };
    });
}

import { useEffect, useState } from 'react'
import { usePageTitle } from '../hooks/usePageTitle.ts'
import CategoryStates from '../components/category/CategoryStates.tsx'
import FreshnessBanner from '../components/FreshnessBanner.tsx'
import { fetchVideosWithMeta } from '../services/videoDataService.ts'
import type { VideoItem } from '../services/videoDataService.ts'
import type { FreshnessMeta } from '../types/Article.ts'

function VideoThumbnail({ src, title, priority }: { src: string; title: string; priority: boolean }) {
    const [failedSrc, setFailedSrc] = useState('')
    const showImage = Boolean(src && failedSrc !== src)

    return (
        <div className="video-card__thumb">
            {showImage ? (
                <img
                    src={src}
                    alt=""
                    width={800}
                    height={450}
                    loading={priority ? 'eager' : 'lazy'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedSrc(src)}
                />
            ) : (
                <div className="video-card__fallback" role="img" aria-label={`Ảnh đại diện video chưa khả dụng: ${title}`}>
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                        <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
                        <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
                    </svg>
                    <span>Xem video trên Tuổi Trẻ</span>
                </div>
            )}
            <span className="video-card__duration" aria-hidden="true">▶ Video</span>
        </div>
    )
}

export default function VideoPage() {
    usePageTitle('Video')
    const [attempt, setAttempt] = useState(0)
    const [state, setState] = useState<{
        attempt: number
        status: 'ready' | 'error'
        videos: VideoItem[]
        freshness: FreshnessMeta | null
        error: string
    } | null>(null)

    useEffect(() => {
        const controller = new AbortController()
        fetchVideosWithMeta(controller.signal)
            .then(({ videos, freshness }) => {
                if (!controller.signal.aborted) {
                    setState({ attempt, status: 'ready', videos, freshness, error: '' })
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setState({
                        attempt,
                        status: 'error',
                        videos: [],
                        freshness: null,
                        error: err instanceof Error ? err.message : 'Không tải được danh sách video.',
                    })
                }
            })
        return () => controller.abort()
    }, [attempt])

    const current = state?.attempt === attempt
        ? state
        : { status: 'loading' as const, videos: [] as VideoItem[], freshness: null as FreshnessMeta | null, error: '' }

    return (
        <section className="container news-collection">
            <h1>Video</h1>
            <p className="news-collection__note">
                Chọn một video để xem trực tiếp trên Tuổi Trẻ Online.
            </p>
            {current.status === 'ready' && (
                <FreshnessBanner freshness={current.freshness} onRetry={() => setAttempt((v) => v + 1)} compact />
            )}
            {current.status !== 'ready' ? (
                <CategoryStates status={current.status} error={current.error} onRetry={() => setAttempt((v) => v + 1)} />
            ) : current.videos.length === 0 ? (
                <p>Chưa có video nào khả dụng.</p>
            ) : (
                <ul className="video-grid">
                    {current.videos.slice(0, 12).map((video, index) => (
                        <li key={video.href}>
                            <a href={video.href} target="_blank" rel="noopener noreferrer" className="video-card">
                                <VideoThumbnail src={video.image} title={video.title} priority={index < 3} />
                                <span className="video-card__title">{video.title}</span>
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

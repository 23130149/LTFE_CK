import CategoryStates from '../components/category/CategoryStates.tsx'
import { useAPI } from '../hooks/useAPI.ts'
import { normalizeVideos } from '../services/videoDataService.ts'

export default function VideoPage() {
    const { status, data: videos, error, retry } = useAPI('/api/videos', normalizeVideos)

    return <section className="container news-collection">
        <h1>Video</h1>
        {status !== 'ready' ? <CategoryStates status={status} error={error} onRetry={retry} />
            : videos.length === 0 ? <p>Chưa có video.</p> : <>
                <p className="news-collection__note">Chọn một video để xem trên Tuổi Trẻ Online.</p>
                <ul className="video-grid">
                    {videos.map(video => <li key={video.href}>
                        <a href={video.href} className="video-card">
                            <img src={video.image} alt="" loading="lazy" />
                            <span>{video.title}</span>
                        </a>
                    </li>)}
                </ul>
            </>}
    </section>
}

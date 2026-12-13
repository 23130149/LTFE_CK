import { Link } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks.ts';
import { selectCommunityHotPosts, selectCommunityTopics } from '../../store/communitySelectors.ts';
import { communityArticlePath } from '../../routing/routes.ts';
import CommunityPolls from './CommunityPolls.tsx';
import { useCommunityPostNavigation } from './useCommunityPostNavigation.ts';

export default function CommunitySidebar({ topicId, onTopic, visibleCount }: { topicId: string; onTopic: (id: string) => void; visibleCount: number }) {
    const communityTopics = useAppSelector(selectCommunityTopics);
    const hot = useAppSelector(selectCommunityHotPosts);
    const openPost = useCommunityPostNavigation(visibleCount);
    return <aside className="community-sidebar" aria-label="Khám phá và bình chọn">
        <section className="community-panel community-trends"><h2>XU HƯỚNG THẢO LUẬN</h2><p className="community-muted">Khám phá chủ đề trong dữ liệu demo.</p><div className="community-tags"><button type="button" aria-pressed={!topicId} onClick={() => onTopic('')}>Tất cả</button>{communityTopics.map(topic => <button type="button" key={topic.id} aria-pressed={topicId === topic.id} onClick={() => onTopic(topic.id)}># {topic.name}</button>)}</div></section>
        <CommunityPolls />
        <section className="community-panel community-hot"><h2>ĐIỂM NÓNG CỘNG ĐỒNG</h2><p className="community-muted">Nổi bật trong dữ liệu demo. Điểm = đồng cảm minh họa + 2 × bình luận demo.</p><ol>{hot.map(post => {
            const path = communityArticlePath(post.id);
            return <li key={post.id}><span>{communityTopics.find(topic => topic.id === post.topicId)?.name}</span><h3><Link to={path} onClick={event => openPost(event, path)}>{post.title}</Link></h3></li>;
        })}</ol></section>
    </aside>;
}

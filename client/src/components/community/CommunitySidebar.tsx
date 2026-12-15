import { Link } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks.ts';
import { selectCommunityHotPosts, selectCommunityTopics } from '../../store/communitySelectors.ts';
import { communityArticlePath } from '../../routing/routes.ts';
import CommunityGroups from './CommunityGroups.tsx';
import CommunityPolls from './CommunityPolls.tsx';
import { useCommunityPostNavigation } from './useCommunityPostNavigation.ts';

export function CommunityTopics({ topicId, onTopic }: { topicId: string; onTopic: (id: string) => void }) {
    const topics = useAppSelector(selectCommunityTopics);
    return <nav aria-label="Lọc thảo luận theo chủ đề" className="community-tags">
        <button type="button" aria-pressed={!topicId} onClick={() => onTopic('')}>Tất cả</button>
        {topics.map(topic => <button type="button" key={topic.id} aria-pressed={topicId === topic.id} onClick={() => onTopic(topic.id)}>{topic.name}</button>)}
    </nav>;
}

export default function CommunitySidebar({ visibleCount }: { visibleCount: number }) {
    const communityTopics = useAppSelector(selectCommunityTopics);
    const hot = useAppSelector(selectCommunityHotPosts);
    const openPost = useCommunityPostNavigation(visibleCount);
    return <aside className="community-sidebar" aria-label="Khám phá và bình chọn">
        <CommunityGroups />
        <CommunityPolls />
        <section className="community-panel community-hot"><h2>ĐIỂM NÓNG CỘNG ĐỒNG</h2><p className="community-muted">Xếp theo điểm tương tác, có thể gồm số liệu giả định.</p><ol>{hot.map(post => {
            const path = communityArticlePath(post.id);
            return <li key={post.id}><span>{communityTopics.find(topic => topic.id === post.topicId)?.name}</span><h3><Link to={path} onClick={event => openPost(event, path)}>{post.title}</Link></h3></li>;
        })}</ol></section>
    </aside>;
}

import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityJoinedTopics, selectCommunityPosts, selectCommunitySuggestedTopics } from '../../store/communitySelectors.ts';
import { setCommunityMembership } from '../../store/communityActions.ts';
import { routes } from '../../routing/routes.ts';
import type { CommunityTopic } from '../../types/community.ts';

export default function CommunityGroups() {
    const joined = useAppSelector(selectCommunityJoinedTopics);
    const suggested = useAppSelector(selectCommunitySuggestedTopics);
    return <div className="community-groups">
        <GroupList key="yours" title="CỘNG ĐỒNG CỦA BẠN" topics={joined} own />
        <GroupList key="suggested" title="GỢI Ý CỘNG ĐỒNG" topics={suggested} />
    </div>;
}

function GroupList({ title, topics, own = false }: { title: string; topics: readonly CommunityTopic[]; own?: boolean }) {
    const [expanded, setExpanded] = useState(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const dispatch = useAppDispatch();
    const posts = useAppSelector(selectCommunityPosts);
    return <section className="community-group-section" aria-label={title}>
        <h2 ref={heading} tabIndex={-1}>{title}</h2><p className="community-muted">{own ? 'Lựa chọn nhóm trên trình duyệt này. Hai nhóm được chọn sẵn là Sinh viên và Công nghệ.' : 'Khám phá các nhóm theo chủ đề.'}</p>
        {topics.length ? <ul>{topics.slice(0, expanded ? topics.length : 2).map(topic => <li key={topic.id} className="community-group"><span className={`community-group__symbol community-group__symbol--${topic.id}`} aria-hidden="true">{topic.symbol}</span><div><h3><Link to={`${routes.community}?muc=${topic.id}`}>{topic.name}</Link></h3><p>{topic.description}</p><span className="community-muted">{posts.filter(post => post.topicId === topic.id).length} bài viết</span></div><button type="button" aria-label={`${own ? 'Rời' : 'Tham gia'} cộng đồng ${topic.name}`} aria-pressed={own} onClick={event => {
            if (document.activeElement === event.currentTarget) heading.current?.focus();
            void dispatch(setCommunityMembership(topic.id, !own));
        }}>{own ? 'Rời' : 'Tham gia'}</button></li>)}</ul> : <p className="community-empty">{own ? 'Bạn chưa chọn cộng đồng nào. Hãy tham gia một nhóm gợi ý.' : 'Bạn đã chọn tất cả nhóm.'}</p>}
        {topics.length > 2 && <button type="button" className="community-text-button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Thu gọn' : `Xem thêm cộng đồng (${topics.length - 2})`} →</button>}
    </section>;
}

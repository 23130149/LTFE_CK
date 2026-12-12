import type { MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CategoryImage from '../category/CategoryImage.tsx';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityCommentsByPost, selectCommunityLikes, selectCommunityTopicById } from '../../store/communitySelectors.ts';
import { likeToggled } from '../../store/slice/CommunitySlice.ts';
import { communityArticlePath, routes } from '../../routing/routes.ts';
import type { CommunityDetailState, CommunityPost } from '../../types/community.ts';
import { communityDate } from '../../services/communityFormat.ts';

export default function CommunityPostCard({ post, visibleCount }: { post: CommunityPost; visibleCount: number }) {
    const dispatch = useAppDispatch();
    const { search, hash } = useLocation();
    const navigate = useNavigate();
    const postPath = communityArticlePath(post.id);
    const liked = useAppSelector(selectCommunityLikes).includes(post.id);
    const topic = useAppSelector(state => selectCommunityTopicById(state, post.topicId));
    const commentCount = useAppSelector(state => selectCommunityCommentsByPost(state, post.id)).length;
    function openPost(event: MouseEvent<HTMLAnchorElement>, path: string) {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        void navigate(path, {
            state: { communityFeed: { search, hash, state: { visibleCount, scrollY: window.scrollY } } } satisfies CommunityDetailState,
        });
    }
    return <article className="community-post" data-post-id={post.id}>
        <div className="community-post__byline"><span className="community-avatar" aria-hidden="true">{post.author.slice(0, 1)}</span><div><strong>{post.author}</strong><time dateTime={post.publishedAt}>{communityDate(post.publishedAt)} · Thời gian demo</time></div></div>
        <Link className="community-topic-label" to={`${routes.community}?muc=${post.topicId}`}>{topic?.name}</Link>
        <h3><Link to={postPath} onClick={event => openPost(event, postPath)}>{post.title}</Link></h3>
        <p className="community-post__summary">{post.content.split('\n\n')[0]}</p>
        {post.image && <Link to={postPath} onClick={event => openPost(event, postPath)} aria-label={`Đọc: ${post.title}`}><CategoryImage image={post.image} /></Link>}
        <div className="community-post__actions"><button type="button" aria-label="Đồng cảm" aria-pressed={liked} aria-description={`${post.demoLikes + Number(liked)} lượt đồng cảm demo`} onClick={() => dispatch(likeToggled(post.id))}>♡ {liked ? 'Đã đồng cảm' : 'Đồng cảm'} · {post.demoLikes + Number(liked)}</button><Link to={`${postPath}#binh-luan`} onClick={event => openPost(event, `${postPath}#binh-luan`)}>{commentCount} bình luận demo →</Link></div>
    </article>;
}

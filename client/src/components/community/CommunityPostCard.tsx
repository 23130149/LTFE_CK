import { Link } from 'react-router-dom';
import CategoryImage from '../category/CategoryImage.tsx';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityCommentsByPost, selectCommunityLikes, selectCommunityTopicById } from '../../store/communitySelectors.ts';
import { setCommunityLike } from '../../store/communityActions.ts';
import { communityArticlePath, routes } from '../../routing/routes.ts';
import type { CommunityPost } from '../../types/community.ts';
import { communityAuthor, communityDate, communityPostContent, communityPostImage } from '../../services/communityFormat.ts';
import { useCommunityPostNavigation } from './useCommunityPostNavigation.ts';

export default function CommunityPostCard({ post, visibleCount }: { post: CommunityPost; visibleCount: number }) {
    const dispatch = useAppDispatch();
    const openPost = useCommunityPostNavigation(visibleCount);
    const postPath = communityArticlePath(post.id);
    const liked = useAppSelector(selectCommunityLikes).includes(post.id);
    const topic = useAppSelector(state => selectCommunityTopicById(state, post.topicId));
    const commentCount = useAppSelector(state => selectCommunityCommentsByPost(state, post.id)).length;
    const fictional = !post.id.startsWith('local-post-');
    const image = communityPostImage(post);
    return <article className="community-post" data-post-id={post.id}>
        <div className="community-post__byline"><span className="community-avatar" aria-hidden="true">{post.author.slice(0, 1)}</span><div><strong>{communityAuthor(post.id, post.author)}</strong><time dateTime={post.publishedAt}>{communityDate(post.publishedAt)}{fictional && ' · Mốc thời gian giả định'}</time></div></div>
        <Link className="community-topic-label" to={`${routes.community}?muc=${post.topicId}`}>{topic?.name}</Link>
        <h3><Link to={postPath} onClick={event => openPost(event, postPath)}>{post.title}</Link></h3>
        <p className="community-post__summary">{communityPostContent(post).split('\n\n')[0]}</p>
        {image && <Link to={postPath} onClick={event => openPost(event, postPath)} aria-label={`Đọc: ${post.title}`}><CategoryImage image={image} /></Link>}
        <div className="community-post__actions"><button type="button" aria-label="Đồng cảm" aria-pressed={liked} aria-description={`${post.demoLikes + Number(liked)} lượt đồng cảm${fictional ? ' trong tình huống giả định' : ''}`} onClick={() => { void dispatch(setCommunityLike(post.id, !liked)); }}>♡ {liked ? 'Đã đồng cảm' : 'Đồng cảm'} · {post.demoLikes + Number(liked)}{fictional && ' (giả định)'}</button><Link to={`${postPath}#binh-luan`} onClick={event => openPost(event, `${postPath}#binh-luan`)}>{commentCount} bình luận →</Link></div>
    </article>;
}

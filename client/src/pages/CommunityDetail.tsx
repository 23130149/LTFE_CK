import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import CategoryImage from '../components/category/CategoryImage.tsx';
import CommunityComments from '../components/community/CommunityComments.tsx';
import { communityAuthor, communityDate, communityPostContent, communityPostImage } from '../services/communityFormat.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCommunityLikes, selectCommunityPostById, selectCommunityTopicById, selectCommunityWarning, selectRelatedCommunityPosts } from '../store/communitySelectors.ts';
import { setCommunityLike } from '../store/communityActions.ts';
import { communityArticlePath, routes } from '../routing/routes.ts';
import type { CommunityDetailState } from '../types/community.ts';

export default function CommunityDetail() {
    const { id } = useParams();
    const { state } = useLocation();
    const feed = (state as CommunityDetailState | null)?.communityFeed;
    const feedPath = { pathname: routes.community, search: feed?.search, hash: feed?.hash };
    const dispatch = useAppDispatch();
    const warning = useAppSelector(selectCommunityWarning);
    const likes = useAppSelector(selectCommunityLikes);
    const post = useAppSelector(state => selectCommunityPostById(state, id ?? ''));
    const topic = useAppSelector(state => selectCommunityTopicById(state, post?.topicId ?? ''));
    const related = useAppSelector(state => selectRelatedCommunityPosts(state, id ?? ''));
    const title = post ? `${post.title} | Cộng đồng` : 'Không tìm thấy thảo luận | Cộng đồng';
    useEffect(() => {
        const previous = document.title;
        document.title = title;
        return () => { document.title = previous; };
    }, [title]);
    const liked = post ? likes.includes(post.id) : false;
    const fictional = post && !post.id.startsWith('local-post-');
    const image = post && communityPostImage(post);
    return <main className="community-page community-detail" id="main-content" tabIndex={-1}>
        <nav className="category-breadcrumb" aria-label="Đường dẫn trang"><Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span><Link to={feedPath} state={feed?.state}>Cộng đồng</Link><span aria-hidden="true">/</span><span aria-current="page">Thảo luận</span></nav>
        {warning && <p className="community-error" role="status">{warning}</p>}
        {!post ? <section className="community-empty"><h1>Thảo luận không tồn tại</h1><p>Bài viết có thể chưa được lưu trên trình duyệt này. Hãy chọn bài trong danh sách hiện tại.</p><Link to={feedPath} state={feed?.state}>← Về Cộng đồng</Link></section> : <>
            <article><Link className="community-topic-label" to={`${routes.community}?muc=${post.topicId}`}>{topic?.name}</Link><h1>{post.title}</h1><div className="community-detail__byline"><strong>{communityAuthor(post.id, post.author)}</strong><time dateTime={post.publishedAt}>{communityDate(post.publishedAt)}{fictional && ' · Mốc thời gian giả định'}</time></div>
                <div className="community-disclosure"><strong>{fictional ? 'Tình huống giả định' : 'Bài viết trên trình duyệt này'}</strong><p>{fictional ? 'Nhân vật, bài viết và số lượt tương tác ban đầu là hư cấu.' : 'Bài viết này chỉ hiển thị trên trình duyệt đã tạo bài và không được đăng công khai.'}</p></div>
                {image && <figure><CategoryImage image={image} priority /><figcaption>Ảnh minh họa, không mô tả nhân vật hoặc sự kiện trong bài.</figcaption></figure>}
                <div className="community-detail__body">{communityPostContent(post).split(/\n\s*\n/).map((paragraph, index) => <p key={`${post.id}-${index}`}>{paragraph}</p>)}</div>
                <div className="community-post__actions"><button type="button" aria-label="Đồng cảm" aria-pressed={liked} aria-description={`${post.demoLikes + Number(liked)} lượt đồng cảm${fictional ? ' trong tình huống giả định' : ''}`} onClick={() => { void dispatch(setCommunityLike(post.id, !liked)); }}>♡ {liked ? 'Đã đồng cảm' : 'Đồng cảm'} · {post.demoLikes + Number(liked)}{fictional && ' (giả định)'}</button><Link to={feedPath} state={feed?.state}>← Về Cộng đồng</Link></div>
            </article>
            <CommunityComments key={post.id} postId={post.id} />
            {related.length > 0 && <section className="community-related"><h2>Cùng chủ đề {topic?.name}</h2><ul>{related.map(item => <li key={item.id}><Link to={communityArticlePath(item.id)} state={feed ? { communityFeed: feed } satisfies CommunityDetailState : undefined}>{item.title} →</Link></li>)}</ul></section>}
        </>}
    </main>;
}

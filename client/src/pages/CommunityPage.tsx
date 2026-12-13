import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import CommunityComposer from '../components/community/CommunityComposer.tsx';
import CommunityGroups from '../components/community/CommunityGroups.tsx';
import CommunityPostCard from '../components/community/CommunityPostCard.tsx';
import CommunitySidebar from '../components/community/CommunitySidebar.tsx';
import { useAppSelector } from '../store/hooks.ts';
import { selectCommunityFeed, selectCommunityTopicById, selectCommunityWarning } from '../store/communitySelectors.ts';
import { routes } from '../routing/routes.ts';
import type { CommunityFeedState, CommunityPost } from '../types/community.ts';

const tabs = [{ id: 'moi-nhat', label: 'Mới nhất' }, { id: 'thinh-hanh', label: 'Thịnh hành' }, { id: 'da-tham-gia', label: 'Đã tham gia' }] as const;

export default function CommunityPage() {
    const warning = useAppSelector(selectCommunityWarning);
    const [params, setParams] = useSearchParams();
    const feedState = useLocation().state as CommunityFeedState | null;
    const visibleCount = feedState?.visibleCount ?? 5;
    const topicId = params.get('muc') || '';
    const tab = tabs.find(item => item.id === params.get('tab'))?.id || 'moi-nhat';
    const topic = useAppSelector(state => selectCommunityTopicById(state, topicId));
    const sorted = useAppSelector(state => selectCommunityFeed(state, topicId, tab));
    useEffect(() => {
        const previous = document.title;
        document.title = 'Cộng đồng | Tuổi Trẻ';
        return () => { document.title = previous; };
    }, []);
    function change(key: string, value: string) {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value); else next.delete(key);
        setParams(next, { preventScrollReset: true });
    }
    function resetAfterPublish() {
        const next = new URLSearchParams(params);
        next.delete('muc'); next.delete('tab');
        setParams(next, { preventScrollReset: true });
    }
    return <main className="community-page" id="main-content" tabIndex={-1}>
        <nav className="category-breadcrumb" aria-label="Đường dẫn trang"><Link to={routes.home}>Trang chủ</Link><span aria-hidden="true">/</span><span aria-current="page">Cộng đồng</span></nav>
        <div className="community-heading"><div><span className="community-eyebrow">KẾT NỐI · LẮNG NGHE · CHIA SẺ</span><h1>CỘNG ĐỒNG</h1></div><p>Câu chuyện của bạn,<br />góc nhìn của chúng ta.</p></div>
        <div className="community-disclosure"><strong>Nội dung và quyền riêng tư</strong><p>Các thảo luận có sẵn là tình huống giả định. Hoạt động của bạn được giữ trên trình duyệt này và không được đăng công khai hoặc liên kết với tài khoản.</p></div>
        {warning && <p className="community-error" role="status">{warning}</p>}
        <CommunityGroups />
        <div className="community-layout"><div className="community-feed">
            <CommunityComposer onPublished={resetAfterPublish} />
            <section aria-labelledby="community-feed-title" className="community-discussions"><h2 id="community-feed-title">Cùng nhau trò chuyện</h2>
                <nav className="community-tabs" aria-label="Sắp xếp thảo luận">{tabs.map(item => <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => change('tab', item.id === 'moi-nhat' ? '' : item.id)}>{item.label}</button>)}</nav>
                <p className="community-muted community-sort-note">{tab === 'thinh-hanh' ? 'Xếp theo đồng cảm và bình luận, ưu tiên bài mới khi cùng điểm. Điểm có thể gồm số liệu giả định.' : tab === 'da-tham-gia' ? 'Các bài bạn đã đồng cảm, bình luận hoặc tạo trên trình duyệt này.' : 'Bài có thời gian gần nhất được hiển thị trước.'}</p>
                <div className="community-filter-summary"><p role="status">{sorted.length} thảo luận{topicId ? ` · ${topic?.name || 'Chủ đề không tồn tại'}` : ' · Tất cả chủ đề'}</p>{topicId && <button type="button" onClick={() => change('muc', '')}>Bỏ lọc chủ đề</button>}</div>
                <DiscussionList posts={sorted} feedState={feedState} visible={visibleCount} onReset={() => { const next = new URLSearchParams(params); next.delete('muc'); next.delete('tab'); setParams(next); }} />
            </section>
        </div><CommunitySidebar topicId={topicId} onTopic={id => change('muc', id)} visibleCount={visibleCount} /></div>
    </main>;
}

function DiscussionList({ posts, feedState, visible, onReset }: { posts: readonly CommunityPost[]; feedState: CommunityFeedState | null; visible: number; onReset: () => void }) {
    const location = useLocation();
    const navigate = useNavigate();
    const navigationType = useNavigationType();
    const items = useRef<HTMLDivElement>(null);
    const focusIndex = useRef<number | null>(null);
    useLayoutEffect(() => {
        const y = feedState?.scrollY;
        // The shared router restores POP entries using their own scroll positions.
        if (navigationType !== 'PUSH' || y === undefined) return;
        const frame = requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
        return () => cancelAnimationFrame(frame);
    }, [feedState, navigationType]);
    useEffect(() => {
        if (focusIndex.current === null) return;
        const link = items.current?.children.item(focusIndex.current)?.querySelector<HTMLAnchorElement>('h3 a');
        focusIndex.current = null;
        link?.focus();
    }, [visible]);

    if (!posts.length) return <div className="community-empty"><h3>Chưa có thảo luận phù hợp</h3><p>Chọn chủ đề khác hoặc tham gia một cuộc thảo luận.</p><button type="button" onClick={onReset}>Xem tất cả thảo luận</button></div>;
    return <><div ref={items} className="community-post-list">{posts.slice(0, visible).map(post => <CommunityPostCard key={post.id} post={post} visibleCount={visible} />)}</div><div className="community-more"><p className="community-muted" role="status">Đang hiển thị {Math.min(visible, posts.length)}/{posts.length} thảo luận</p>{visible < posts.length ? <button type="button" onClick={event => {
        if (event.detail === 0) focusIndex.current = visible;
        const { pathname, search, hash } = location;
        void navigate({ pathname, search, hash }, {
            replace: true, preventScrollReset: true,
            state: { visibleCount: Math.min(visible + 5, posts.length) } satisfies CommunityFeedState,
        });
    }}>Xem thêm thảo luận ↓</button> : <p>Bạn đã xem hết thảo luận phù hợp.</p>}</div></>;
}

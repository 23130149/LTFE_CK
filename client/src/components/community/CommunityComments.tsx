import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityCommentsByPost, selectCommunityLocalState, selectCommunityPersistence } from '../../store/communitySelectors.ts';
import { commentOnCommunityPost } from '../../store/communityActions.ts';
import { commentRemoved } from '../../store/slice/CommunitySlice.ts';
import { communityDate } from '../../services/communityFormat.ts';
import { communityLimits } from '../../services/communityStorage.ts';

type CommentField = 'author' | 'content';

export default function CommunityComments({ postId }: { postId: string }) {
    const dispatch = useAppDispatch();
    const state = useAppSelector(selectCommunityLocalState);
    const items = useAppSelector(state => selectCommunityCommentsByPost(state, postId));
    const persistence = useAppSelector(selectCommunityPersistence);
    const [error, setError] = useState<{ message: string; field?: CommentField } | null>(null);
    const [message, setMessage] = useState('');
    const authorField = useRef<HTMLInputElement>(null);
    const contentField = useRef<HTMLTextAreaElement>(null);
    const submitted = useRef(false);
    useLayoutEffect(() => {
        if (error?.field === 'content') contentField.current?.focus();
        if (error?.field === 'author') authorField.current?.focus();
    }, [error]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitted.current) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const author = String(data.get('author') || '').trim();
        const content = String(data.get('content') || '').trim();
        const result = dispatch(commentOnCommunityPost(postId, author, content));
        if (result) {
            const field = !content || content.length > communityLimits.comment ? 'content'
                : author.length > communityLimits.author ? 'author' : undefined;
            setError({ message: result, field });
            return;
        }
        submitted.current = true;
        form.reset();
        setError(null);
        setMessage('Đã thêm bình luận demo.');
    }
    function fieldProps(field: CommentField) {
        const invalid = error?.field === field;
        return { 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? 'community-comment-error' : undefined };
    }
    const feedback = error && <p className="community-error" id="community-comment-error" role="alert">{error.message}</p>;

    return <section className="community-comments" id="binh-luan" tabIndex={-1} aria-labelledby="community-comments-title">
        <h2 id="community-comments-title">Góc trò chuyện <span>({items.length})</span></h2><p className="community-muted">Bình luận demo, hiển thị trên trình duyệt này. Không nhập thông tin riêng tư.</p>
        <form className="community-form" noValidate onSubmit={submit} onChange={event => {
            submitted.current = false;
            setMessage('');
            if (error?.field && event.target === event.currentTarget.elements.namedItem(error.field)) setError(null);
        }} aria-label="Bình luận demo">
            <label htmlFor="comment-author">Tên hiển thị demo</label><input ref={authorField} id="comment-author" name="author" maxLength={communityLimits.author} placeholder="Bạn đọc · demo" autoComplete="off" {...fieldProps('author')} />
            {error?.field === 'author' && feedback}
            <label htmlFor="comment-content">Bình luận (bắt buộc, tối đa 1.000 ký tự)</label><textarea ref={contentField} id="comment-content" name="content" rows={4} required maxLength={communityLimits.comment} {...fieldProps('content')} />
            {error?.field !== 'author' && feedback}<button type="submit" className="community-primary">Gửi bình luận demo</button>
            {message && <p role="status" className="community-success">{message}{persistence !== 'ready' && ' Thay đổi chưa lưu chỉ được giữ trong phiên này.'}</p>}
        </form>
        {items.length ? <ul className="community-comment-list">{items.map(item => <li key={item.id}><div className="community-comment__meta"><strong>{item.author}</strong><time dateTime={item.createdAt}>{communityDate(item.createdAt)} · demo</time></div><p>{item.content}</p>{state.comments.some(own => own.id === item.id) && <button type="button" className="community-text-button" onClick={event => {
            if (document.activeElement === event.currentTarget) contentField.current?.focus();
            dispatch(commentRemoved(item.id));
            setMessage('Đã xóa bình luận bạn tạo trong demo.');
        }}>Xóa bình luận của bạn</button>}</li>)}</ul> : <p className="community-empty">Chưa có bình luận demo. Hãy mở đầu bằng một chia sẻ tôn trọng.</p>}
    </section>;
}

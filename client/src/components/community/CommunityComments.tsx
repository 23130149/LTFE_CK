import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityCommentsByPost, selectCommunityLocalState, selectCommunityPersistence } from '../../store/communitySelectors.ts';
import { commentOnCommunityPost, removeCommunityComment } from '../../store/communityActions.ts';
import { communityAuthor, communityDate } from '../../services/communityFormat.ts';
import { communityLimits } from '../../services/communityStorage.ts';

type CommentField = 'author' | 'content';

export default function CommunityComments({ postId }: { postId: string }) {
    const dispatch = useAppDispatch();
    const state = useAppSelector(selectCommunityLocalState);
    const items = useAppSelector(state => selectCommunityCommentsByPost(state, postId));
    const persistence = useAppSelector(selectCommunityPersistence);
    const [error, setError] = useState<{ message: string; field?: CommentField } | null>(null);
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const authorField = useRef<HTMLInputElement>(null);
    const contentField = useRef<HTMLTextAreaElement>(null);
    const submitted = useRef(false);
    useLayoutEffect(() => {
        if (error?.field === 'content') contentField.current?.focus();
        if (error?.field === 'author') authorField.current?.focus();
    }, [error]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitted.current) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const author = String(data.get('author') || '').trim();
        const content = String(data.get('content') || '').trim();
        submitted.current = true;
        setSubmitting(true);
        setMessage('');
        const result = await dispatch(commentOnCommunityPost(postId, author, content));
        if (!form.isConnected) return;
        setSubmitting(false);
        if (result) {
            submitted.current = false;
            const field = !content || content.length > communityLimits.comment ? 'content'
                : author.length > communityLimits.author ? 'author' : undefined;
            setError({ message: result, field });
            return;
        }
        form.reset();
        setError(null);
        setMessage('Đã thêm bình luận.');
    }
    function fieldProps(field: CommentField) {
        const invalid = error?.field === field;
        return { 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? 'community-comment-error' : undefined };
    }
    const feedback = error && <p className="community-error" id="community-comment-error" role="alert">{error.message}</p>;

    return <section className="community-comments" id="binh-luan" tabIndex={-1} aria-labelledby="community-comments-title">
        <h2 id="community-comments-title">Góc trò chuyện <span>({items.length})</span></h2><p className="community-muted">Bình luận bạn gửi chỉ hiển thị trên trình duyệt này. Vui lòng không nhập thông tin riêng tư.</p>
        <form className="community-form" noValidate aria-busy={submitting} onSubmit={submit} onChange={event => {
            submitted.current = false;
            setMessage('');
            if (error?.field && event.target === event.currentTarget.elements.namedItem(error.field)) setError(null);
        }} aria-label="Bình luận">
            <label htmlFor="comment-author">Tên hiển thị</label><input ref={authorField} id="comment-author" name="author" maxLength={communityLimits.author} placeholder="Bạn đọc" readOnly={submitting} autoComplete="off" {...fieldProps('author')} />
            {error?.field === 'author' && feedback}
            <label htmlFor="comment-content">Bình luận (bắt buộc, tối đa 1.000 ký tự)</label><textarea ref={contentField} id="comment-content" name="content" rows={4} required maxLength={communityLimits.comment} readOnly={submitting} {...fieldProps('content')} />
            {error?.field !== 'author' && feedback}<button type="submit" className="community-primary" disabled={submitting}>{submitting ? 'Đang lưu…' : 'Gửi bình luận'}</button>
            {message && <p role="status" className="community-success">{message}{persistence !== 'ready' && ' Thay đổi chưa lưu chỉ được giữ trong phiên này.'}</p>}
        </form>
        {items.length ? <ul className="community-comment-list">{items.map(item => <li key={item.id}><div className="community-comment__meta"><strong>{communityAuthor(item.id, item.author)}</strong><time dateTime={item.createdAt}>{communityDate(item.createdAt)}{!item.id.startsWith('local-comment-') && ' · Mốc thời gian giả định'}</time></div><p>{item.content}</p>{state.comments.some(own => own.id === item.id) && <button type="button" className="community-text-button" onClick={async event => {
            if (document.activeElement === event.currentTarget) contentField.current?.focus();
            const result = await dispatch(removeCommunityComment(item.id));
            if (result === 'rejected') {
                setMessage('');
                setError({ message: 'Không thể xóa bình luận. Vui lòng thử lại.' });
                return;
            }
            setError(null);
            setMessage(result === 'removed' ? 'Đã xóa bình luận.' : 'Bình luận này đã được xóa.');
        }}>Xóa bình luận của bạn</button>}</li>)}</ul> : <p className="community-empty">Chưa có bình luận. Hãy chia sẻ ý kiến của bạn.</p>}
    </section>;
}

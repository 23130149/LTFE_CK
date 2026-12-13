import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityTopics } from '../../store/communitySelectors.ts';
import { publishCommunityPost } from '../../store/communityActions.ts';
import { communityLimits, isCommunityTopic } from '../../services/communityStorage.ts';
import { communityArticlePath } from '../../routing/routes.ts';

type PostField = 'title' | 'content' | 'topic' | 'author';

export default function CommunityComposer({ onPublished }: { onPublished: () => void }) {
    const dispatch = useAppDispatch();
    const communityTopics = useAppSelector(selectCommunityTopics);
    const [open, setOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<{ message: string; field?: PostField } | null>(null);
    const [success, setSuccess] = useState<{ id: string; persisted: boolean } | null>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const form = useRef<HTMLFormElement>(null);
    const submitted = useRef(false);
    useLayoutEffect(() => {
        if (!error?.field) return;
        const field = form.current?.elements.namedItem(error.field);
        if (field instanceof HTMLElement) field.focus();
    }, [error]);

    function close() { setOpen(false); setError(null); trigger.current?.focus(); }
    function fieldProps(field: PostField) {
        const invalid = error?.field === field;
        return { 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? 'community-compose-error' : undefined };
    }
    function fieldError(field?: PostField) {
        return error && error.field === field && <p className="community-error" id="community-compose-error" role="alert">{error.message}</p>;
    }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitted.current) return;
        const element = event.currentTarget;
        const data = new FormData(element);
        const title = String(data.get('title') || '').trim();
        const content = String(data.get('content') || '').trim();
        const author = String(data.get('author') || '').trim();
        const topicId = String(data.get('topic') || '');
        submitted.current = true;
        setSubmitting(true);
        const result = await dispatch(publishCommunityPost({ title, content, author, topicId }));
        if (!element.isConnected) return;
        setSubmitting(false);
        if (result.error || !result.id) {
            submitted.current = false;
            const invalidFields: [PostField, boolean][] = [
                ['title', !title || title.length > communityLimits.title],
                ['content', !content || content.length > communityLimits.content],
                ['topic', !isCommunityTopic(topicId)],
                ['author', author.length > communityLimits.author],
            ];
            setError({ message: result.error, field: invalidFields.find(([, invalid]) => invalid)?.[0] });
            return;
        }
        setSuccess({ id: result.id, persisted: result.persisted });
        close();
        onPublished();
    }
    return <section className="community-composer">
        <div className="community-composer__intro"><span className="community-avatar" aria-hidden="true">✎</span><div><h2>Chia sẻ câu chuyện của bạn</h2><p>Một ý kiến nhỏ có thể mở ra cuộc trò chuyện lớn.</p></div><button type="button" className="community-primary" ref={trigger} aria-expanded={open} aria-controls="community-compose-fields" disabled={submitting} onClick={() => {
            if (open) { close(); return; }
            submitted.current = false;
            setSuccess(null);
            setOpen(true);
        }}> {open ? 'Đóng biểu mẫu' : 'Chia sẻ ý kiến'}</button></div>
        <div id="community-compose-fields" hidden={!open}>
            {open && <form ref={form} className="community-form" noValidate aria-busy={submitting} onSubmit={submit} onChange={event => {
                if (error?.field && event.target === event.currentTarget.elements.namedItem(error.field)) setError(null);
            }} aria-label="Đăng bài">
                <p className="community-muted">Bài chỉ lưu trên trình duyệt này và không được đăng công khai. Vui lòng không nhập thông tin riêng tư. Tối đa 30 bài viết.</p>
                <label htmlFor="community-title">Tiêu đề <span>(bắt buộc, tối đa 160 ký tự)</span></label>
                <input id="community-title" name="title" required maxLength={communityLimits.title} readOnly={submitting} autoFocus {...fieldProps('title')} />
                {fieldError('title')}
                <div className="community-form__row">
                    <div><label htmlFor="community-author">Tên hiển thị</label><input id="community-author" name="author" maxLength={communityLimits.author} placeholder="Bạn đọc" readOnly={submitting} autoComplete="off" {...fieldProps('author')} />{fieldError('author')}</div>
                    <div><label htmlFor="community-topic">Chủ đề (bắt buộc)</label><select id="community-topic" name="topic" required defaultValue="" disabled={submitting} {...fieldProps('topic')}><option value="" disabled>Chọn chủ đề</option>{communityTopics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</select>{fieldError('topic')}</div>
                </div>
                <label htmlFor="community-content">Nội dung <span>(bắt buộc, tối đa 5.000 ký tự)</span></label>
                <textarea id="community-content" name="content" required maxLength={communityLimits.content} rows={7} readOnly={submitting} {...fieldProps('content')} />
                {fieldError('content')}
                {fieldError()}
                <div className="community-form__actions"><button className="community-primary" type="submit" disabled={submitting}>{submitting ? 'Đang lưu…' : 'Đăng bài'}</button><button type="button" onClick={close} disabled={submitting}>Hủy</button></div>
            </form>}
        </div>
        {success && <p className="community-success" role="status">{success.persisted ? 'Đã lưu bài viết trên trình duyệt này.' : 'Bài viết đã được thêm trong phiên hiện tại và chưa được lưu.'} <Link to={communityArticlePath(success.id)}>Mở bài viết →</Link></p>}
    </section>;
}

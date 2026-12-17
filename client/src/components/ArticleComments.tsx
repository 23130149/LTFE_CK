import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { matchesArticleIdentity, normalizeArticleKey } from '../services/articleIdentity.ts'
import {
    addArticleComment,
    articleCommentsMaxAuthorLength,
    articleCommentsMaxBodyLength,
    deleteArticleComment,
    editArticleComment,
    readArticleCommentsSnapshot,
    subscribeArticleComments,
} from '../services/articleCommentsStorage.ts'
import type { ArticleCommentsSnapshot } from '../services/articleCommentsStorage.ts'

const commentDateFormatter = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
})

function formatTimestamp(iso: string): string {
    const parsed = Date.parse(iso)
    return Number.isNaN(parsed) ? '' : commentDateFormatter.format(new Date(parsed))
}

export default function ArticleComments({ articleKey, aliasKeys = [] }: { articleKey: string; aliasKeys?: readonly string[] }) {
    const normalizedKey = normalizeArticleKey(articleKey)
    const idPrefix = useId()
    const [snapshot, setSnapshot] = useState<ArticleCommentsSnapshot>(() => readArticleCommentsSnapshot())
    const [author, setAuthor] = useState('')
    const [body, setBody] = useState('')
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editBody, setEditBody] = useState('')
    const [editError, setEditError] = useState('')
    const [mutatingId, setMutatingId] = useState<string | null>(null)

    useEffect(() => subscribeArticleComments(setSnapshot), [])

    if (!normalizedKey) return null

    const comments = snapshot.items.filter((item) => matchesArticleIdentity(item.articleKey, normalizedKey, aliasKeys))
    const authorId = `${idPrefix}-author`
    const bodyId = `${idPrefix}-body`
    const errorId = `${idPrefix}-error`
    const headingId = `${idPrefix}-title`

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (submitting || !normalizedKey) return
        const trimmed = body.trim()
        if (!trimmed) {
            setError('Vui lòng nhập nội dung bình luận.')
            return
        }
        if (trimmed.length > articleCommentsMaxBodyLength) {
            setError(`Bình luận tối đa ${articleCommentsMaxBodyLength} ký tự.`)
            return
        }
        setSubmitting(true)
        setError('')
        try {
            const result = await addArticleComment({ articleKey: normalizedKey, author, body: trimmed })
            if (!result.ok) {
                setError(result.error)
                return
            }
            setBody('')
            setSnapshot(readArticleCommentsSnapshot())
        } finally {
            setSubmitting(false)
        }
    }

    async function handleSaveEdit(commentId: string) {
        if (!normalizedKey || mutatingId) return
        const trimmed = editBody.trim()
        if (!trimmed) {
            setEditError('Nội dung bình luận không được để trống.')
            return
        }
        if (trimmed.length > articleCommentsMaxBodyLength) {
            setEditError(`Bình luận tối đa ${articleCommentsMaxBodyLength} ký tự.`)
            return
        }
        setMutatingId(commentId)
        setEditError('')
        try {
            const result = await editArticleComment({ id: commentId, articleKey: normalizedKey, aliasKeys, body: trimmed })
            if (!result.ok) {
                setEditError(result.error)
                return
            }
            setEditingId(null)
            setEditBody('')
            setSnapshot(readArticleCommentsSnapshot())
        } finally {
            setMutatingId(null)
        }
    }

    async function handleDelete(commentId: string) {
        if (!normalizedKey || mutatingId) return
        setMutatingId(commentId)
        setError('')
        try {
            const result = await deleteArticleComment({ id: commentId, articleKey: normalizedKey, aliasKeys })
            if (!result.ok) {
                setError(result.error)
                return
            }
            if (editingId === commentId) {
                setEditingId(null)
                setEditBody('')
            }
            setSnapshot(readArticleCommentsSnapshot())
        } finally {
            setMutatingId(null)
        }
    }

    return (
        <section className="article-comments" aria-labelledby={headingId}>
            <div className="article-comments__head">
                <h2 id={headingId}>Bình luận ({comments.length})</h2>
                <p className="article-comments__scope">Bình luận được lưu trên trình duyệt này.</p>
            </div>

            {snapshot.status !== 'ready' && snapshot.warning && (
                <p className="article-comments__alert" role="alert">{snapshot.warning}</p>
            )}

            <form className="article-comments__form" onSubmit={(e) => void handleSubmit(e)} noValidate>
                <div className="article-comments__field">
                    <label htmlFor={authorId}>Họ tên (không bắt buộc)</label>
                    <input
                        id={authorId}
                        name="author"
                        type="text"
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        placeholder="Bạn đọc"
                        maxLength={articleCommentsMaxAuthorLength}
                        autoComplete="name"
                    />
                </div>
                <div className="article-comments__field">
                    <label htmlFor={bodyId}>Ý kiến của bạn</label>
                    <textarea
                        id={bodyId}
                        name="body"
                        rows={3}
                        value={body}
                        onChange={(e) => {
                            setBody(e.target.value)
                            if (error) setError('')
                        }}
                        placeholder="Chia sẻ nhận định của bạn về bài viết..."
                        maxLength={articleCommentsMaxBodyLength}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? errorId : undefined}
                        required
                    />
                </div>
                {error && <p id={errorId} className="article-comments__error" role="alert">{error}</p>}
                <div className="article-comments__footer">
                    <span className="article-comments__count" aria-live="polite">
                        {body.trim().length}/{articleCommentsMaxBodyLength} ký tự
                    </span>
                    <button type="submit" disabled={submitting || snapshot.status !== 'ready'}>
                        {submitting ? 'Đang gửi…' : 'Gửi bình luận'}
                    </button>
                </div>
            </form>

            {comments.length === 0 ? (
                <p className="article-comments__empty">Chưa có bình luận.</p>
            ) : (
                <ul className="article-comments__list">
                    {comments.map((comment) => {
                        const isEditing = editingId === comment.id
                        return (
                            <li key={comment.id} className="article-comments__item">
                                <div className="article-comments__meta">
                                    <strong>{comment.author}</strong>
                                    <time dateTime={comment.createdAt}>{formatTimestamp(comment.createdAt)}</time>
                                    {comment.updatedAt && <span className="article-comments__edited">(đã chỉnh sửa)</span>}
                                </div>
                                {isEditing ? (
                                    <div className="article-comments__edit">
                                        <label htmlFor={`${idPrefix}-edit-${comment.id}`} className="article-comments__sr-label">
                                            Chỉnh sửa bình luận
                                        </label>
                                        <textarea
                                            id={`${idPrefix}-edit-${comment.id}`}
                                            rows={3}
                                            value={editBody}
                                            onChange={(e) => {
                                                setEditBody(e.target.value)
                                                if (editError) setEditError('')
                                            }}
                                            maxLength={articleCommentsMaxBodyLength}
                                            aria-invalid={Boolean(editError)}
                                        />
                                        {editError && <p className="article-comments__error" role="alert">{editError}</p>}
                                        <div className="article-comments__item-actions">
                                            <button
                                                type="button"
                                                className="article-comments__btn-primary"
                                                disabled={mutatingId === comment.id}
                                                onClick={() => void handleSaveEdit(comment.id)}
                                            >
                                                Lưu chỉnh sửa
                                            </button>
                                            <button
                                                type="button"
                                                className="article-comments__btn-ghost"
                                                disabled={mutatingId === comment.id}
                                                onClick={() => {
                                                    setEditingId(null)
                                                    setEditBody('')
                                                    setEditError('')
                                                }}
                                            >
                                                Hủy
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <p className="article-comments__body">{comment.body}</p>
                                        <div className="article-comments__item-actions">
                                            <button
                                                type="button"
                                                className="article-comments__btn-ghost"
                                                disabled={mutatingId === comment.id || snapshot.status !== 'ready'}
                                                onClick={() => {
                                                    setEditingId(comment.id)
                                                    setEditBody(comment.body)
                                                    setEditError('')
                                                }}
                                            >
                                                Chỉnh sửa
                                            </button>
                                            <button
                                                type="button"
                                                className="article-comments__btn-ghost"
                                                disabled={mutatingId === comment.id || snapshot.status !== 'ready'}
                                                onClick={() => void handleDelete(comment.id)}
                                            >
                                                Xóa
                                            </button>
                                        </div>
                                    </>
                                )}
                            </li>
                        )
                    })}
                </ul>
            )}
        </section>
    )
}

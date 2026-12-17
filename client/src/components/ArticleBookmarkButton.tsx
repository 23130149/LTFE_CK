import { useState } from 'react'
import { normalizeArticleKey } from '../services/articleIdentity.ts'
import { toggleArticleBookmark } from '../store/bookmarksPersistence.ts'
import { useAppSelector } from '../store/hooks.ts'
import { selectIsArticleSaved } from '../store/slice/BookmarksSlice.ts'

type Props = {
    articleKey: string
    aliasKeys?: readonly string[]
    title: string
    zone: string
    summary?: string
    className?: string
    compact?: boolean
}

export default function ArticleBookmarkButton({ articleKey, aliasKeys = [], title, zone, summary, className, compact = false }: Props) {
    const normalizedKey = normalizeArticleKey(articleKey)
    const saved = useAppSelector((state) => selectIsArticleSaved(state, normalizedKey, aliasKeys))
    const [busy, setBusy] = useState(false)
    const [feedback, setFeedback] = useState('')

    if (!normalizedKey) return null

    async function handleClick() {
        if (busy || !normalizedKey) return
        setBusy(true)
        setFeedback('')
        try {
            const result = await toggleArticleBookmark({ key: normalizedKey, aliasKeys, title, zone, summary })
            if (!result.ok || !result.persisted) {
                setFeedback(result.error)
            }
        } finally {
            setBusy(false)
        }
    }

    const label = saved ? 'Đã lưu' : 'Lưu bài'
    const accessibleLabel = `${saved ? 'Bỏ lưu bài viết' : 'Lưu bài viết'}: ${title}`

    return (
        <span className="article-bookmark-wrap">
            <button
                type="button"
                className={className ? `article-bookmark-btn ${className}` : 'article-bookmark-btn'}
                aria-pressed={saved}
                aria-label={compact ? accessibleLabel : undefined}
                disabled={busy}
                onClick={() => void handleClick()}
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <path d="M6 3h12v18l-6-4-6 4z" />
                </svg>
                {!compact && <span>{label}</span>}
            </button>
            {feedback && <span className="article-bookmark-feedback" role="alert">{feedback}</span>}
        </span>
    )
}

import { useState } from 'react'
import type { SectionArticle } from '../../types/Article.ts'

type Props = { article: SectionArticle; className?: string }

export default function Thumb({ article, className = '' }: Props) {
    const [failed, setFailed] = useState<string>()
    if (!article.image || failed === article.image) return <div className={`sec-thumb sec-thumb--empty ${className}`} role="img" aria-label={`Ảnh chưa sẵn sàng: ${article.title}`} />
    return <img className={`sec-thumb ${className}`} src={article.image} alt={article.title} loading="lazy" onError={() => setFailed(article.image)} />
}

import { useState } from 'react';
import type { CategoryImageData } from '../../types/category.ts';
import { categoryMessages } from '../../config/categoryConfig.ts';

type ImageProps = { image?: Partial<CategoryImageData> | null; priority?: boolean };

export default function CategoryImage({ image, priority = false }: ImageProps) {
    const src = image?.src?.trim();
    return <ImageContent key={src} src={src} alt={image?.alt ?? ''} priority={priority} />;
}

function ImageContent({ src, alt, priority }: { src?: string; alt: string; priority: boolean }) {
    const [failed, setFailed] = useState(false);
    const fallbackLabel = alt ? `${alt}. ${categoryMessages.missingImage}` : categoryMessages.missingImage;
    return <div className="category-image">
        {!src || failed ? <div className="category-image__fallback" role="img" aria-label={fallbackLabel}>
            <svg viewBox="0 0 64 48" width="64" height="48" aria-hidden="true"><path d="M6 8h21l5 5 5-5h21v31H37l-5 5-5-5H6zM32 13v31M13 17h10m-10 7h10m18-7h10m-10 7h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
            <span>{categoryMessages.missingImage}</span>
        </div> : <img src={src} alt={alt} width="720" height="450" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
    </div>;
}

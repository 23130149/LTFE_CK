import { textContent } from './rss.mjs';

const BODY_MARKERS = [
    /<div\b[^>]*\bid=["']main-detail-body["'][^>]*>/i,
    /<div\b[^>]*\bitemprop=["']articleBody["'][^>]*>/i,
    /<div\b[^>]*\bclass=["'][^"']*\bdetail-content\b[^"']*["'][^>]*>/i,
];

function sliceBalancedDiv(html, start) {
    const tags = /<\/?div\b[^>]*>/gi;
    tags.lastIndex = start;
    let depth = 0;
    let match;
    while ((match = tags.exec(html))) {
        depth += match[0][1] === '/' ? -1 : 1;
        if (depth === 0) return html.slice(start, tags.lastIndex);
    }
    return html.slice(start);
}

function findBody(html) {
    for (const marker of BODY_MARKERS) {
        const found = marker.exec(html);
        if (found) return sliceBalancedDiv(html, found.index);
    }
    return html.match(/<article\b[\s\S]*?<\/article>/i)?.[0] || '';
}

export function extractArticleParagraphs(html) {
    const body = findBody(html)
        .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, '')
        .replace(/<p\b[^>]*\bclass=["'][^"']*(?:VCObjectBoxRelatedNewsItemSapo|related-news|detail-related|box-related)[^"']*["'][^>]*>[\s\S]*?<\/p>/gi, '');
    const paragraphs = [];
    for (const match of body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
        const paragraph = textContent(match[1]).replace(/\s+/g, ' ').trim();
        if (paragraph && paragraph !== paragraphs.at(-1)) paragraphs.push(paragraph);
    }
    const length = paragraphs.reduce((total, paragraph) => total + paragraph.length, 0);
    return paragraphs.length >= 2 && length >= 200 ? paragraphs : [];
}

export function extractArticleTitle(html) {
    const match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)
        || html.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["'][^>]*>/i);
    return match ? textContent(match[1]).replace(/\s*[-|]\s*Tuổi Trẻ(?: Online)?\s*$/i, '').trim() : '';
}

export function titlesMatch(expected, actual) {
    const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const left = normalize(expected), right = normalize(actual);
    return Boolean(left && right && (left === right || left.startsWith(right) || right.startsWith(left)));
}

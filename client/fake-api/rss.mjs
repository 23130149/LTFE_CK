function escapeXml(value) {
    const text = Array.from(value.toWellFormed()).filter(char => {
        const code = char.codePointAt(0);
        return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 65534 && code !== 65535);
    }).join('');
    return text
        .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function renderFeed(categories, siteOrigin, approvedPaths = '') {
    const site = new URL(siteOrigin || 'http://127.0.0.1:5173');
    if (!['http:', 'https:'].includes(site.protocol) || site.href !== site.origin + '/') {
        throw new Error('Invalid SITE_ORIGIN');
    }
    const approved = new Set(approvedPaths.split(',').map(path => path.trim()));
    const items = [];
    for (const [slug, articles] of Object.entries(categories)) {
        if (slug === 'cong-dong' || !/^[a-z-]+$/.test(slug)) continue;
        for (const article of articles) {
            const path = '/' + slug + '/bai/' + encodeURIComponent(article.id);
            if (!siteOrigin || !approved.has(path) || !article.content?.length || !article.title?.trim()) continue;
            const date = new Date(article.publishedAt);
            if (!Number.isFinite(date.getTime()) || date > new Date() ||
                !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(article.publishedAt) ||
                new Date(article.publishedAt.slice(0, 10)).toISOString().slice(0, 10) !== article.publishedAt.slice(0, 10)) continue;
            approved.delete(path);
            const link = escapeXml(site.origin + path);
            items.push({ date, xml: `<item><title>${escapeXml(article.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${date.toUTCString()}</pubDate></item>` });
        }
    }
    const entries = items.sort((a, b) => b.date - a.date).map(item => item.xml).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>Tuổi Trẻ Online</title><link>${escapeXml(site.href)}</link>
<language>vi</language>
${entries}
</channel></rss>`;
}

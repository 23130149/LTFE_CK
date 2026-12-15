import { renderFeed } from './rss.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

function newsDetail(item, categories) {
    const content = Array.isArray(item.content) ? item.content.filter(p => p.trim() && p.trim() !== item.sapo?.trim()) : [];
    if (content.length || !item.sapo) return { ...item, content };
    const slug = item.zone.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').replaceAll(' ', '-');
    const matches = categories?.[slug]?.filter(article => {
        if (article.title !== item.title || article.summary !== item.sapo) return false;
        const date = article.publishedAt?.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d:\d\d):00\+07:00$/);
        return date && item.time === date[4] + ' ' + date[3] + '/' + date[2] + '/' + date[1];
    });
    if (matches?.length !== 1) return { ...item, content };
    return { ...item, content, canonicalPath: '/' + slug + '/bai/' + encodeURIComponent(matches[0].id) };
}

createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const categoryMatch = url.pathname.match(/^\/api\/categories\/([a-z-]+)$/);
    if (request.method !== 'GET' || (!categoryMatch && !['/rss.xml', '/api/articles', '/api/news', '/api/search/categories'].includes(url.pathname))) {
        response.writeHead(404).end();
        return;
    }
    try {
        const data = JSON.parse(await readFile(new URL('./db.json', import.meta.url), 'utf8'));
        if (url.pathname === '/rss.xml') {
            const feed = renderFeed(data.categories, process.env.SITE_ORIGIN, process.env.RSS_APPROVED_PATHS);
            response.writeHead(200, { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store' }).end(feed);
            return;
        }
        if (url.pathname === '/api/search/categories') {
            const index = Object.fromEntries(Object.entries(data.categories).map(([slug, items]) => [
                slug, Array.isArray(items) ? items.map(({ id, title, summary, section }) => ({ id, title, summary, section })) : null,
            ]));
            response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(index));
            return;
        }
        if (categoryMatch) {
            const items = data.categories?.[categoryMatch[1]];
            if (!items) {
                response.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: 'Chuyên mục không tồn tại' }));
                return;
            }
            response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(items));
            return;
        }
        const zone = url.searchParams.get('zone');
        const withContent = url.searchParams.get('withContent') === 'true';
        const result = url.pathname === '/api/articles' ? data.articles : (zone ? data.news.filter(item => item.zone === zone) : data.news)
            .map(item => withContent ? newsDetail(item, data.categories) : item);
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result));
    } catch {
        response.writeHead(500).end();
    }
}).listen(4000, '127.0.0.1', () => console.log('Fake API: http://localhost:4000/api/articles'));

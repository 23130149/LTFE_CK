import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const categoryMatch = url.pathname.match(/^\/api\/categories\/([a-z-]+)$/);
    if (request.method !== 'GET' || (!categoryMatch && !['/api/articles', '/api/news'].includes(url.pathname))) {
        response.writeHead(404).end();
        return;
    }
    try {
        const data = JSON.parse(await readFile(new URL('./db.json', import.meta.url), 'utf8'));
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
            .map(item => withContent ? { ...item, content: Array.isArray(item.content) ? item.content : item.sapo ? [item.sapo] : [] } : item);
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result));
    } catch {
        response.writeHead(500).end();
    }
}).listen(4000, '127.0.0.1', () => console.log('Fake API: http://localhost:4000/api/articles'));

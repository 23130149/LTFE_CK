import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extractArticleParagraphs, extractArticleTitle, titlesMatch } from './article.mjs';
import { getEditorialSlugs, getFeedSlugs, getRssArticles, getZoneIndex } from './rss.mjs';

const zoneToSlug = new Map([
    ['Thời sự', 'thoi-su'], ['Thế giới', 'the-gioi'], ['Pháp luật', 'phap-luat'],
    ['Kinh doanh', 'kinh-doanh'], ['Công nghệ', 'cong-nghe'], ['Xe', 'xe'],
    ['Du lịch', 'du-lich'], ['Văn hóa', 'van-hoa'], ['Giải trí', 'giai-tri'],
    ['Thể thao', 'the-thao'], ['Giáo dục', 'giao-duc'], ['Nhà đất', 'nha-dat'],
    ['Sức khỏe', 'suc-khoe'], ['Giả - Thật', 'gia-that'],
]);

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit',
    day: '2-digit', month: '2-digit', year: 'numeric', hour12: false,
});
const rssCategorySlugs = new Set([...zoneToSlug.values(), ...getEditorialSlugs()]);
const pendingArticleContent = new Map();
let contentWriteQueue = Promise.resolve();
const contentStoreUrl = new URL('./content.json', import.meta.url);

async function readDatabase() {
    return JSON.parse(await readFile(new URL('./db.json', import.meta.url), 'utf8'));
}

async function readContentStore() {
    try {
        return JSON.parse(await readFile(contentStoreUrl, 'utf8'));
    } catch {
        return {};
    }
}

async function saveArticleContent(rssId, saved) {
    contentWriteQueue = contentWriteQueue.catch(() => {}).then(async () => {
        const store = await readContentStore();
        store[rssId] = saved;
        await writeFile(contentStoreUrl, JSON.stringify(store, null, 2));
    });
    await contentWriteQueue;
}

async function fetchArticleContent(item) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
        const response = await fetch(item.sourceUrl, {
            signal: controller.signal,
            headers: {
                'user-agent': 'Mozilla/5.0 (compatible; LTFE-Capstone-Demo/1.0)',
                accept: 'text/html,application/xhtml+xml',
                'accept-language': 'vi-VN,vi;q=0.9',
            },
        });
        if (!response.ok) throw new Error(`Trang bài gốc trả về HTTP ${response.status}.`);
        const html = await response.text();
        const pageTitle = extractArticleTitle(html);
        if (!titlesMatch(item.title, pageTitle)) throw new Error('Tiêu đề trang bài gốc không khớp RSS.');
        const content = extractArticleParagraphs(html);
        if (content.length === 0) throw new Error('Không đọc được nội dung bài viết.');
        const saved = { title: item.title, sourceUrl: item.sourceUrl, content, fetchedAt: new Date().toISOString() };
        try {
            await saveArticleContent(item.rssId, saved);
        } catch (error) {
            console.warn('Không lưu được cache nội dung bài:', error.message);
        }
        return { content, contentSource: 'article-page' };
    } finally {
        clearTimeout(timeout);
    }
}

async function getArticleContent(feedSlug, rssId, sourceUrl) {
    if (!getFeedSlugs().includes(feedSlug) || feedSlug === 'video') return null;
    const items = await getRssArticles(feedSlug);
    const item = items.find((candidate) => candidate.rssId === rssId && candidate.sourceUrl === sourceUrl);
    if (!item) return null;

    const stored = (await readContentStore())[rssId];
    const paragraphs = Array.isArray(stored?.content)
        ? stored.content.filter((part) => typeof part === 'string' && part.trim()) : [];
    const totalLength = paragraphs.reduce((total, paragraph) => total + paragraph.length, 0);
    if (stored?.title === item.title && stored?.sourceUrl === item.sourceUrl && paragraphs.length >= 2 && totalLength >= 200) {
        return { content: paragraphs, contentSource: 'article-page' };
    }

    const cacheKey = `${item.rssId}:${item.sourceUrl}`;
    if (!pendingArticleContent.has(cacheKey)) {
        pendingArticleContent.set(cacheKey, fetchArticleContent(item).finally(() => pendingArticleContent.delete(cacheKey)));
    }
    return pendingArticleContent.get(cacheKey);
}

async function fromRssOrDatabase(feedSlug) {
    const [items, contentStore] = await Promise.all([getRssArticles(feedSlug), readContentStore()]);
    return items.map((item) => {
        const saved = contentStore[item.rssId];
        const paragraphs = Array.isArray(saved?.content) ? saved.content.filter((part) => typeof part === 'string' && part.trim()) : [];
        const totalLength = paragraphs.reduce((total, paragraph) => total + paragraph.length, 0);
        const verified = saved?.title === item.title && saved?.sourceUrl === item.sourceUrl
            && paragraphs.length >= 2 && totalLength >= 200;
        return verified ? { ...item, content: paragraphs, contentSource: 'article-page' }
            : { ...item, content: item.summary ? [item.summary] : [], contentSource: 'rss-summary' };
    });
}

function toNewsArticle(item, defaultZone = 'Tin mới') {
    const publishedAt = item.publishedAt || '';
    const date = publishedAt ? new Date(publishedAt) : null;
    const zone = item.zone || defaultZone;
    return {
        id: item.id,
        title: item.title,
        sapo: item.summary || item.sapo || '',
        zone,
        time: date && !Number.isNaN(date.getTime()) ? timeFormatter.format(date) : '',
        image: typeof item.image === 'string' ? item.image : item.image?.src || '',
        publishedAt: publishedAt || undefined,
        content: item.content || [],
        contentSource: item.contentSource || 'rss-summary',
        sourceUrl: item.sourceUrl,
        topics: [],
        guide: zone === 'Pháp luật',
    };
}

function toEditorialArticle(item, slug) {
    return {
        id: item.rssId || String(item.id),
        slug,
        title: item.title,
        summary: item.summary,
        section: item.section,
        publishedAt: item.publishedAt,
        image: item.image,
        content: item.content,
        contentSource: item.contentSource || 'rss-summary',
        sourceUrl: item.sourceUrl,
    };
}

function toCategoryArticle(item) {
    return {
        id: item.rssId || String(item.id),
        title: item.title,
        summary: item.summary,
        section: item.section,
        publishedAt: item.publishedAt,
        image: item.image,
        content: item.content,
        contentSource: item.contentSource || 'rss-summary',
        sourceUrl: item.sourceUrl,
    };
}

async function selectNews(data, params) {
    const requestedZone = params.get('zone') || '';
    const requestedTopic = params.get('q')?.trim() || '';
    const slug = zoneToSlug.get(requestedZone) || 'home';
    const fallback = data.news.filter((article) => !requestedZone || article.zone === requestedZone);
    let rssItems = await fromRssOrDatabase(slug, fallback);
    if (!requestedZone && rssItems.some((item) => item.sourceUrl)) {
        const zoneIndex = await getZoneIndex();
        rssItems = rssItems.map((item) => ({ ...item, zone: zoneIndex.get(item.sourceUrl) || '' }));
    }
    let articles = rssItems.map((item) => toNewsArticle(item, requestedZone || 'Tin mới'));
    if (requestedTopic) {
        const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('vi');
        const terms = normalize(requestedTopic).split(/\s+/).filter(Boolean);
        articles = articles.filter((article) => {
            const searchable = normalize(`${article.title} ${article.sapo}`);
            return terms.every((term) => searchable.includes(term));
        }).map((article) => ({ ...article, topics: [requestedTopic] }));
    }
    return params.get('withContent') === 'true' ? articles.filter((article) => article.content.length > 0) : articles;
}

async function selectVideos(data) {
    const items = await fromRssOrDatabase('video', data.videos);
    return items.map((item) => item.sourceUrl
        ? { title: item.title, image: item.image?.src || '', href: item.sourceUrl }
        : item);
}

async function selectEditorialArticles(data, params) {
    const requestedSlug = params.get('slug') || '';
    const slugs = requestedSlug ? [requestedSlug] : getEditorialSlugs();
    const supportedSlugs = slugs.filter((slug) => getEditorialSlugs().includes(slug));
    if (supportedSlugs.length !== slugs.length) {
        const fallback = data.articles.filter((article) => !requestedSlug || article.slug === requestedSlug);
        return fallback;
    }

    const feeds = await Promise.all(supportedSlugs.map(async (slug) => ({
        slug,
        items: await fromRssOrDatabase(slug, data.articles.filter((article) => article.slug === slug)),
    })));
    const seen = new Set();
    return feeds.flatMap(({ slug, items }) => items.map((item) => toEditorialArticle(item, slug)))
        .filter((article) => {
            if (seen.has(article.id)) return false;
            seen.add(article.id);
            return true;
        });
}

async function selectCategory(data, slug) {
    if (!rssCategorySlugs.has(slug)) {
        return Object.hasOwn(data.categories, slug) ? data.categories[slug] : null;
    }
    const fallback = data.categories[slug] || [];
    const items = await fromRssOrDatabase(slug, fallback);
    return items.map(toCategoryArticle);
}

const port = Number(process.env.FAKE_API_PORT) || 4000;

createServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Cache-Control', 'no-store');
    try {
        const url = new URL(request.url, 'http://localhost');
        if (request.method !== 'GET') {
            response.writeHead(405).end();
            return;
        }

        let result;
        const contentMatch = url.pathname.match(/^\/api\/articles\/([0-9]+)\/content$/);
        if (contentMatch) {
            try {
                result = await getArticleContent(
                    url.searchParams.get('feed') || '',
                    contentMatch[1],
                    url.searchParams.get('url') || '',
                );
            } catch (error) {
                console.error('Không tải được toàn văn bài:', error);
                response.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
                    .end(JSON.stringify({ error: error instanceof Error ? error.message : 'Không tải được nội dung bài viết.' }));
                return;
            }
            if (result === null) {
                response.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
                    .end(JSON.stringify({ error: 'Bài viết không còn trong RSS của chuyên mục.' }));
                return;
            }
        } else {
            const data = await readDatabase();
            if (url.pathname === '/api/news') {
            result = await selectNews(data, url.searchParams);
            } else if (url.pathname === '/api/articles') {
            result = await selectEditorialArticles(data, url.searchParams);
            } else if (url.pathname === '/api/categories') {
            const slug = url.searchParams.get('slug') || '';
            result = await selectCategory(data, slug);
            } else {
            const categoryMatch = url.pathname.match(/^\/api\/categories\/([a-z-]+)$/);
            if (categoryMatch) {
                result = await selectCategory(data, categoryMatch[1]);
            } else if (url.pathname === '/api/videos') {
                result = await selectVideos(data);
            } else if (url.pathname === '/api/community') {
                result = data.community;
            } else {
                response.writeHead(404).end();
                return;
            }
            }
        }

        if (result === null) {
            response.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
                .end(JSON.stringify({ error: 'Chuyên mục không tồn tại' }));
            return;
        }
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
            .end(JSON.stringify(result));
    } catch (error) {
        console.error('Fake API gặp lỗi:', error);
        response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
            .end(JSON.stringify({ error: 'Không tải được dữ liệu.' }));
    }
}).listen(port, '127.0.0.1', () => console.log(`Fake API + RSS: http://localhost:${port}/api/news`));


import { readFile, writeFile } from 'node:fs/promises';
import { getFeedSlugs, getRssArticles } from './rss.mjs';
import { extractArticleParagraphs, extractArticleTitle, titlesMatch } from './article.mjs';

const OUTPUT = new URL('./content.json', import.meta.url);
const HEADERS = {
    'user-agent': 'Mozilla/5.0 (compatible; LTFE-Capstone-Demo/1.0)',
    accept: 'text/html,application/xhtml+xml',
    'accept-language': 'vi-VN,vi;q=0.9',
};
const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const valueOf = (name) => args[args.indexOf(name) + 1];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchHtml(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
        const response = await fetch(url, { headers: HEADERS, signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.text();
    } finally {
        clearTimeout(timeout);
    }
}

async function readStore() {
    try { return JSON.parse(await readFile(OUTPUT, 'utf8')); } catch { return {}; }
}

async function collectArticles() {
    const slugs = getFeedSlugs().filter((slug) => slug !== 'video');
    const results = await Promise.allSettled(slugs.map((slug) => getRssArticles(slug)));
    const byId = new Map();
    results.forEach((result, index) => {
        if (result.status !== 'fulfilled') {
            console.warn(`Bỏ qua RSS ${slugs[index]}: ${result.reason?.message}`);
            return;
        }
        for (const item of result.value) if (!byId.has(item.rssId)) byId.set(item.rssId, item);
    });
    return [...byId.values()];
}

async function main() {
    if (has('--test')) {
        const url = valueOf('--test');
        if (!url || new URL(url).hostname !== 'tuoitre.vn') throw new Error('--test chỉ nhận URL thuộc tuoitre.vn.');
        const paragraphs = extractArticleParagraphs(await fetchHtml(url));
        console.log(`Lấy được ${paragraphs.length} đoạn.`);
        paragraphs.slice(0, 3).forEach((paragraph, index) => console.log(`${index + 1}. ${paragraph.slice(0, 160)}`));
        return;
    }

    const store = await readStore();
    let queue = (await collectArticles()).filter((item) => has('--refresh') || !store[item.rssId]);
    if (!has('--all')) {
        const requestedLimit = Number(valueOf('--limit'));
        queue = queue.slice(0, Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : 20);
    }
    console.log(`Cần lấy nội dung ${queue.length} bài.`);

    let done = 0;
    let failed = 0;
    const workers = Array.from({ length: 3 }, async () => {
        while (queue.length) {
            const item = queue.shift();
            try {
                const html = await fetchHtml(item.sourceUrl);
                const pageTitle = extractArticleTitle(html);
                if (!titlesMatch(item.title, pageTitle)) throw new Error(`tiêu đề trang không khớp RSS ("${pageTitle || 'không tìm thấy'}")`);
                const paragraphs = extractArticleParagraphs(html);
                if (paragraphs.length === 0) throw new Error('không tìm thấy thân bài');
                store[item.rssId] = { title: item.title, sourceUrl: item.sourceUrl, content: paragraphs, fetchedAt: new Date().toISOString() };
                done += 1;
            } catch (error) {
                failed += 1;
                console.warn(`Lỗi ${item.sourceUrl}: ${error.message}`);
            }
            if ((done + failed) % 10 === 0) await writeFile(OUTPUT, JSON.stringify(store, null, 2));
            await wait(350);
        }
    });
    await Promise.all(workers);
    await writeFile(OUTPUT, JSON.stringify(store, null, 2));
    console.log(`Xong: ${done} bài có nội dung, ${failed} bài lỗi. Đã lưu content.json.`);
}

await main();

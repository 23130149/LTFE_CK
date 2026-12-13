const formatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });

export const communityDate = (value: string): string => formatter.format(new Date(value));

export function communityAuthor(id: string, author: string) {
    if (id.startsWith('local-')) return author === 'Bạn đọc · demo' ? 'Bạn đọc' : author;
    return author.replace(/ · (?:nhân vật demo|demo)$/u, ' · Nhân vật hư cấu');
}
import type { CommunityPost } from '../types/community.ts';

const editorialText = new Map([
    ['cd-01', ['phần bình luận demo', 'phần bình luận']],
    ['cd-04', ['Một gia đình trong dữ liệu demo', 'Một gia đình trong tình huống giả định']],
    ['cd-07', ['Hai người bạn trong tình huống demo', 'Hai người bạn trong tình huống giả định']],
    ['cd-12', ['Một bạn trong dữ liệu demo', 'Một nhân vật trong tình huống giả định']],
    ['cd-14', ['Nhóm bạn trong bài demo', 'Nhóm bạn trong tình huống giả định']],
]);

export function communityPostContent(post: CommunityPost) {
    const edit = editorialText.get(post.id);
    return edit ? post.content.replace(edit[0], edit[1]) : post.content;
}

export function communityPostImage(post: CommunityPost) {
    return post.id === 'cd-10' && post.image ? { ...post.image, alt: 'Tranh minh họa một gia đình' } : post.image;
}

import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { communityLimits, validateCommunityPost } from '../services/communityStorage.ts';
import type { CommunityPostInput } from '../types/community.ts';
import type { RootState } from './Store.ts';
import { selectCommunityPostById } from './communitySelectors.ts';
import { commentAdded, pollVoted, postPublished } from './slice/CommunitySlice.ts';

type CommunityThunk<Result> = ThunkAction<Result, RootState, unknown, UnknownAction>;
type PublishResult = { error: string; persisted: boolean; id?: string };
const idError = 'Không thể tạo mã định danh demo. Vui lòng thử lại.';

function createCommunityId(prefix: 'local-post' | 'local-comment'): string | undefined {
    try {
        const browserCrypto = globalThis.crypto;
        if (typeof browserCrypto?.randomUUID === 'function') return `${prefix}-${browserCrypto.randomUUID()}`;
        // getRandomValues is also available to browsers on ordinary HTTP origins.
        const bytes = browserCrypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        return `${prefix}-${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    } catch {
        return undefined;
    }
}

export const publishCommunityPost = (input: CommunityPostInput): CommunityThunk<PublishResult> => (dispatch, getState) => {
    const clean = { title: input.title.trim(), content: input.content.trim(), topicId: input.topicId, author: input.author.trim() || 'Bạn đọc · demo' };
    const error = validateCommunityPost(clean);
    if (error) return { error, persisted: false };
    const previousCount = getState().community.local.posts.length;
    if (previousCount >= communityLimits.posts) return { error: 'Bản demo cho phép tối đa 30 bài trên trình duyệt này.', persisted: false };
    const id = createCommunityId('local-post');
    if (!id) return { error: idError, persisted: false };
    const post = { ...clean, id, publishedAt: new Date().toISOString(), demoLikes: 0 };
    dispatch(postPublished(post));
    const { local, persistence } = getState().community;
    if (local.posts.length === previousCount) return { error: 'Không thể thêm bài viết demo. Vui lòng thử lại.', persisted: false };
    return { error: '', persisted: persistence === 'ready', id: post.id };
};

export const commentOnCommunityPost = (postId: string, author: string, content: string): CommunityThunk<string> => (dispatch, getState) => {
    const clean = content.trim(), name = author.trim() || 'Bạn đọc · demo';
    if (!clean || clean.length > communityLimits.comment) return 'Nhập bình luận từ 1 đến 1.000 ký tự.';
    if (name.length > communityLimits.author) return 'Tên hiển thị tối đa 40 ký tự.';
    if (!selectCommunityPostById(getState(), postId)) return 'Bài viết không tồn tại.';
    const previousCount = getState().community.local.comments.length;
    if (previousCount >= communityLimits.comments) return 'Bản demo đã đạt giới hạn 200 bình luận trên trình duyệt này.';
    const id = createCommunityId('local-comment');
    if (!id) return idError;
    dispatch(commentAdded({ id, postId, author: name, content: clean, createdAt: new Date().toISOString() }));
    return getState().community.local.comments.length > previousCount ? '' : 'Không thể thêm bình luận demo. Vui lòng thử lại.';
};

export const voteInCommunityPoll = (pollId: string, optionId: string): CommunityThunk<boolean> => (dispatch, getState) => {
    const { polls, local } = getState().community;
    if (local.votes[pollId] || !polls.some(poll => poll.id === pollId && poll.options.some(option => option.id === optionId))) return false;
    dispatch(pollVoted({ pollId, optionId }));
    return true;
};

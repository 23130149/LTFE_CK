import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { communityLimits, validateCommunityPost } from '../services/communityStorage.ts';
import type { CommunityPostInput } from '../types/community.ts';
import type { RootState } from './Store.ts';
import { selectCommunityPostById } from './communitySelectors.ts';
import { commitCommunityMutation } from './communityPersistence.ts';
import { commentAdded, commentRemoved, likeSet, membershipSet, pollVoted, postPublished } from './slice/CommunitySlice.ts';

type CommunityThunk<Result> = ThunkAction<Result, RootState, unknown, UnknownAction>;
type PublishResult = { error: string; persisted: boolean; id?: string };
const idError = 'Không thể hoàn tất thao tác. Vui lòng thử lại.';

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

export const publishCommunityPost = (input: CommunityPostInput): CommunityThunk<Promise<PublishResult>> => async (dispatch, getState) => {
    const clean = { title: input.title.trim(), content: input.content.trim(), topicId: input.topicId, author: input.author.trim() || 'Bạn đọc' };
    const error = validateCommunityPost(clean);
    if (error) return { error, persisted: false };
    const id = createCommunityId('local-post');
    if (!id) return { error: idError, persisted: false };
    const post = { ...clean, id, publishedAt: new Date().toISOString(), demoLikes: 0 };
    const { status } = await commitCommunityMutation({ dispatch, getState }, postPublished(post));
    if (status === 'rejected') {
        const error = getState().community.local.posts.length >= communityLimits.posts
            ? 'Trình duyệt này đã đạt giới hạn 30 bài viết.'
            : 'Không thể đăng bài viết. Vui lòng thử lại.';
        return { error, persisted: false };
    }
    return { error: '', persisted: status === 'saved', id: post.id };
};

export const commentOnCommunityPost = (postId: string, author: string, content: string): CommunityThunk<Promise<string>> => async (dispatch, getState) => {
    const clean = content.trim(), name = author.trim() || 'Bạn đọc';
    if (!clean || clean.length > communityLimits.comment) return 'Nhập bình luận từ 1 đến 1.000 ký tự.';
    if (name.length > communityLimits.author) return 'Tên hiển thị tối đa 40 ký tự.';
    const post = selectCommunityPostById(getState(), postId);
    if (!post) return 'Không tìm thấy bài viết.';
    const id = createCommunityId('local-comment');
    if (!id) return idError;
    const comment = { id, postId, author: name, content: clean, createdAt: new Date().toISOString() };
    const { status } = await commitCommunityMutation({ dispatch, getState }, commentAdded({ comment, post }));
    if (status !== 'rejected') return '';
    return getState().community.local.comments.length >= communityLimits.comments
        ? 'Trình duyệt này đã đạt giới hạn 200 bình luận.'
        : 'Không thể gửi bình luận. Vui lòng thử lại.';
};

export const voteInCommunityPoll = (pollId: string, optionId: string): CommunityThunk<Promise<boolean>> => async (dispatch, getState) => {
    const { status } = await commitCommunityMutation({ dispatch, getState }, pollVoted({ pollId, optionId }));
    return status !== 'rejected';
};

export const setCommunityMembership = (id: string, joined: boolean): CommunityThunk<Promise<void>> => async (dispatch, getState) => {
    await commitCommunityMutation({ dispatch, getState }, membershipSet({ id, joined }));
};

export const setCommunityLike = (id: string, liked: boolean): CommunityThunk<Promise<void>> => async (dispatch, getState) => {
    const post = selectCommunityPostById(getState(), id);
    if (post) await commitCommunityMutation({ dispatch, getState }, likeSet({ post, liked }));
};

export const removeCommunityComment = (id: string): CommunityThunk<Promise<'removed' | 'absent' | 'rejected'>> => async (dispatch, getState) => {
    const comment = getState().community.local.comments.find(item => item.id === id);
    if (!comment) return 'absent';
    const { status, changed } = await commitCommunityMutation({ dispatch, getState }, commentRemoved(comment));
    if (status === 'rejected') return 'rejected';
    return changed ? 'removed' : 'absent';
};

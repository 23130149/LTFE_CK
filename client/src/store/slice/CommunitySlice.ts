import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { communityComments, communityPolls, communityPosts, communityTopics } from '../../data/communityData.ts';
import { communityLimits, validateCommunityPost } from '../../services/communityStorage.ts';
import type { CommunityBrowserState, CommunityComment, CommunityPoll, CommunityPost, CommunityTopic } from '../../types/community.ts';

export interface CommunityState {
    topics: CommunityTopic[];
    fixturePosts: CommunityPost[];
    fixtureComments: CommunityComment[];
    polls: CommunityPoll[];
    local: CommunityBrowserState;
    warning: string;
    persistence: 'ready' | 'unavailable' | 'protected';
}

const initialState: CommunityState = {
    topics: [...communityTopics],
    fixturePosts: [...communityPosts],
    fixtureComments: [...communityComments],
    polls: [...communityPolls],
    local: { version: 1, posts: [], comments: [], memberships: ['sinh-vien', 'cong-nghe'], likes: [], votes: {} },
    warning: '',
    persistence: 'ready',
};

export function matchesCommunityPost(state: CommunityState, expected: CommunityPost) {
    const post = [...state.local.posts, ...state.fixturePosts].find(item => item.id === expected.id);
    return post && post.title === expected.title && post.content === expected.content
        && post.author === expected.author && post.topicId === expected.topicId && post.publishedAt === expected.publishedAt;
}

const communitySlice = createSlice({
    name: 'community',
    initialState,
    reducers: {
        postPublished(state, { payload: post }: PayloadAction<CommunityPost>) {
            if (validateCommunityPost(post) || !state.topics.some(topic => topic.id === post.topicId)
                || state.local.posts.length >= communityLimits.posts || !post.id.startsWith('local-post-')
                || [...state.local.posts, ...state.fixturePosts].some(item => item.id === post.id)) return;
            state.local.posts.unshift(post);
        },
        commentAdded(state, { payload: { comment, post } }: PayloadAction<{ comment: CommunityComment; post: CommunityPost }>) {
            if (!comment.content.trim() || comment.content.length > communityLimits.comment
                || !comment.author.trim() || comment.author.length > communityLimits.author
                || state.local.comments.length >= communityLimits.comments || !comment.id.startsWith('local-comment-')
                || [...state.local.comments, ...state.fixtureComments].some(item => item.id === comment.id)
                || post.id !== comment.postId || !matchesCommunityPost(state, post)) return;
            state.local.comments.push(comment);
        },
        commentRemoved(state, { payload }: PayloadAction<CommunityComment>) {
            const index = state.local.comments.findIndex(comment => comment.id === payload.id && comment.postId === payload.postId
                && comment.author === payload.author && comment.content === payload.content && comment.createdAt === payload.createdAt);
            if (index !== -1) state.local.comments.splice(index, 1);
        },
        membershipSet(state, { payload: { id, joined } }: PayloadAction<{ id: string; joined: boolean }>) {
            if (!state.topics.some(topic => topic.id === id)) return;
            const index = state.local.memberships.indexOf(id);
            if (joined && index === -1) state.local.memberships.push(id);
            if (!joined && index !== -1) state.local.memberships.splice(index, 1);
        },
        likeSet(state, { payload: { post, liked } }: PayloadAction<{ post: CommunityPost; liked: boolean }>) {
            if (!matchesCommunityPost(state, post)) return;
            const index = state.local.likes.indexOf(post.id);
            if (liked && index === -1) state.local.likes.push(post.id);
            if (!liked && index !== -1) state.local.likes.splice(index, 1);
        },
        pollVoted(state, { payload: { pollId, optionId } }: PayloadAction<{ pollId: string; optionId: string }>) {
            if (state.local.votes[pollId] || !state.polls.some(poll => poll.id === pollId && poll.options.some(option => option.id === optionId))) return;
            state.local.votes[pollId] = optionId;
        },
        persistenceChanged(state, { payload }: PayloadAction<Pick<CommunityState, 'local' | 'persistence' | 'warning'>>) {
            state.local = payload.local;
            state.persistence = payload.persistence;
            state.warning = payload.warning;
        },
    },
});

export const { postPublished, commentAdded, commentRemoved, membershipSet, likeSet, pollVoted, persistenceChanged } = communitySlice.actions;
export type CommunityMutation = ReturnType<typeof postPublished | typeof commentAdded | typeof commentRemoved | typeof membershipSet | typeof likeSet | typeof pollVoted>;
export default communitySlice.reducer;
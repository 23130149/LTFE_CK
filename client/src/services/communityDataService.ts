import type { CommunityData } from '../types/community.ts';
import { isCommunityTopic } from './communityStorage.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasStrings(value: Record<string, unknown>, keys: string[]) {
    return keys.every(key => typeof value[key] === 'string');
}

function isCount(value: unknown) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function normalizeCommunityData(value: unknown): CommunityData {
    if (isRecord(value)
        && Array.isArray(value.posts) && value.posts.every((post: unknown) => isRecord(post)
            && hasStrings(post, ['id', 'title', 'content', 'author', 'publishedAt'])
            && isCommunityTopic(post.topicId) && isCount(post.demoLikes)
            && (post.image === undefined || (isRecord(post.image) && hasStrings(post.image, ['src', 'alt']))))
        && Array.isArray(value.comments) && value.comments.every((comment: unknown) => isRecord(comment)
            && hasStrings(comment, ['id', 'postId', 'author', 'content', 'createdAt']))
        && Array.isArray(value.polls) && value.polls.every((poll: unknown) => isRecord(poll)
            && hasStrings(poll, ['id', 'question']) && Array.isArray(poll.options)
            && poll.options.every((option: unknown) => isRecord(option)
                && hasStrings(option, ['id', 'label']) && isCount(option.demoVotes)))) {
        return { posts: value.posts, comments: value.comments, polls: value.polls };
    }
    throw new Error('Dữ liệu cộng đồng không hợp lệ.');
}

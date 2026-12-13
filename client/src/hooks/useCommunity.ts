import { createContext, useContext } from 'react';
import type { CommunityBrowserState, CommunityComment, CommunityPost, CommunityPostInput } from '../types/community.ts';

export interface CommunityContextValue {
    state: CommunityBrowserState;
    posts: readonly CommunityPost[];
    comments: readonly CommunityComment[];
    warning: string;
    toggleMembership: (id: string) => Promise<void>;
    toggleLike: (id: string) => Promise<void>;
    vote: (pollId: string, optionId: string) => Promise<boolean>;
    publish: (input: CommunityPostInput) => Promise<{ error: string; persisted: boolean; id?: string }>;
    comment: (postId: string, author: string, content: string) => Promise<string>;
    removeComment: (id: string) => Promise<void>;
}

export const CommunityContext = createContext<CommunityContextValue | null>(null);

export function useCommunity(): CommunityContextValue {
    const value = useContext(CommunityContext);
    if (!value) throw new Error('Missing Community provider');
    return value;
}

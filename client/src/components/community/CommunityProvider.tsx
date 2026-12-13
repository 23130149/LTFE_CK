import type { ReactNode } from 'react';
import { CommunityContext } from '../../hooks/useCommunity.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityComments, selectCommunityLocalState, selectCommunityPosts, selectCommunityWarning } from '../../store/communitySelectors.ts';
import { commentOnCommunityPost, publishCommunityPost, removeCommunityComment, setCommunityLike, setCommunityMembership, voteInCommunityPoll } from '../../store/communityActions.ts';
import '../../styles/community.css';

export default function CommunityProvider({ children }: { children: ReactNode }) {
    const dispatch = useAppDispatch();
    const state = useAppSelector(selectCommunityLocalState);
    const posts = useAppSelector(selectCommunityPosts);
    const comments = useAppSelector(selectCommunityComments);
    const warning = useAppSelector(selectCommunityWarning);
    return <CommunityContext.Provider value={{
        state, posts, comments, warning,
        publish: input => dispatch(publishCommunityPost(input)),
        toggleMembership: id => dispatch(setCommunityMembership(id, !state.memberships.includes(id))),
        toggleLike: id => dispatch(setCommunityLike(id, !state.likes.includes(id))),
        vote: (pollId, optionId) => dispatch(voteInCommunityPoll(pollId, optionId)),
        comment: (postId, author, content) => dispatch(commentOnCommunityPost(postId, author, content)),
        removeComment: async id => { await dispatch(removeCommunityComment(id)); },
    }}>{children}</CommunityContext.Provider>;
}

import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { CommunityDetailState } from '../../types/community.ts';

export function useCommunityPostNavigation(visibleCount: number) {
    const { search, hash } = useLocation();
    const navigate = useNavigate();

    return (event: MouseEvent<HTMLAnchorElement>, path: string) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        if (event.currentTarget.target && event.currentTarget.target !== '_self') return;
        event.preventDefault();
        void navigate(path, {
            state: { communityFeed: { search, hash, state: { visibleCount, scrollY: window.scrollY } } } satisfies CommunityDetailState,
        });
    };
}

import { communityStorageKey, communityStorageLimit, parseCommunityState, writeCommunityState } from '../services/communityStorage.ts';
import type { CommunityBrowserState } from '../types/community.ts';
import communityReducer, { commentRemoved, likeSet, matchesCommunityPost, membershipSet, persistenceChanged } from './slice/CommunitySlice.ts';
import type { CommunityMutation, CommunityState } from './slice/CommunitySlice.ts';

const sessionOnly = 'Thay đổi chỉ được giữ trong phiên hiện tại.';
const unavailable = 'Không thể lưu thay đổi trên trình duyệt này.';
const lockUnavailable = 'Không thể lưu đồng bộ tại địa chỉ này.';
const protectedStorage = 'Không thể sử dụng dữ liệu đã lưu. Dữ liệu hiện có được giữ nguyên.';
const reconciliationWarning = 'Một số thay đổi trong phiên không thể áp dụng vào dữ liệu mới nhất.';
const lockName = communityStorageKey;
const lockWaitMs = 5000;

const initial = communityReducer(undefined, { type: '@@community/initial' });
let confirmed = { raw: null as string | null, local: initial.local };
let pending: CommunityMutation[] = [];
let reconciliationFailed = false;
let pageActive = true;
const lockRequests = new Set<AbortController>();

type Persistence = CommunityState['persistence'];
type ReadResult = { persistence: Persistence; reason: string };
type MutationResult = { status: 'saved' | 'session' | 'rejected'; changed: boolean };
type CommunityPersistenceStore = {
    getState: () => { community: CommunityState };
    dispatch: (action: ReturnType<typeof persistenceChanged>) => unknown;
};

function canLock() {
    return typeof navigator.locks?.request === 'function';
}

function readLatest(): ReadResult {
    let raw: string | null;
    try {
        raw = localStorage.getItem(communityStorageKey);
    } catch {
        return { persistence: 'unavailable', reason: unavailable };
    }
    if (raw !== confirmed.raw) {
        if (raw === null) {
            confirmed = { raw, local: initial.local };
        } else {
            try {
                const local = raw.length <= communityStorageLimit ? parseCommunityState(JSON.parse(raw)) : null;
                if (!local) return { persistence: 'protected', reason: protectedStorage };
                confirmed = { raw, local };
            } catch {
                return { persistence: 'protected', reason: protectedStorage };
            }
        }
    }
    return { persistence: 'ready', reason: '' };
}

export function readInitialCommunityState(): CommunityState {
    const { persistence, reason } = readLatest();
    if (persistence !== 'ready') return { ...initial, local: confirmed.local, persistence, warning: `${reason} ${sessionOnly}` };
    if (!canLock()) return { ...initial, local: confirmed.local, persistence: 'unavailable', warning: `${lockUnavailable} ${sessionOnly}` };
    return { ...initial, local: confirmed.local };
}

function isAlreadyApplied(state: CommunityState, mutation: CommunityMutation) {
    if (membershipSet.match(mutation)) {
        const { id, joined } = mutation.payload;
        return state.topics.some(topic => topic.id === id) && state.local.memberships.includes(id) === joined;
    }
    if (likeSet.match(mutation)) {
        const { post, liked } = mutation.payload;
        return matchesCommunityPost(state, post) && state.local.likes.includes(post.id) === liked;
    }
    if (commentRemoved.match(mutation)) {
        return !state.local.comments.some(comment => comment.id === mutation.payload.id);
    }
    return false;
}

function synchronize(store: CommunityPersistenceStore, locked: boolean, mutation?: CommunityMutation): MutationResult {
    const read = readLatest();
    const current = store.getState().community;
    let local: CommunityBrowserState = confirmed.local;
    const accepted: CommunityMutation[] = [];
    let acceptedCurrent = false;
    let changedCurrent = false;
    if (mutation) reconciliationFailed = false;

    for (const operation of mutation ? [...pending, mutation] : pending) {
        const state = { ...current, local };
        const next = communityReducer(state, operation).local;
        const changed = next !== local;
        const applied = changed || isAlreadyApplied(state, operation);
        if (changed) {
            local = next;
            accepted.push(operation);
        }
        if (operation === mutation) {
            acceptedCurrent = Boolean(applied);
            changedCurrent = changed;
        } else if (!applied) {
            reconciliationFailed = true;
        }
    }

    let { persistence, reason } = read;
    if (persistence === 'ready' && locked && local !== confirmed.local) {
        const written = writeCommunityState(local, confirmed);
        if (written) {
            confirmed = written;
            local = written.local;
        } else {
            persistence = 'unavailable';
            reason = unavailable;
        }
    } else if (persistence === 'ready' && (!canLock() || (!locked && accepted.length > 0))) {
        persistence = 'unavailable';
        reason = lockUnavailable;
    }
    pending = persistence === 'ready' ? [] : accepted;
    const warning = [
        persistence === 'ready' ? '' : `${reason} ${sessionOnly}`,
        reconciliationFailed ? reconciliationWarning : '',
    ].filter(Boolean).join(' ');
    if (local !== current.local || persistence !== current.persistence || warning !== current.warning) {
        store.dispatch(persistenceChanged({ local, persistence, warning }));
    }
    return { status: !acceptedCurrent ? 'rejected' : persistence === 'ready' ? 'saved' : 'session', changed: changedCurrent };
}

async function runWithLock(store: CommunityPersistenceStore, mutation?: CommunityMutation): Promise<MutationResult> {
    const interrupted: MutationResult = { status: 'rejected', changed: false };
    if (!pageActive) return interrupted;
    if (!canLock()) return synchronize(store, false, mutation);

    const controller = new AbortController();
    lockRequests.add(controller);
    const timeout = window.setTimeout(() => controller.abort(), lockWaitMs);
    let started = false;
    try {
        return await navigator.locks.request(lockName, { signal: controller.signal }, () => {
            started = true;
            return synchronize(store, true, mutation);
        });
    } catch (error) {
        // The fallback is read-only with respect to persistent storage.
        if (started) throw error;
        return pageActive ? synchronize(store, false, mutation) : interrupted;
    } finally {
        window.clearTimeout(timeout);
        lockRequests.delete(controller);
    }
}

export function commitCommunityMutation(store: CommunityPersistenceStore, mutation: CommunityMutation) {
    return runWithLock(store, mutation);
}

export function subscribeCommunityPersistence(store: CommunityPersistenceStore) {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let retrying = false;
    function abortRequests() {
        for (const request of lockRequests) request.abort();
    }
    function sync() {
        if (!pageActive) return;
        if (!pending.length || !canLock()) {
            synchronize(store, false);
        } else if (!retrying) {
            retrying = true;
            void runWithLock(store).finally(() => { retrying = false; });
        }
    }
    window.addEventListener('storage', event => {
        if (event.key !== communityStorageKey && event.key !== null) return;
        try {
            if (event.storageArea !== window.localStorage) return;
        } catch { return; }
        sync();
    }, options);
    window.addEventListener('focus', sync, options);
    window.addEventListener('pagehide', () => { pageActive = false; abortRequests(); }, options);
    window.addEventListener('pageshow', () => { pageActive = true; sync(); }, options);

    function dispose() {
        listeners.abort();
        pageActive = false;
        abortRequests();
    }
    import.meta.hot?.dispose(dispose);
    return dispose;
}

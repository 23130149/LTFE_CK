import { communityStorageKey, parseCommunityState, writeCommunityState } from '../services/communityStorage.ts';
import communityReducer, { persistenceChanged } from './slice/CommunitySlice.ts';
import type { CommunityState } from './slice/CommunitySlice.ts';

const sessionOnly = 'Thay đổi mới chỉ được giữ trong phiên này.';
const unavailableWarning = `Không thể lưu thay đổi trong trình duyệt. ${sessionOnly}`;

export function readInitialCommunityState(): CommunityState {
    const initial = communityReducer(undefined, { type: '@@community/initial' });
    const protect = (reason: string): CommunityState => ({
        ...initial,
        persistence: 'protected',
        warning: `${reason} Mục lưu trữ được giữ nguyên. ${sessionOnly}`,
    });

    let raw: string | null;
    try {
        raw = localStorage.getItem(communityStorageKey);
    } catch {
        return protect('Không thể đọc dữ liệu đã lưu trong trình duyệt.');
    }
    if (raw === null) return initial;
    if (raw === '') return protect('Mục lưu trữ Cộng đồng chứa chuỗi rỗng.');
    if (raw.length > 400_000) return protect('Dữ liệu đã lưu vượt giới hạn đọc của bản demo.');

    let value: unknown;
    try {
        value = JSON.parse(raw);
    } catch {
        return protect('Dữ liệu đã lưu không phải JSON hợp lệ.');
    }
    if (value === null) return protect('Mục lưu trữ chứa JSON null.');
    if (typeof value === 'object' && 'version' in value && typeof value.version === 'number'
        && value.version !== initial.local.version) {
        return protect('Phiên bản dữ liệu đã lưu chưa được hỗ trợ.');
    }
    const local = parseCommunityState(value);
    return local ? { ...initial, local } : protect('Dữ liệu đã lưu không đúng cấu trúc Cộng đồng.');
}

interface CommunityPersistenceStore {
    getState: () => { community: CommunityState };
    dispatch: (action: ReturnType<typeof persistenceChanged>) => unknown;
    subscribe: (listener: () => void) => () => void;
}

export function subscribeCommunityPersistence(store: CommunityPersistenceStore) {
    let previous = store.getState().community.local;
    return store.subscribe(() => {
        const current = store.getState().community;
        if (current.local === previous) return;
        previous = current.local;
        if (current.persistence === 'protected') return;
        const persisted = writeCommunityState(current.local);
        const persistence = persisted ? 'ready' : 'unavailable';
        const warning = persisted ? '' : unavailableWarning;
        if (current.persistence !== persistence || current.warning !== warning) {
            store.dispatch(persistenceChanged({ persistence, warning }));
        }
    });
}

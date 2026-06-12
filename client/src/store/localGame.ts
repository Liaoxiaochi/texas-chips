// 本地「记分」模式：单设备，引擎直接跑在浏览器里，当前设备替「轮到的玩家」操作。
import { create } from 'zustand';
import {
    type GameState,
    type Settings,
    type ActionType,
    createInitialState,
    makePlayer,
    addPlayer,
    removePlayer,
    setChips,
    renamePlayer,
    setSittingOut,
    updateSettings,
    startHand,
    act,
    advanceRound,
    forceShowdown,
    awardPots,
} from '@shared/pokerEngine';
import { DEFAULT_SETTINGS, type Controller } from '../lib/controller';

function newId(): string {
    const c: any = globalThis.crypto;
    if (c?.randomUUID) {
        try {
            return c.randomUUID();
        } catch {
            /* ignore */
        }
    }
    return 'p_' + Math.random().toString(36).slice(2, 10);
}

interface LocalStore {
    settings: Settings;
    state: GameState;
    initGame: (names: string[], settings: Settings) => void;
    startHand: () => void;
    act: (type: ActionType, amount?: number) => void;
    next: () => void;
    showdown: () => void;
    award: (winnersPerPot: string[][]) => void;
    setChips: (id: string, chips: number) => void;
    rename: (id: string, name: string) => void;
    addPlayer: (name: string) => void;
    removePlayer: (id: string) => void;
    sitOut: (id: string, value: boolean) => void;
    updateSettings: (settings: Settings) => void;
}

export const useLocal = create<LocalStore>((set, get) => ({
    settings: DEFAULT_SETTINGS,
    state: createInitialState(DEFAULT_SETTINGS),

    initGame: (names, settings) => {
        let st = createInitialState(settings);
        for (const n of names) {
            st = addPlayer(st, makePlayer(newId(), n.trim().slice(0, 12) || '玩家', settings.startingChips));
        }
        set({ settings, state: st });
    },

    startHand: () => set((s) => ({ state: startHand(s.state) })),
    act: (type, amount) =>
        set((s) => {
            const active = s.state.players[s.state.activeIndex];
            return active ? { state: act(s.state, active.id, type, amount ?? 0) } : {};
        }),
    next: () => set((s) => ({ state: advanceRound(s.state) })),
    showdown: () => set((s) => ({ state: forceShowdown(s.state) })),
    award: (w) => set((s) => ({ state: awardPots(s.state, w) })),
    setChips: (id, chips) => set((s) => ({ state: setChips(s.state, id, chips) })),
    rename: (id, name) => set((s) => ({ state: renamePlayer(s.state, id, name) })),
    addPlayer: (name) =>
        set((s) => ({
            state: addPlayer(s.state, makePlayer(newId(), name, s.settings.startingChips)),
        })),
    removePlayer: (id) => set((s) => ({ state: removePlayer(s.state, id) })),
    sitOut: (id, value) => set((s) => ({ state: setSittingOut(s.state, id, value) })),
    updateSettings: (settings) =>
        set((s) => ({ settings, state: updateSettings(s.state, settings) })),
}));

export function useLocalController(): Controller {
    const s = useLocal();
    return {
        mode: 'local',
        state: s.state,
        settings: s.settings,
        hostId: 'local',
        meId: null,
        connected: true,
        startHand: s.startHand,
        act: s.act,
        next: s.next,
        showdown: s.showdown,
        award: s.award,
        setChips: s.setChips,
        rename: s.rename,
        addPlayer: s.addPlayer,
        removePlayer: s.removePlayer,
        sitOut: s.sitOut,
        updateSettings: s.updateSettings,
        leave: () => { },
    };
}

// 在线模式：通过 Socket.io 与服务端通信，服务端为权威，客户端只发操作、渲染广播的状态。
import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import { type GameState, type Settings, createInitialState } from '@shared/pokerEngine';
import { DEFAULT_SETTINGS, type Controller } from './controller';
import { getPlayerId, saveLastRoom, clearLastRoom } from './id';

let socket: Socket | null = null;

interface OnlineStore {
    connected: boolean;
    joined: boolean;
    code: string;
    hostId: string;
    settings: Settings;
    state: GameState;
    error: string;
    ensureSocket: () => Socket;
    create: (name: string, settings: Settings) => Promise<boolean>;
    join: (code: string, name: string) => Promise<boolean>;
    leave: () => void;
    emit: (event: string, payload?: any) => void;
}

export const useOnline = create<OnlineStore>((set, get) => ({
    connected: false,
    joined: false,
    code: '',
    hostId: '',
    settings: DEFAULT_SETTINGS,
    state: createInitialState(DEFAULT_SETTINGS),
    error: '',

    ensureSocket: () => {
        if (!socket) {
            socket = io({ autoConnect: true, transports: ['websocket', 'polling'] });
            socket.on('connect', () => set({ connected: true }));
            socket.on('disconnect', () => set({ connected: false }));
            socket.on('room:state', (p: any) =>
                set({
                    state: p.state,
                    settings: p.settings,
                    hostId: p.hostId,
                    code: p.code,
                    joined: true,
                    error: '',
                })
            );
        }
        return socket;
    },

    create: (name, settings) =>
        new Promise((resolve) => {
            const s = get().ensureSocket();
            s.emit('room:create', { name, playerId: getPlayerId(), settings }, (res: any) => {
                if (res?.ok) {
                    saveLastRoom(res.code);
                    resolve(true);
                } else {
                    set({ error: res?.error || '创建失败' });
                    resolve(false);
                }
            });
        }),

    join: (code, name) =>
        new Promise((resolve) => {
            const s = get().ensureSocket();
            s.emit('room:join', { code: code.trim(), name, playerId: getPlayerId() }, (res: any) => {
                if (res?.ok) {
                    saveLastRoom(res.code);
                    resolve(true);
                } else {
                    set({ error: res?.error || '加入失败' });
                    resolve(false);
                }
            });
        }),

    leave: () => {
        socket?.emit('room:leave');
        clearLastRoom();
        set({ joined: false, code: '', hostId: '', state: createInitialState(get().settings) });
    },

    emit: (event, payload) => socket?.emit(event, payload),
}));

export function useOnlineController(): Controller {
    const s = useOnline();
    const meId = getPlayerId();
    return {
        mode: 'online',
        state: s.state,
        settings: s.settings,
        hostId: s.hostId,
        meId,
        roomCode: s.code,
        connected: s.connected,
        startHand: () => s.emit('game:start'),
        act: (type, amount) => s.emit('game:action', { type, amount }),
        next: () => s.emit('game:next'),
        showdown: () => s.emit('game:showdown'),
        award: (w) => s.emit('game:award', { winnersPerPot: w }),
        setChips: (id, chips) => s.emit('player:setChips', { id, chips }),
        rename: (id, name) => s.emit('player:rename', { id, name }),
        addPlayer: () => {
            /* 在线模式：好友通过房间号自行加入 */
        },
        removePlayer: (id) => s.emit('player:remove', { id }),
        sitOut: (id, value) => s.emit('player:sitOut', { id, value }),
        updateSettings: (settings) => s.emit('settings:update', { settings }),
        leave: s.leave,
    };
}

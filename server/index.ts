import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import { customAlphabet } from 'nanoid';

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
    setConnected,
    updateSettings,
    startHand,
    act,
    advanceRound,
    forceShowdown,
    awardPots,
} from '../shared/pokerEngine';

// 开发模式(tsx/ESM)用 import.meta.url 求目录；打包成 CJS 后回退到 cwd（便携版以 PUBLIC_DIR 指定前端目录）
const __dirname = (() => {
    try {
        return path.dirname(fileURLToPath(import.meta.url));
    } catch {
        return process.cwd();
    }
})();
const PORT = Number(process.env.PORT) || 3001;
const ROOM_TTL_MS = 1000 * 60 * 30; // 房间在全员离线 30 分钟后回收

const genCode = customAlphabet('0123456789', 4);

interface Room {
    code: string;
    hostId: string;
    settings: Settings;
    state: GameState;
    sockets: Map<string, string>; // playerId -> socketId
    cleanupTimer?: NodeJS.Timeout;
}

const rooms = new Map<string, Room>();

function createRoomCode(): string {
    let code = genCode();
    let guard = 0;
    while (rooms.has(code) && guard++ < 50) code = genCode();
    return code;
}

function broadcast(room: Room) {
    io.to(room.code).emit('room:state', {
        code: room.code,
        hostId: room.hostId,
        settings: room.settings,
        state: room.state,
    });
}

function scheduleCleanup(room: Room) {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => {
        const anyConnected = room.state.players.some((p) => p.connected);
        if (!anyConnected) rooms.delete(room.code);
    }, ROOM_TTL_MS);
}

// ---------- Express + Socket.io ----------

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: { origin: '*' },
});

// 生产环境：托管已构建的前端
// 便携版通过 PUBLIC_DIR 指定前端目录；否则用源码结构里的 client/dist
const clientDist = process.env.PUBLIC_DIR
    ? path.resolve(process.env.PUBLIC_DIR)
    : path.resolve(__dirname, '../client/dist');

function getLanIps(): string[] {
    const nets = os.networkInterfaces();
    const lan: string[] = [];
    for (const name of Object.keys(nets)) {
        for (const net of nets[name] || []) {
            if (net.family === 'IPv4' && !net.internal) lan.push(net.address);
        }
    }
    return lan;
}

// 供前端获取「手机可访问」的局域网地址，避免二维码里出现 localhost
app.get('/api/server-info', (_req, res) => {
    res.json({ lan: getLanIps(), port: PORT });
});

app.use(express.static(clientDist));
app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'), (err) => {
        if (err) res.status(200).send('开发模式：请通过 Vite (http://<本机IP>:5173) 访问');
    });
});

function requireRoom(socket: Socket): Room | null {
    const code = socket.data.roomCode as string | undefined;
    if (!code) return null;
    return rooms.get(code) ?? null;
}

function isHost(socket: Socket, room: Room): boolean {
    return socket.data.playerId === room.hostId;
}

function isActivePlayer(socket: Socket, room: Room): boolean {
    const active = room.state.players[room.state.activeIndex];
    return !!active && active.id === socket.data.playerId;
}

type Ack = (res: { ok: boolean; code?: string; error?: string }) => void;

io.on('connection', (socket) => {
    socket.on(
        'room:create',
        (
            payload: { name: string; playerId: string; settings: Settings },
            ack?: Ack
        ) => {
            const { name, playerId, settings } = payload || ({} as any);
            if (!playerId || !name?.trim()) {
                ack?.({ ok: false, error: '缺少昵称' });
                return;
            }
            const code = createRoomCode();
            const safeSettings: Settings = {
                startingChips: clampInt(settings?.startingChips, 1, 10_000_000, 1000),
                smallBlind: clampInt(settings?.smallBlind, 0, 1_000_000, 5),
                bigBlind: clampInt(settings?.bigBlind, 0, 1_000_000, 10),
            };
            const room: Room = {
                code,
                hostId: playerId,
                settings: safeSettings,
                state: createInitialState(safeSettings),
                sockets: new Map(),
            };
            room.state = addPlayer(
                room.state,
                makePlayer(playerId, name.trim().slice(0, 12), safeSettings.startingChips)
            );
            rooms.set(code, room);
            joinSocketToRoom(socket, room, playerId);
            ack?.({ ok: true, code });
            broadcast(room);
        }
    );

    socket.on(
        'room:join',
        (payload: { code: string; name: string; playerId: string }, ack?: Ack) => {
            const code = (payload?.code || '').trim();
            const room = rooms.get(code);
            if (!room) {
                ack?.({ ok: false, error: '房间不存在' });
                return;
            }
            const { name, playerId } = payload;
            if (!playerId) {
                ack?.({ ok: false, error: '缺少身份标识' });
                return;
            }

            const existing = room.state.players.find((p) => p.id === playerId);
            if (existing) {
                // 断线重连：恢复座位
                room.state = setConnected(room.state, playerId, true);
                if (name?.trim()) room.state = renamePlayer(room.state, playerId, name);
            } else {
                if (room.state.players.length >= 10) {
                    ack?.({ ok: false, error: '房间已满（最多 10 人）' });
                    return;
                }
                room.state = addPlayer(
                    room.state,
                    makePlayer(
                        playerId,
                        (name?.trim() || '玩家').slice(0, 12),
                        room.settings.startingChips
                    )
                );
            }
            joinSocketToRoom(socket, room, playerId);
            ack?.({ ok: true, code });
            broadcast(room);
        }
    );

    // ---------- 游戏操作 ----------

    socket.on('game:start', () => withHost(socket, (room) => {
        room.state = startHand(room.state);
        broadcast(room);
    }));

    socket.on('game:action', (payload: { type: ActionType; amount?: number }) =>
        withRoom(socket, (room) => {
            // 只有当前行动玩家或房主可以操作
            if (!isActivePlayer(socket, room) && !isHost(socket, room)) return;
            const active = room.state.players[room.state.activeIndex];
            if (!active) return;
            room.state = act(room.state, active.id, payload.type, payload.amount ?? 0);
            broadcast(room);
        })
    );

    socket.on('game:next', () => withHost(socket, (room) => {
        room.state = advanceRound(room.state);
        broadcast(room);
    }));

    socket.on('game:showdown', () => withHost(socket, (room) => {
        room.state = forceShowdown(room.state);
        broadcast(room);
    }));

    socket.on('game:award', (payload: { winnersPerPot: string[][] }) =>
        withHost(socket, (room) => {
            room.state = awardPots(room.state, payload?.winnersPerPot || []);
            broadcast(room);
        })
    );

    // ---------- 玩家 / 设置管理 ----------

    socket.on('player:setChips', (p: { id: string; chips: number }) =>
        withHost(socket, (room) => {
            room.state = setChips(room.state, p.id, p.chips);
            broadcast(room);
        })
    );

    socket.on('player:rename', (p: { id: string; name: string }) =>
        withRoom(socket, (room) => {
            if (socket.data.playerId !== p.id && !isHost(socket, room)) return;
            room.state = renamePlayer(room.state, p.id, p.name);
            broadcast(room);
        })
    );

    socket.on('player:remove', (p: { id: string }) =>
        withHost(socket, (room) => {
            room.state = removePlayer(room.state, p.id);
            room.sockets.delete(p.id);
            if (room.hostId === p.id) reassignHost(room);
            broadcast(room);
        })
    );

    socket.on('player:sitOut', (p: { id: string; value: boolean }) =>
        withRoom(socket, (room) => {
            if (socket.data.playerId !== p.id && !isHost(socket, room)) return;
            room.state = setSittingOut(room.state, p.id, p.value);
            broadcast(room);
        })
    );

    socket.on('settings:update', (p: { settings: Settings }) =>
        withHost(socket, (room) => {
            room.settings = {
                startingChips: clampInt(p.settings?.startingChips, 1, 10_000_000, room.settings.startingChips),
                smallBlind: clampInt(p.settings?.smallBlind, 0, 1_000_000, room.settings.smallBlind),
                bigBlind: clampInt(p.settings?.bigBlind, 0, 1_000_000, room.settings.bigBlind),
            };
            room.state = updateSettings(room.state, room.settings);
            broadcast(room);
        })
    );

    socket.on('room:leave', () => handleLeave(socket));

    socket.on('disconnect', () => handleLeave(socket, true));
});

function joinSocketToRoom(socket: Socket, room: Room, playerId: string) {
    socket.data.roomCode = room.code;
    socket.data.playerId = playerId;
    room.sockets.set(playerId, socket.id);
    socket.join(room.code);
    if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = undefined;
    }
}

function withRoom(socket: Socket, fn: (room: Room) => void) {
    const room = requireRoom(socket);
    if (room) fn(room);
}

function withHost(socket: Socket, fn: (room: Room) => void) {
    const room = requireRoom(socket);
    if (room && isHost(socket, room)) fn(room);
}

function reassignHost(room: Room) {
    const next = room.state.players.find((p) => p.connected) || room.state.players[0];
    if (next) room.hostId = next.id;
}

function handleLeave(socket: Socket, disconnected = false) {
    const room = requireRoom(socket);
    if (!room) return;
    const playerId = socket.data.playerId as string;
    if (room.sockets.get(playerId) === socket.id) {
        room.sockets.delete(playerId);
    }

    if (disconnected) {
        // 断线：保留座位与筹码，仅标记离线，便于重连
        room.state = setConnected(room.state, playerId, false);
    } else {
        // 主动离开：空闲时移除座位，牌局中仅标记离线
        if (room.state.stage === 'idle') {
            room.state = removePlayer(room.state, playerId);
        } else {
            room.state = setConnected(room.state, playerId, false);
        }
    }

    if (room.hostId === playerId) reassignHost(room);

    const anyConnected = room.state.players.some((p) => p.connected);
    if (!anyConnected) scheduleCleanup(room);

    socket.leave(room.code);
    socket.data.roomCode = undefined;
    if (rooms.has(room.code)) broadcast(room);
}

function clampInt(v: any, min: number, max: number, fallback: number): number {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

// ---------- 启动 ----------

httpServer.listen(PORT, '0.0.0.0', () => {
    const lan = getLanIps();
    console.log('\n  🃏 德州筹码服务已启动\n');
    console.log(`  后端 Socket 端口: ${PORT}`);
    if (process.env.NODE_ENV === 'production') {
        console.log(`  本机访问:   http://localhost:${PORT}`);
        lan.forEach((ip) => console.log(`  手机访问:   http://${ip}:${PORT}`));
    } else {
        console.log('  开发模式请用 Vite 地址访问（见 client 输出，端口 5173）：');
        lan.forEach((ip) => console.log(`  手机访问:   http://${ip}:5173`));
    }
    console.log('');
});

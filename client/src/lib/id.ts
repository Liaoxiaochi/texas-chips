// 免登录身份：在本机 localStorage 生成并保存一个稳定的 playerId，用于断线重连认领座位。
// 注意：手机通过局域网 http(非 https) 访问时 crypto.randomUUID 不可用（需安全上下文），
// 这里用 getRandomValues 做兼容回退。

function uuid(): string {
    const c: any = globalThis.crypto;
    if (c?.randomUUID) {
        try {
            return c.randomUUID();
        } catch {
            /* fall through */
        }
    }
    const bytes = new Uint8Array(16);
    if (c?.getRandomValues) c.getRandomValues(bytes);
    else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return (
        hex.slice(0, 4).join('') +
        '-' +
        hex.slice(4, 6).join('') +
        '-' +
        hex.slice(6, 8).join('') +
        '-' +
        hex.slice(8, 10).join('') +
        '-' +
        hex.slice(10, 16).join('')
    );
}

const ID_KEY = 'tx_player_id';
const NAME_KEY = 'tx_name';
const ROOM_KEY = 'tx_last_room';

export function getPlayerId(): string {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
        id = uuid();
        localStorage.setItem(ID_KEY, id);
    }
    return id;
}

export const getSavedName = () => localStorage.getItem(NAME_KEY) || '';
export const saveName = (n: string) => localStorage.setItem(NAME_KEY, n.trim().slice(0, 12));

export const getLastRoom = () => localStorage.getItem(ROOM_KEY) || '';
export const saveLastRoom = (c: string) => localStorage.setItem(ROOM_KEY, c);
export const clearLastRoom = () => localStorage.removeItem(ROOM_KEY);

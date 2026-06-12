// 统一的「控制器」抽象：本地记分模式与在线模式都实现这个接口，
// 这样牌桌 UI（Table）只依赖 Controller，无需关心数据来自本地引擎还是服务器。
import type { GameState, Settings, ActionType } from '@shared/pokerEngine';

export interface Controller {
    mode: 'local' | 'online';
    state: GameState;
    settings: Settings;
    hostId: string;
    /** 本机对应的玩家 id；本地模式为 null（代表当前设备替「轮到的人」操作） */
    meId: string | null;
    roomCode?: string;
    connected?: boolean;

    startHand(): void;
    act(type: ActionType, amount?: number): void;
    next(): void;
    showdown(): void;
    award(winnersPerPot: string[][]): void;

    setChips(id: string, chips: number): void;
    rename(id: string, name: string): void;
    addPlayer(name: string, chips?: number): void;
    removePlayer(id: string): void;
    sitOut(id: string, value: boolean): void;
    updateSettings(settings: Settings): void;
    leave(): void;
}

export const DEFAULT_SETTINGS: Settings = {
    startingChips: 1000,
    smallBlind: 5,
    bigBlind: 10,
};

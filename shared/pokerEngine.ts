// 德州扑克筹码引擎（纯逻辑，无任何 UI / 网络依赖）
// 客户端「记分」模式与服务端「在线」模式共用这一份逻辑。
//
// 设计要点：
// - 不发牌、不判牌型（玩家用实体扑克牌），本引擎只负责「筹码 / 下注 / 底池 / 边池 / 结算」。
// - 所有函数都是纯函数：传入旧 state，返回新 state（用 structuredClone 深拷贝，避免误改）。

export type Stage = 'idle' | 'betting' | 'showdown';

export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin';

export interface Player {
    id: string;
    name: string;
    chips: number; // 手上剩余筹码（不含已下注的）
    bet: number; // 本轮已下注
    totalBet: number; // 本手牌累计已下注（用于计算边池）
    folded: boolean;
    allIn: boolean;
    hasActed: boolean; // 本轮是否已行动
    sittingOut: boolean; // 暂离 / 观战
    connected: boolean; // 在线模式：是否在线
}

export interface Pot {
    amount: number;
    eligibleIds: string[]; // 有资格赢得该池的玩家
}

export interface Settings {
    startingChips: number;
    smallBlind: number;
    bigBlind: number;
}

export interface GameState {
    players: Player[];
    dealerIndex: number; // 庄家(D)座位下标，-1 表示尚未开局
    activeIndex: number; // 当前该谁行动
    stage: Stage;
    roundIndex: number; // 0 翻牌前 / 1 翻牌 / 2 转牌 / 3 河牌
    currentBet: number; // 本轮需要跟到的最高注
    minRaise: number; // 最小加注增量
    smallBlind: number;
    bigBlind: number;
    pots: Pot[]; // 进入摊牌时计算
    roundComplete: boolean; // 本轮下注是否已结束（等待发下一轮 / 摊牌）
    handNumber: number;
    lastActionText: string;
}

export const ROUND_NAMES = ['翻牌前', '翻牌', '转牌', '河牌'];

const clone = <T>(v: T): T =>
    typeof structuredClone === 'function'
        ? structuredClone(v)
        : JSON.parse(JSON.stringify(v));

export function createInitialState(settings: Settings): GameState {
    return {
        players: [],
        dealerIndex: -1,
        activeIndex: -1,
        stage: 'idle',
        roundIndex: 0,
        currentBet: 0,
        minRaise: settings.bigBlind,
        smallBlind: settings.smallBlind,
        bigBlind: settings.bigBlind,
        pots: [],
        roundComplete: false,
        handNumber: 0,
        lastActionText: '',
    };
}

export function makePlayer(
    id: string,
    name: string,
    chips: number,
    connected = true
): Player {
    return {
        id,
        name,
        chips,
        bet: 0,
        totalBet: 0,
        folded: false,
        allIn: false,
        hasActed: false,
        sittingOut: false,
        connected,
    };
}

// ---------- 座位 / 玩家管理 ----------

export function addPlayer(state: GameState, player: Player): GameState {
    const s = clone(state);
    if (s.players.length >= 10) return s; // 最多 10 人
    if (s.players.some((p) => p.id === player.id)) return s;
    // 牌局进行中加入的玩家，本手牌先弃牌观战，下一手再参与
    if (s.stage !== 'idle') {
        player.folded = true;
        player.sittingOut = false;
    }
    s.players.push(player);
    return s;
}

export function removePlayer(state: GameState, id: string): GameState {
    const s = clone(state);
    const idx = s.players.findIndex((p) => p.id === id);
    if (idx === -1) return s;
    s.players.splice(idx, 1);
    if (s.players.length === 0) {
        s.dealerIndex = -1;
        s.stage = 'idle';
    } else if (s.dealerIndex >= s.players.length) {
        s.dealerIndex = s.players.length - 1;
    }
    return s;
}

export function setChips(state: GameState, id: string, chips: number): GameState {
    const s = clone(state);
    const p = s.players.find((x) => x.id === id);
    if (p) p.chips = Math.max(0, Math.round(chips));
    return s;
}

export function renamePlayer(state: GameState, id: string, name: string): GameState {
    const s = clone(state);
    const p = s.players.find((x) => x.id === id);
    if (p && name.trim()) p.name = name.trim().slice(0, 12);
    return s;
}

export function setSittingOut(state: GameState, id: string, value: boolean): GameState {
    const s = clone(state);
    const p = s.players.find((x) => x.id === id);
    if (p) p.sittingOut = value;
    return s;
}

export function setConnected(state: GameState, id: string, value: boolean): GameState {
    const s = clone(state);
    const p = s.players.find((x) => x.id === id);
    if (p) p.connected = value;
    return s;
}

export function updateSettings(state: GameState, settings: Settings): GameState {
    const s = clone(state);
    s.smallBlind = settings.smallBlind;
    s.bigBlind = settings.bigBlind;
    if (s.stage === 'idle') s.minRaise = settings.bigBlind;
    return s;
}

// ---------- 工具函数 ----------

const eligibleForHand = (p: Player) => !p.sittingOut && p.chips > 0;

/** 从 from 之后找到下一个满足 pred 的玩家下标（环形），找不到返回 -1 */
function nextIndex(
    players: Player[],
    from: number,
    pred: (p: Player) => boolean
): number {
    const n = players.length;
    for (let i = 1; i <= n; i++) {
        const idx = (from + i + n) % n;
        if (pred(players[idx])) return idx;
    }
    return -1;
}

const canStillAct = (p: Player) => !p.folded && !p.allIn;

export function getActivePlayer(state: GameState): Player | null {
    if (state.activeIndex < 0 || state.activeIndex >= state.players.length) return null;
    return state.players[state.activeIndex];
}

/** 当前桌面上的总底池（含本轮下注） */
export function totalPot(state: GameState): number {
    return state.players.reduce((sum, p) => sum + p.totalBet, 0);
}

function postBlind(p: Player, amount: number) {
    const pay = Math.min(amount, p.chips);
    p.chips -= pay;
    p.bet += pay;
    p.totalBet += pay;
    if (p.chips === 0) p.allIn = true;
}

// ---------- 开始新的一手牌 ----------

export function startHand(state: GameState): GameState {
    const s = clone(state);
    const eligibleCount = s.players.filter(eligibleForHand).length;
    if (eligibleCount < 2) {
        s.lastActionText = '至少需要 2 名有筹码的玩家才能开始';
        return s;
    }

    // 重置每位玩家本手牌的状态
    for (const p of s.players) {
        p.bet = 0;
        p.totalBet = 0;
        p.allIn = false;
        p.hasActed = false;
        p.folded = !eligibleForHand(p); // 没筹码或暂离的自动弃牌
    }

    // 庄家按钮顺移到下一个有资格的玩家
    s.dealerIndex = nextIndex(s.players, s.dealerIndex, eligibleForHand);

    let sbIdx: number;
    let bbIdx: number;
    let firstAct: number;

    if (eligibleCount === 2) {
        // 单挑：庄家是小盲，且翻牌前先行动
        sbIdx = s.dealerIndex;
        bbIdx = nextIndex(s.players, s.dealerIndex, eligibleForHand);
        firstAct = s.dealerIndex;
    } else {
        sbIdx = nextIndex(s.players, s.dealerIndex, eligibleForHand);
        bbIdx = nextIndex(s.players, sbIdx, eligibleForHand);
        firstAct = nextIndex(s.players, bbIdx, eligibleForHand);
    }

    if (s.smallBlind > 0) postBlind(s.players[sbIdx], s.smallBlind);
    if (s.bigBlind > 0) postBlind(s.players[bbIdx], s.bigBlind);

    s.currentBet = Math.max(0, ...s.players.map((p) => p.bet));
    s.minRaise = s.bigBlind || s.currentBet || 1;
    s.stage = 'betting';
    s.roundIndex = 0;
    s.pots = [];
    s.roundComplete = false;
    s.handNumber += 1;
    s.lastActionText = '新的一手牌开始';

    // firstAct 可能因短码全押而需要跳到下一个能行动的玩家
    if (firstAct === -1 || !canStillAct(s.players[firstAct])) {
        firstAct = nextIndex(s.players, firstAct === -1 ? bbIdx : firstAct, canStillAct);
    }
    s.activeIndex = firstAct === -1 ? bbIdx : firstAct;

    // 仅当当前行动者其实无法行动时（盲注致全员全押的罕见情况）才做收尾，
    // 否则不要调用 settleAfterAction —— 它会把正确的首位行动者(枪口位)又往后推一位。
    if (s.activeIndex < 0 || !canStillAct(s.players[s.activeIndex])) {
        settleAfterAction(s);
    }
    return s;
}

// ---------- 合法操作计算（供 UI 决定按钮显隐） ----------

export interface LegalActions {
    isYourTurn: boolean;
    canFold: boolean;
    canCheck: boolean;
    canCall: boolean;
    callAmount: number;
    canBet: boolean; // 开池下注（当前无人下注）
    canRaise: boolean; // 加注
    minRaiseTo: number; // 「加注到」的最小总额
    maxRaiseTo: number; // 「加注到」的最大总额（即全押）
    canAllIn: boolean;
}

export function legalActions(state: GameState, playerId: string): LegalActions {
    const none: LegalActions = {
        isYourTurn: false,
        canFold: false,
        canCheck: false,
        canCall: false,
        callAmount: 0,
        canBet: false,
        canRaise: false,
        minRaiseTo: 0,
        maxRaiseTo: 0,
        canAllIn: false,
    };
    if (state.stage !== 'betting' || state.roundComplete) return none;
    const p = getActivePlayer(state);
    if (!p || p.id !== playerId || !canStillAct(p)) return none;

    const toCall = state.currentBet - p.bet;
    const maxRaiseTo = p.bet + p.chips; // 全押后的总下注额
    const minRaiseTo = Math.min(state.currentBet + state.minRaise, maxRaiseTo);

    return {
        isYourTurn: true,
        canFold: true,
        canCheck: toCall <= 0,
        canCall: toCall > 0 && p.chips > 0,
        callAmount: Math.min(toCall, p.chips),
        canBet: state.currentBet === 0 && p.chips > 0,
        canRaise: state.currentBet > 0 && maxRaiseTo > state.currentBet,
        minRaiseTo,
        maxRaiseTo,
        canAllIn: p.chips > 0,
    };
}

// ---------- 执行一个下注操作 ----------

export function act(
    state: GameState,
    playerId: string,
    action: ActionType,
    amount = 0
): GameState {
    const s = clone(state);
    if (s.stage !== 'betting' || s.roundComplete) return s;
    const p = getActivePlayer(s);
    if (!p || p.id !== playerId || !canStillAct(p)) return s;

    const toCall = s.currentBet - p.bet;

    switch (action) {
        case 'fold': {
            p.folded = true;
            p.hasActed = true;
            s.lastActionText = `${p.name} 弃牌`;
            break;
        }
        case 'check': {
            if (toCall > 0) return s; // 有人下注时不能过牌
            p.hasActed = true;
            s.lastActionText = `${p.name} 过牌`;
            break;
        }
        case 'call': {
            const pay = Math.min(toCall, p.chips);
            if (pay <= 0) {
                p.hasActed = true;
                break;
            }
            p.chips -= pay;
            p.bet += pay;
            p.totalBet += pay;
            if (p.chips === 0) p.allIn = true;
            p.hasActed = true;
            s.lastActionText = `${p.name} 跟注 ${pay}${p.allIn ? '（全押）' : ''}`;
            break;
        }
        case 'bet':
        case 'raise':
        case 'allin': {
            let target: number;
            if (action === 'allin') {
                target = p.bet + p.chips; // 全押的总下注额
            } else {
                target = Math.round(amount);
                const maxTo = p.bet + p.chips;
                if (target > maxTo) target = maxTo;
                // 非全押时必须达到最小加注额
                const minTo = Math.min(s.currentBet + s.minRaise, maxTo);
                if (target < minTo && target < maxTo) return s; // 不够最小加注且不是全押
                if (target <= s.currentBet) return s; // 加注必须高于当前注
            }

            const add = Math.min(target - p.bet, p.chips);
            if (add <= 0) return s;
            const oldCurrentBet = s.currentBet;
            p.chips -= add;
            p.bet += add;
            p.totalBet += add;
            if (p.chips === 0) p.allIn = true;
            p.hasActed = true;

            if (p.bet > oldCurrentBet) {
                s.minRaise = Math.max(s.minRaise, p.bet - oldCurrentBet);
                s.currentBet = p.bet;
                // 加注后，其他还能行动的玩家需要重新决策
                for (const other of s.players) {
                    if (other.id !== p.id && canStillAct(other)) other.hasActed = false;
                }
                s.lastActionText = `${p.name} ${oldCurrentBet === 0 ? '下注' : '加注'}到 ${p.bet}${p.allIn ? '（全押）' : ''
                    }`;
            } else {
                // 全押金额不足以构成加注，按跟注处理
                s.lastActionText = `${p.name} 全押 ${p.bet}`;
            }
            break;
        }
    }

    settleAfterAction(s);
    return s;
}

/** 行动后：判断是否只剩一人、本轮是否结束、否则推进到下一位 */
function settleAfterAction(s: GameState) {
    const live = s.players.filter((p) => !p.folded);
    if (live.length <= 1) {
        // 只剩一人，直接收下全部底池
        endHandUncontested(s, live[0]);
        return;
    }

    const choices = s.players.filter(canStillAct);
    const roundDone = choices.every((p) => p.hasActed && p.bet === s.currentBet);

    if (roundDone) {
        s.roundComplete = true;
        return;
    }

    // 推进到下一个还能行动的玩家
    const next = nextIndex(s.players, s.activeIndex, canStillAct);
    if (next !== -1) s.activeIndex = next;
}

function endHandUncontested(s: GameState, winner: Player | undefined) {
    const pot = totalPot(s);
    if (winner) {
        winner.chips += pot;
        s.lastActionText = `${winner.name} 赢得底池 ${pot}（其他人均已弃牌）`;
    }
    resetHand(s);
}

// ---------- 推进到下一轮 / 进入摊牌 ----------

export function advanceRound(state: GameState): GameState {
    const s = clone(state);
    if (s.stage !== 'betting' || !s.roundComplete) return s;

    // 把本轮下注归零（totalBet 保留用于边池计算）
    for (const p of s.players) {
        p.bet = 0;
        p.hasActed = false;
    }
    s.currentBet = 0;
    s.minRaise = s.bigBlind || 1;
    s.roundComplete = false;

    const stillChoosing = s.players.filter(canStillAct);

    // 还能继续下注的人 <= 1，或河牌已结束 → 进入摊牌
    if (stillChoosing.length <= 1 || s.roundIndex >= 3) {
        s.stage = 'showdown';
        s.pots = buildPots(s.players);
        s.lastActionText = '进入摊牌，请选择赢家';
        return s;
    }

    // 进入下一条街
    s.roundIndex += 1;
    const first = nextIndex(s.players, s.dealerIndex, canStillAct);
    s.activeIndex = first === -1 ? s.dealerIndex : first;
    s.lastActionText = `进入「${ROUND_NAMES[s.roundIndex]}」下注轮`;
    return s;
}

/** 强制结束本手牌进入摊牌（例如大家都全押了） */
export function forceShowdown(state: GameState): GameState {
    const s = clone(state);
    if (s.stage !== 'betting') return s;
    s.stage = 'showdown';
    s.pots = buildPots(s.players);
    s.roundComplete = false;
    s.lastActionText = '进入摊牌，请选择赢家';
    return s;
}

// ---------- 边池计算 ----------

export function buildPots(players: Player[]): Pot[] {
    const contribs = players
        .map((p) => ({ id: p.id, amount: p.totalBet, folded: p.folded }))
        .filter((c) => c.amount > 0);
    if (contribs.length === 0) return [];

    const levels = [...new Set(contribs.map((c) => c.amount))].sort((a, b) => a - b);
    const pots: Pot[] = [];
    let prev = 0;
    let deadMoney = 0; // 全员弃牌的层（无人有资格）的筹码

    for (const level of levels) {
        const layer = level - prev;
        const contributors = contribs.filter((c) => c.amount >= level);
        const amount = layer * contributors.length;
        const eligible = contributors.filter((c) => !c.folded).map((c) => c.id);
        prev = level;
        if (amount <= 0) continue;

        if (eligible.length === 0) {
            deadMoney += amount;
            continue;
        }

        const last = pots[pots.length - 1];
        const sameSet =
            last &&
            last.eligibleIds.length === eligible.length &&
            last.eligibleIds.every((id) => eligible.includes(id));
        if (sameSet) last.amount += amount;
        else pots.push({ amount, eligibleIds: eligible });
    }

    if (deadMoney > 0) {
        if (pots.length > 0) pots[0].amount += deadMoney;
        else pots.push({ amount: deadMoney, eligibleIds: contribs.map((c) => c.id) });
    }

    return pots;
}

// ---------- 结算：把每个池分给赢家 ----------

/**
 * winnersPerPot[i] 对应 state.pots[i] 的赢家 id 列表（多个则平分）。
 * 平分有余数时，余数给列表中的第一位。
 */
export function awardPots(state: GameState, winnersPerPot: string[][]): GameState {
    const s = clone(state);
    if (s.stage !== 'showdown') return s;

    const summaries: string[] = [];
    s.pots.forEach((pot, i) => {
        let winners = (winnersPerPot[i] || []).filter((id) => pot.eligibleIds.includes(id));
        if (winners.length === 0) winners = pot.eligibleIds; // 兜底：未选则按有资格者平分
        if (winners.length === 0) return;

        const share = Math.floor(pot.amount / winners.length);
        const remainder = pot.amount - share * winners.length;
        winners.forEach((id) => {
            const pl = s.players.find((p) => p.id === id);
            if (pl) pl.chips += share;
        });
        if (remainder > 0) {
            const pl = s.players.find((p) => p.id === winners[0]);
            if (pl) pl.chips += remainder;
        }
        const names = winners
            .map((id) => s.players.find((p) => p.id === id)?.name ?? '?')
            .join('、');
        const label = s.pots.length > 1 ? (i === 0 ? '主池' : `边池${i}`) : '底池';
        summaries.push(`${names} 赢得${label} ${pot.amount}`);
    });

    resetHand(s);
    s.lastActionText = summaries.join('；') || '本手牌结束';
    return s;
}

function resetHand(s: GameState) {
    for (const p of s.players) {
        p.bet = 0;
        p.totalBet = 0;
        p.folded = false;
        p.allIn = false;
        p.hasActed = false;
    }
    s.stage = 'idle';
    s.currentBet = 0;
    s.minRaise = s.bigBlind || 1;
    s.pots = [];
    s.roundComplete = false;
    s.activeIndex = -1;
}

// ---------- 给 UI 用的盲注 / 座位标记 ----------

export interface SeatTags {
    isDealer: boolean;
    isSmallBlind: boolean;
    isBigBlind: boolean;
}

export function getSeatTags(state: GameState, index: number): SeatTags {
    const tags: SeatTags = { isDealer: false, isSmallBlind: false, isBigBlind: false };
    if (state.dealerIndex < 0 || state.players.length === 0) return tags;
    const eligibleCount = state.players.filter(eligibleForHand).length;
    tags.isDealer = index === state.dealerIndex;
    if (state.stage === 'idle') return tags;

    let sbIdx: number;
    let bbIdx: number;
    if (eligibleCount === 2) {
        sbIdx = state.dealerIndex;
        bbIdx = nextIndex(state.players, state.dealerIndex, eligibleForHand);
    } else {
        sbIdx = nextIndex(state.players, state.dealerIndex, eligibleForHand);
        bbIdx = nextIndex(state.players, sbIdx, eligibleForHand);
    }
    tags.isSmallBlind = index === sbIdx;
    tags.isBigBlind = index === bbIdx;
    return tags;
}

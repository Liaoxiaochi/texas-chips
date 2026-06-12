import { useState } from 'react';
import {
    legalActions,
    totalPot,
    getSeatTags,
    ROUND_NAMES,
} from '@shared/pokerEngine';
import type { Controller } from '../lib/controller';
import PlayerCard from './PlayerCard';
import ActionBar from './ActionBar';
import ShowdownPanel from './ShowdownPanel';
import ManagePanel from './ManagePanel';
import { Button, BottomSheet } from './ui';

export default function Table({ ctrl, onExit }: { ctrl: Controller; onExit: () => void }) {
    const { state, mode, meId, hostId } = ctrl;
    const [menuOpen, setMenuOpen] = useState(false);

    const isHost = meId === null || meId === hostId;
    const active = state.activeIndex >= 0 ? state.players[state.activeIndex] : null;
    const pot = totalPot(state);
    const eligibleCount = state.players.filter((p) => !p.sittingOut && p.chips > 0).length;

    const legal = active ? legalActions(state, active.id) : null;
    const iAmActive = !!active && active.id === meId;
    const showActionBar =
        state.stage === 'betting' &&
        !state.roundComplete &&
        !!active &&
        !!legal &&
        legal.isYourTurn &&
        (mode === 'local' || iAmActive || (isHost && !active.connected));

    const stillChoosing = state.players.filter((p) => !p.folded && !p.allIn).length;
    const nextIsShowdown = stillChoosing <= 1 || state.roundIndex >= 3;
    const nextRoundName = ROUND_NAMES[Math.min(state.roundIndex + 1, 3)];

    const stageLabel =
        state.stage === 'idle'
            ? '等待开始'
            : state.stage === 'showdown'
                ? '摊牌结算'
                : `${ROUND_NAMES[state.roundIndex]} · 当前注 ${state.currentBet}`;

    return (
        <div className="flex h-full flex-col safe-t">
            {/* 顶部：底池 + 菜单 */}
            <header className="relative bg-gradient-to-b from-emerald-900/40 to-transparent px-5 pb-3 pt-3">
                <div className="flex items-start justify-between">
                    <div>
                        <div className="text-xs text-zinc-400">{stageLabel}</div>
                        <div className="mt-0.5 flex items-baseline gap-2">
                            <span className="text-xs text-zinc-500">底池</span>
                            <span className="text-3xl font-black text-emerald-400">{pot}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {mode === 'online' && (
                            <div className="flex items-center gap-1.5 rounded-full bg-zinc-800 px-3 py-1.5">
                                <span
                                    className={`h-2 w-2 rounded-full ${ctrl.connected ? 'bg-emerald-400' : 'bg-amber-400'}`}
                                />
                                <span className="text-sm font-bold tracking-widest">{ctrl.roomCode}</span>
                            </div>
                        )}
                        <button
                            onClick={() => setMenuOpen(true)}
                            className="rounded-full bg-zinc-800 p-2.5 text-zinc-300 active:bg-zinc-700"
                            aria-label="菜单"
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                                <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                        </button>
                    </div>
                </div>
                {state.lastActionText && (
                    <div className="mt-2 truncate rounded-lg bg-zinc-800/60 px-3 py-1.5 text-sm text-zinc-300">
                        {state.lastActionText}
                    </div>
                )}
            </header>

            {/* 玩家列表 */}
            <div className="flex-1 space-y-2 overflow-y-auto px-4 py-2">
                {state.players.length === 0 && (
                    <p className="mt-10 text-center text-zinc-500">还没有玩家加入…</p>
                )}
                {state.players.map((p, i) => (
                    <PlayerCard
                        key={p.id}
                        player={p}
                        isActive={state.stage === 'betting' && i === state.activeIndex}
                        isMe={p.id === meId}
                        tags={getSeatTags(state, i)}
                        showConnection={mode === 'online'}
                    />
                ))}
            </div>

            {/* 底部操作区 */}
            <div className="border-t border-zinc-800 bg-zinc-950/90 px-4 py-3 safe-b backdrop-blur">
                {state.stage === 'idle' && (
                    <>
                        {isHost ? (
                            <Button variant="primary" full disabled={eligibleCount < 2} onClick={ctrl.startHand}>
                                {eligibleCount < 2 ? '至少需要 2 名有筹码的玩家' : '开始这手牌'}
                            </Button>
                        ) : (
                            <p className="py-2 text-center text-sm text-zinc-400">等待房主开始下一手…</p>
                        )}
                    </>
                )}

                {state.stage === 'betting' && state.roundComplete && (
                    <>
                        {isHost ? (
                            <div className="space-y-2">
                                <Button variant="primary" full onClick={ctrl.next}>
                                    {nextIsShowdown ? '进入摊牌结算' : `发「${nextRoundName}」继续下注`}
                                </Button>
                                {!nextIsShowdown && (
                                    <Button variant="ghost" full onClick={ctrl.showdown}>
                                        跳过下注 · 直接摊牌
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <p className="py-2 text-center text-sm text-zinc-400">本轮下注结束，等待房主继续…</p>
                        )}
                    </>
                )}

                {showActionBar && legal && active && (
                    <div className="space-y-2">
                        <div className="text-center text-sm">
                            {iAmActive ? (
                                <span className="font-bold text-emerald-400">轮到你行动</span>
                            ) : (
                                <span className="text-zinc-400">
                                    代 <span className="font-semibold text-zinc-200">{active.name}</span> 操作
                                </span>
                            )}
                        </div>
                        <ActionBar
                            ctrl={ctrl}
                            legal={legal}
                            player={active}
                            pot={pot}
                            currentBet={state.currentBet}
                        />
                    </div>
                )}

                {state.stage === 'betting' && !state.roundComplete && !showActionBar && active && (
                    <p className="py-2 text-center text-sm text-zinc-400">
                        轮到 <span className="font-semibold text-zinc-200">{active.name}</span> 行动…
                    </p>
                )}

                {state.stage === 'showdown' && <ShowdownPanel ctrl={ctrl} isHost={isHost} />}
            </div>

            <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="房间 / 玩家管理">
                <ManagePanel
                    ctrl={ctrl}
                    isHost={isHost}
                    onExit={() => {
                        setMenuOpen(false);
                        onExit();
                    }}
                />
            </BottomSheet>
        </div>
    );
}

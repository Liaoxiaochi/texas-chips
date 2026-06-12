import { useState } from 'react';
import type { LegalActions, Player } from '@shared/pokerEngine';
import type { Controller } from '../lib/controller';
import { Button } from './ui';

export default function ActionBar({
    ctrl,
    legal,
    player,
    pot,
    currentBet,
}: {
    ctrl: Controller;
    legal: LegalActions;
    player: Player;
    pot: number;
    currentBet: number;
}) {
    const [raising, setRaising] = useState(false);
    const [raiseTo, setRaiseTo] = useState(legal.minRaiseTo);

    const clamp = (v: number) =>
        Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, Math.round(v)));

    const openRaise = () => {
        setRaiseTo(legal.minRaiseTo);
        setRaising(true);
    };

    const confirmRaise = () => {
        if (raiseTo >= legal.maxRaiseTo) ctrl.act('allin');
        else ctrl.act('raise', raiseTo);
        setRaising(false);
    };

    const toAdd = raiseTo - player.bet;
    const canOpenRaise = legal.canBet || legal.canRaise;

    if (raising) {
        const presets: { label: string; value: number }[] = [
            { label: '最小', value: legal.minRaiseTo },
            { label: '½底池', value: clamp(currentBet + Math.round(pot * 0.5)) },
            { label: '底池', value: clamp(currentBet + pot) },
            { label: '全押', value: legal.maxRaiseTo },
        ];
        return (
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <button
                        onClick={() => setRaising(false)}
                        className="text-sm font-semibold text-zinc-400 active:text-white"
                    >
                        取消
                    </button>
                    <div className="text-right">
                        <div className="text-2xl font-black text-emerald-400">{raiseTo}</div>
                        <div className="text-xs text-zinc-500">需投入 {toAdd}</div>
                    </div>
                </div>

                <input
                    type="range"
                    min={legal.minRaiseTo}
                    max={legal.maxRaiseTo}
                    step={1}
                    value={raiseTo}
                    onChange={(e) => setRaiseTo(clamp(Number(e.target.value)))}
                    className="w-full"
                />

                <div className="grid grid-cols-4 gap-2">
                    {presets.map((p) => (
                        <button
                            key={p.label}
                            onClick={() => setRaiseTo(p.value)}
                            className={`rounded-xl py-2 text-sm font-bold transition ${raiseTo === p.value
                                    ? 'bg-emerald-500 text-emerald-950'
                                    : 'bg-zinc-800 text-zinc-300 active:bg-zinc-700'
                                }`}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>

                <Button variant="primary" full onClick={confirmRaise}>
                    {raiseTo >= legal.maxRaiseTo ? `全押 ${raiseTo}` : `${legal.canBet ? '下注' : '加注'}到 ${raiseTo}`}
                </Button>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-3 gap-2.5">
            <Button variant="danger" onClick={() => ctrl.act('fold')} disabled={!legal.canFold}>
                弃牌
            </Button>
            {legal.canCheck ? (
                <Button variant="neutral" onClick={() => ctrl.act('check')}>
                    过牌
                </Button>
            ) : (
                <Button variant="amber" onClick={() => ctrl.act('call')} disabled={!legal.canCall}>
                    跟注 {legal.callAmount}
                </Button>
            )}
            {canOpenRaise ? (
                <Button variant="primary" onClick={openRaise}>
                    {legal.canBet ? '下注' : '加注'}
                </Button>
            ) : (
                <Button variant="primary" onClick={() => ctrl.act('allin')} disabled={!legal.canAllIn}>
                    全押
                </Button>
            )}
        </div>
    );
}

import { useState } from 'react';
import type { Controller } from '../lib/controller';
import { Button } from './ui';

export default function ShowdownPanel({
    ctrl,
    isHost,
}: {
    ctrl: Controller;
    isHost: boolean;
}) {
    const { pots, players } = ctrl.state;
    const [picks, setPicks] = useState<Record<number, string[]>>({});

    const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? '?';

    const toggle = (potIdx: number, id: string) =>
        setPicks((prev) => {
            const cur = prev[potIdx] || [];
            const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
            return { ...prev, [potIdx]: next };
        });

    if (!isHost) {
        return (
            <div className="rounded-2xl bg-zinc-900 px-4 py-3 text-center text-sm text-zinc-400 ring-1 ring-zinc-800">
                等待房主选择本手牌的赢家…
            </div>
        );
    }

    if (pots.length === 0) {
        return (
            <Button variant="primary" full onClick={() => ctrl.award([])}>
                结束本手牌
            </Button>
        );
    }

    const winnersPerPot = pots.map((pot, i) =>
        pot.eligibleIds.length === 1 ? [pot.eligibleIds[0]] : picks[i] || []
    );
    const ready = pots.every((pot, i) => pot.eligibleIds.length === 1 || (picks[i]?.length ?? 0) > 0);

    return (
        <div className="space-y-3">
            <div className="max-h-[40vh] space-y-3 overflow-y-auto">
                {pots.map((pot, i) => {
                    const label = pots.length > 1 ? (i === 0 ? '主池' : `边池 ${i}`) : '底池';
                    if (pot.eligibleIds.length === 1) {
                        return (
                            <div key={i} className="rounded-2xl bg-zinc-900 p-3 ring-1 ring-zinc-800">
                                <div className="mb-1 flex items-center justify-between text-sm">
                                    <span className="font-semibold text-zinc-300">{label}</span>
                                    <span className="font-bold text-emerald-400">{pot.amount}</span>
                                </div>
                                <p className="text-sm text-zinc-400">
                                    自动归 <span className="font-semibold text-zinc-200">{nameOf(pot.eligibleIds[0])}</span>
                                </p>
                            </div>
                        );
                    }
                    return (
                        <div key={i} className="rounded-2xl bg-zinc-900 p-3 ring-1 ring-zinc-800">
                            <div className="mb-2 flex items-center justify-between text-sm">
                                <span className="font-semibold text-zinc-300">{label} · 选择赢家</span>
                                <span className="font-bold text-emerald-400">{pot.amount}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {pot.eligibleIds.map((id) => {
                                    const on = (picks[i] || []).includes(id);
                                    return (
                                        <button
                                            key={id}
                                            onClick={() => toggle(i, id)}
                                            className={`rounded-xl px-3 py-2 text-sm font-bold transition ${on ? 'bg-emerald-500 text-emerald-950' : 'bg-zinc-800 text-zinc-300 active:bg-zinc-700'
                                                }`}
                                        >
                                            {nameOf(id)}
                                        </button>
                                    );
                                })}
                            </div>
                            {(picks[i]?.length ?? 0) > 1 && (
                                <p className="mt-2 text-xs text-zinc-500">已选 {picks[i].length} 人，将平分该池</p>
                            )}
                        </div>
                    );
                })}
            </div>
            <Button variant="primary" full disabled={!ready} onClick={() => ctrl.award(winnersPerPot)}>
                确认结算
            </Button>
        </div>
    );
}

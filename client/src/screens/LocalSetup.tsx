import { useState } from 'react';
import { useLocal } from '../store/localGame';
import { DEFAULT_SETTINGS } from '../lib/controller';
import { Button, Stepper } from '../components/ui';

export default function LocalSetup({
    onBack,
    onStart,
}: {
    onBack: () => void;
    onStart: () => void;
}) {
    const initGame = useLocal((s) => s.initGame);
    const [names, setNames] = useState<string[]>(['玩家1', '玩家2']);
    const [startingChips, setStartingChips] = useState(DEFAULT_SETTINGS.startingChips);
    const [smallBlind, setSmallBlind] = useState(DEFAULT_SETTINGS.smallBlind);
    const [bigBlind, setBigBlind] = useState(DEFAULT_SETTINGS.bigBlind);

    const updateName = (i: number, v: string) =>
        setNames((arr) => arr.map((n, idx) => (idx === i ? v : n)));
    const addName = () => names.length < 10 && setNames((arr) => [...arr, `玩家${arr.length + 1}`]);
    const removeName = (i: number) => setNames((arr) => arr.filter((_, idx) => idx !== i));

    const valid = names.filter((n) => n.trim()).length >= 2;

    const start = () => {
        const clean = names.map((n) => n.trim()).filter(Boolean);
        initGame(clean, { startingChips, smallBlind, bigBlind });
        onStart();
    };

    return (
        <div className="flex h-full flex-col safe-t">
            <header className="flex items-center gap-3 px-4 py-3">
                <button onClick={onBack} className="rounded-full p-1 text-zinc-400 active:text-white">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                        <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
                <h1 className="text-xl font-bold">记分设置</h1>
            </header>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-4">
                <section>
                    <div className="mb-2 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-zinc-400">玩家（{names.length}）</h2>
                        <button onClick={addName} className="text-sm font-semibold text-emerald-400 active:text-emerald-300">
                            + 添加玩家
                        </button>
                    </div>
                    <div className="space-y-2">
                        {names.map((n, i) => (
                            <div key={i} className="flex items-center gap-2">
                                <span className="w-6 text-center text-sm text-zinc-500">{i + 1}</span>
                                <input
                                    value={n}
                                    maxLength={12}
                                    onChange={(e) => updateName(i, e.target.value)}
                                    placeholder={`玩家${i + 1}`}
                                    className="w-full rounded-xl bg-zinc-800 px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                                {names.length > 2 && (
                                    <button
                                        onClick={() => removeName(i)}
                                        className="shrink-0 rounded-xl bg-zinc-800 p-2.5 text-zinc-500 active:text-rose-400"
                                    >
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                <section className="space-y-4 rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
                    <div>
                        <label className="mb-1.5 block text-sm font-semibold text-zinc-400">初始筹码（每人）</label>
                        <Stepper value={startingChips} onChange={setStartingChips} step={100} min={1} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="mb-1.5 block text-sm font-semibold text-zinc-400">小盲</label>
                            <Stepper value={smallBlind} onChange={setSmallBlind} step={1} min={0} />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-sm font-semibold text-zinc-400">大盲</label>
                            <Stepper value={bigBlind} onChange={setBigBlind} step={1} min={0} />
                        </div>
                    </div>
                    <p className="text-xs text-zinc-500">盲注设为 0 即可关闭盲注，改为自由下注。</p>
                </section>
            </div>

            <div className="border-t border-zinc-800 px-5 py-3 safe-b">
                <Button variant="primary" full disabled={!valid} onClick={start}>
                    {valid ? '开始记分' : '至少需要 2 名玩家'}
                </Button>
            </div>
        </div>
    );
}

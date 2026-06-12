import { useState } from 'react';
import { useOnline } from '../lib/online';
import { DEFAULT_SETTINGS } from '../lib/controller';
import { getSavedName, saveName, getLastRoom } from '../lib/id';
import { Button, Stepper } from '../components/ui';

export default function OnlineLobby({
    onBack,
    initialCode = '',
}: {
    onBack: () => void;
    initialCode?: string;
}) {
    const { create, join, error, connected } = useOnline();
    const [tab, setTab] = useState<'create' | 'join'>(initialCode ? 'join' : 'create');
    const [name, setName] = useState(getSavedName());
    const [code, setCode] = useState(initialCode || getLastRoom());
    const [busy, setBusy] = useState(false);

    const [startingChips, setStartingChips] = useState(DEFAULT_SETTINGS.startingChips);
    const [smallBlind, setSmallBlind] = useState(DEFAULT_SETTINGS.smallBlind);
    const [bigBlind, setBigBlind] = useState(DEFAULT_SETTINGS.bigBlind);

    const doCreate = async () => {
        if (!name.trim()) return;
        saveName(name);
        setBusy(true);
        await create(name.trim(), { startingChips, smallBlind, bigBlind });
        setBusy(false);
    };

    const doJoin = async () => {
        if (!name.trim() || code.trim().length < 4) return;
        saveName(name);
        setBusy(true);
        await join(code.trim(), name.trim());
        setBusy(false);
    };

    return (
        <div className="flex h-full flex-col safe-t">
            <header className="flex items-center gap-3 px-4 py-3">
                <button onClick={onBack} className="rounded-full p-1 text-zinc-400 active:text-white">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                        <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
                <h1 className="text-xl font-bold">好友一起玩</h1>
                <span
                    className={`ml-auto h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-600'}`}
                    title={connected ? '已连接' : '连接中…'}
                />
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-4">
                <div>
                    <label className="mb-1.5 block text-sm font-semibold text-zinc-400">你的昵称</label>
                    <input
                        value={name}
                        maxLength={12}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="输入昵称"
                        className="w-full rounded-xl bg-zinc-800 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-zinc-900 p-1">
                    <button
                        onClick={() => setTab('create')}
                        className={`rounded-xl py-2.5 text-sm font-bold transition ${tab === 'create' ? 'bg-emerald-500 text-emerald-950' : 'text-zinc-400'
                            }`}
                    >
                        创建房间
                    </button>
                    <button
                        onClick={() => setTab('join')}
                        className={`rounded-xl py-2.5 text-sm font-bold transition ${tab === 'join' ? 'bg-emerald-500 text-emerald-950' : 'text-zinc-400'
                            }`}
                    >
                        加入房间
                    </button>
                </div>

                {tab === 'create' ? (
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
                        <p className="text-xs text-zinc-500">创建后会得到一个 4 位房间号，发给好友即可加入。</p>
                    </section>
                ) : (
                    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
                        <label className="mb-1.5 block text-sm font-semibold text-zinc-400">房间号</label>
                        <input
                            value={code}
                            inputMode="numeric"
                            maxLength={4}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                            placeholder="4 位数字"
                            className="w-full rounded-xl bg-zinc-800 px-4 py-3 text-center text-3xl font-black tracking-[0.4em] outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                    </section>
                )}

                {error && <p className="text-center text-sm text-rose-400">{error}</p>}
            </div>

            <div className="border-t border-zinc-800 px-5 py-3 safe-b">
                {tab === 'create' ? (
                    <Button variant="primary" full disabled={!name.trim() || busy} onClick={doCreate}>
                        {busy ? '创建中…' : '创建房间'}
                    </Button>
                ) : (
                    <Button
                        variant="primary"
                        full
                        disabled={!name.trim() || code.trim().length < 4 || busy}
                        onClick={doJoin}
                    >
                        {busy ? '加入中…' : '加入房间'}
                    </Button>
                )}
            </div>
        </div>
    );
}

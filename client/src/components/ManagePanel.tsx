import { useEffect, useState } from 'react';
import type { Controller } from '../lib/controller';
import { Button, Stepper } from './ui';
import QR from './QR';

export default function ManagePanel({
    ctrl,
    isHost,
    onExit,
}: {
    ctrl: Controller;
    isHost: boolean;
    onExit: () => void;
}) {
    const { state, settings, meId, mode, roomCode } = ctrl;
    const isIdle = state.stage === 'idle';

    // 默认用当前页面地址；若房主从 localhost 打开，则向服务端查局域网 IP，保证二维码手机可访问
    const [shareOrigin, setShareOrigin] = useState(
        typeof window !== 'undefined' ? window.location.origin : ''
    );
    useEffect(() => {
        if (mode !== 'online') return;
        const host = window.location.hostname;
        if (host !== 'localhost' && host !== '127.0.0.1') return;
        fetch('/api/server-info')
            .then((r) => r.json())
            .then((info) => {
                if (info?.lan?.[0]) setShareOrigin(`http://${info.lan[0]}:${info.port}`);
            })
            .catch(() => {
                /* 获取失败仍可用房间号手动加入 */
            });
    }, [mode]);

    const [newName, setNewName] = useState('');
    const [chipEdits, setChipEdits] = useState<Record<string, number>>({});
    const [sChips, setSChips] = useState(settings.startingChips);
    const [sb, setSb] = useState(settings.smallBlind);
    const [bb, setBb] = useState(settings.bigBlind);
    const [copied, setCopied] = useState(false);

    const copyCode = async () => {
        try {
            await navigator.clipboard.writeText(roomCode || '');
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            /* http 局域网下可能不支持剪贴板，忽略即可 */
        }
    };

    return (
        <div className="space-y-5">
            {mode === 'online' && roomCode && (
                <section className="rounded-2xl bg-gradient-to-br from-emerald-600/30 to-emerald-800/20 p-4 ring-1 ring-emerald-700/40">
                    <div className="flex flex-col items-center">
                        <div className="rounded-2xl bg-white p-2">
                            <QR text={`${shareOrigin}/?room=${roomCode}`} size={168} />
                        </div>
                        <p className="mt-2 text-xs text-emerald-200/80">好友用手机相机扫码，直接进房</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                        <div>
                            <div className="text-xs text-emerald-300/80">房间号</div>
                            <span className="text-3xl font-black tracking-[0.25em] text-emerald-300">{roomCode}</span>
                        </div>
                        <button
                            onClick={copyCode}
                            className="rounded-xl bg-emerald-500 px-3 py-2 text-sm font-bold text-emerald-950 active:bg-emerald-600"
                        >
                            {copied ? '已复制' : '复制房间号'}
                        </button>
                    </div>
                    <p className="mt-2 break-all text-xs text-emerald-200/70">
                        或同一 WiFi 下手机浏览器打开：{shareOrigin}
                    </p>
                </section>
            )}

            {/* 玩家管理 */}
            <section>
                <h3 className="mb-2 text-sm font-semibold text-zinc-400">玩家（{state.players.length}）</h3>
                <div className="space-y-2">
                    {state.players.map((p) => {
                        const canEditThis = isHost || p.id === meId;
                        return (
                            <div key={p.id} className="rounded-2xl bg-zinc-800/70 p-3 ring-1 ring-zinc-700/50">
                                <div className="flex items-center gap-2">
                                    {canEditThis ? (
                                        <input
                                            defaultValue={p.name}
                                            maxLength={12}
                                            onBlur={(e) => {
                                                const v = e.target.value.trim();
                                                if (v && v !== p.name) ctrl.rename(p.id, v);
                                            }}
                                            className="min-w-0 flex-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-base font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                                        />
                                    ) : (
                                        <span className="flex-1 truncate font-semibold">{p.name}</span>
                                    )}
                                    <span className="shrink-0 text-sm text-zinc-400">
                                        {p.chips} 筹码
                                        {p.id === meId && <span className="ml-1 text-emerald-400">· 你</span>}
                                    </span>
                                </div>

                                {isHost && isIdle && (
                                    <div className="mt-2 flex items-center gap-2">
                                        <div className="flex-1">
                                            <Stepper
                                                value={chipEdits[p.id] ?? p.chips}
                                                onChange={(v) => setChipEdits((e) => ({ ...e, [p.id]: v }))}
                                                step={100}
                                                min={0}
                                            />
                                        </div>
                                        <button
                                            onClick={() => ctrl.setChips(p.id, chipEdits[p.id] ?? p.chips)}
                                            className="shrink-0 rounded-xl bg-emerald-500 px-3 py-2.5 text-sm font-bold text-emerald-950 active:bg-emerald-600"
                                        >
                                            改
                                        </button>
                                    </div>
                                )}

                                {canEditThis && (
                                    <div className="mt-2 flex gap-2">
                                        <button
                                            onClick={() => ctrl.sitOut(p.id, !p.sittingOut)}
                                            className="flex-1 rounded-xl bg-zinc-700 py-2 text-sm font-semibold active:bg-zinc-600"
                                        >
                                            {p.sittingOut ? '回到牌桌' : '暂离观战'}
                                        </button>
                                        {isHost && isIdle && state.players.length > 1 && (
                                            <button
                                                onClick={() => ctrl.removePlayer(p.id)}
                                                className="flex-1 rounded-xl bg-rose-600/80 py-2 text-sm font-semibold text-white active:bg-rose-700"
                                            >
                                                移除
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {mode === 'local' && state.players.length < 10 && isIdle && (
                    <div className="mt-2 flex gap-2">
                        <input
                            value={newName}
                            maxLength={12}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="新玩家昵称"
                            className="min-w-0 flex-1 rounded-xl bg-zinc-800 px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <Button
                            variant="neutral"
                            disabled={!newName.trim()}
                            onClick={() => {
                                ctrl.addPlayer(newName.trim());
                                setNewName('');
                            }}
                        >
                            添加
                        </Button>
                    </div>
                )}
            </section>

            {/* 设置 */}
            {isHost && (
                <section className="space-y-3 rounded-2xl bg-zinc-800/70 p-4 ring-1 ring-zinc-700/50">
                    <h3 className="text-sm font-semibold text-zinc-400">桌面设置</h3>
                    <div>
                        <label className="mb-1 block text-xs text-zinc-500">默认初始筹码（新加入 / 重新买入）</label>
                        <Stepper value={sChips} onChange={setSChips} step={100} min={1} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="mb-1 block text-xs text-zinc-500">小盲</label>
                            <Stepper value={sb} onChange={setSb} step={1} min={0} />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs text-zinc-500">大盲</label>
                            <Stepper value={bb} onChange={setBb} step={1} min={0} />
                        </div>
                    </div>
                    <Button
                        variant="neutral"
                        full
                        onClick={() => ctrl.updateSettings({ startingChips: sChips, smallBlind: sb, bigBlind: bb })}
                    >
                        应用设置（下一手生效）
                    </Button>
                </section>
            )}

            <Button variant="ghost" full onClick={onExit}>
                {mode === 'online' ? '离开房间' : '退出记分'}
            </Button>
        </div>
    );
}

export default function Home({
    onLocal,
    onOnline,
}: {
    onLocal: () => void;
    onOnline: () => void;
}) {
    return (
        <div className="flex h-full flex-col justify-center px-6 safe-t safe-b">
            <div className="mb-10 text-center">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-400 to-emerald-700 text-4xl shadow-lg shadow-emerald-900/50">
                    🃏
                </div>
                <h1 className="text-3xl font-black tracking-tight">德州筹码</h1>
                <p className="mt-2 text-sm text-zinc-400">免登录 · 手机即开即玩 · 自动算边池</p>
            </div>

            <div className="space-y-4">
                <button
                    onClick={onOnline}
                    className="group flex w-full items-center gap-4 rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-5 text-left shadow-lg shadow-emerald-900/40 transition active:scale-[.98]"
                >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-3xl">
                        👥
                    </div>
                    <div className="min-w-0">
                        <div className="text-xl font-bold text-emerald-950">好友一起玩</div>
                        <div className="text-sm text-emerald-950/70">
                            创建房间，好友扫码/输房间号加入，各自手机下注
                        </div>
                    </div>
                </button>

                <button
                    onClick={onLocal}
                    className="group flex w-full items-center gap-4 rounded-3xl bg-zinc-800 p-5 text-left shadow-lg ring-1 ring-zinc-700 transition active:scale-[.98]"
                >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-zinc-700 text-3xl">
                        🧮
                    </div>
                    <div className="min-w-0">
                        <div className="text-xl font-bold">记分</div>
                        <div className="text-sm text-zinc-400">单台手机管理全场筹码，用实体牌也能记账</div>
                    </div>
                </button>
            </div>

            <p className="mt-10 text-center text-xs text-zinc-600">
                用实体扑克牌对局，本工具只负责算筹码 · 进来几人就是几个玩家
            </p>
        </div>
    );
}

import type { Player } from '@shared/pokerEngine';
import { Chip } from './ui';

export default function PlayerCard({
    player,
    isActive,
    isMe,
    tags,
    showConnection,
}: {
    player: Player;
    isActive: boolean;
    isMe: boolean;
    tags: { isDealer: boolean; isSmallBlind: boolean; isBigBlind: boolean };
    showConnection: boolean;
}) {
    const dimmed = player.folded || player.sittingOut;

    return (
        <div
            className={`relative flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 transition ${isActive
                    ? 'bg-emerald-500/10 ring-emerald-500 active-glow'
                    : 'bg-zinc-900 ring-zinc-800'
                } ${dimmed ? 'opacity-45' : ''}`}
        >
            {/* 头像占位 */}
            <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold ${isActive ? 'bg-emerald-500 text-emerald-950' : 'bg-zinc-700 text-zinc-200'
                    }`}
            >
                {player.name.slice(0, 1)}
            </div>

            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                    <span className="truncate font-bold">{player.name}</span>
                    {isMe && <Chip className="bg-emerald-500/20 text-emerald-300">你</Chip>}
                    {tags.isDealer && <Chip className="bg-white text-zinc-900">D</Chip>}
                    {tags.isSmallBlind && <Chip className="bg-sky-500/20 text-sky-300">SB</Chip>}
                    {tags.isBigBlind && <Chip className="bg-indigo-500/20 text-indigo-300">BB</Chip>}
                    {player.allIn && <Chip className="bg-rose-500/20 text-rose-300">全押</Chip>}
                    {player.folded && <Chip className="bg-zinc-700 text-zinc-400">弃牌</Chip>}
                    {player.sittingOut && !player.folded && (
                        <Chip className="bg-zinc-700 text-zinc-400">暂离</Chip>
                    )}
                    {showConnection && !player.connected && (
                        <Chip className="bg-amber-500/20 text-amber-300">离线</Chip>
                    )}
                </div>
                <div className="mt-0.5 text-sm text-zinc-400">
                    筹码 <span className="font-semibold text-zinc-200">{player.chips}</span>
                </div>
            </div>

            {/* 本轮下注 */}
            {player.bet > 0 && (
                <div className="flex shrink-0 flex-col items-end">
                    <span className="text-xs text-zinc-500">本轮</span>
                    <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-sm font-bold text-amber-300">
                        {player.bet}
                    </span>
                </div>
            )}
        </div>
    );
}

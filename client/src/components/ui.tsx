import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useEffect } from 'react';

type Variant = 'primary' | 'danger' | 'neutral' | 'amber' | 'ghost';

const variants: Record<Variant, string> = {
    primary: 'bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-emerald-950',
    danger: 'bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white',
    amber: 'bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-amber-950',
    neutral: 'bg-zinc-700 hover:bg-zinc-600 active:bg-zinc-800 text-zinc-100',
    ghost: 'bg-zinc-800/60 hover:bg-zinc-700/60 text-zinc-200 border border-zinc-700',
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    full?: boolean;
}

export function Button({ variant = 'neutral', full, className = '', ...rest }: BtnProps) {
    return (
        <button
            {...rest}
            className={`select-none rounded-2xl px-4 py-3 text-base font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${variants[variant]
                } ${full ? 'w-full' : ''} ${className}`}
        />
    );
}

export function BottomSheet({
    open,
    onClose,
    title,
    children,
}: {
    open: boolean;
    onClose: () => void;
    title?: ReactNode;
    children: ReactNode;
}) {
    useEffect(() => {
        if (open) {
            const prev = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = prev;
            };
        }
    }, [open]);

    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
            <div className="relative max-h-[88vh] overflow-y-auto rounded-t-3xl border-t border-zinc-700 bg-zinc-900 px-5 pb-8 pt-3 safe-b animate-[slideUp_.2s_ease]">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-zinc-600" />
                {title && (
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-lg font-bold">{title}</h2>
                        <button onClick={onClose} className="rounded-full p-1 text-zinc-400 hover:text-white">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                        </button>
                    </div>
                )}
                {children}
            </div>
        </div>
    );
}

export function Stepper({
    value,
    onChange,
    step = 1,
    min = 0,
    max = 99999999,
}: {
    value: number;
    onChange: (v: number) => void;
    step?: number;
    min?: number;
    max?: number;
}) {
    const clamp = (v: number) => Math.min(max, Math.max(min, v));
    return (
        <div className="flex items-center gap-2">
            <button
                onClick={() => onChange(clamp(value - step))}
                className="h-11 w-11 shrink-0 rounded-xl bg-zinc-700 text-2xl font-bold active:bg-zinc-600"
            >
                −
            </button>
            <input
                type="number"
                inputMode="numeric"
                value={value}
                onChange={(e) => onChange(clamp(Number(e.target.value) || 0))}
                className="w-full min-w-0 rounded-xl bg-zinc-800 px-3 py-2.5 text-center text-lg font-bold outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
                onClick={() => onChange(clamp(value + step))}
                className="h-11 w-11 shrink-0 rounded-xl bg-zinc-700 text-2xl font-bold active:bg-zinc-600"
            >
                +
            </button>
        </div>
    );
}

export function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
    return (
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${className}`}>
            {children}
        </span>
    );
}

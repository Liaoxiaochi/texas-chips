import { useEffect, useRef } from 'react';
import QRCodeLib from 'qrcode';

// 在本地离线生成二维码（不依赖任何外部网络），用于好友扫码进房。
export default function QR({ text, size = 168 }: { text: string; size?: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        QRCodeLib.toCanvas(el, text, {
            width: size,
            margin: 1,
            color: { dark: '#0a0a0a', light: '#ffffff' },
        }).catch(() => {
            /* 生成失败时静默处理，仍可用房间号手动加入 */
        });
    }, [text, size]);
    return <canvas ref={ref} width={size} height={size} className="block rounded-lg" />;
}

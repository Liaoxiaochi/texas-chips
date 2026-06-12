// 德州筹码 Service Worker
// 作用：让网页"添加到主屏幕"后像 App 一样使用，单人记分模式可离线运行。
// 策略：导航走 network-first（联网拿最新，断网回退缓存的首页）；
//       静态资源走 cache-first（Vite 文件名带 hash，内容不变可放心缓存）；
//       /socket.io 与 /api 实时通信不缓存。
const CACHE = 'texas-chips-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_SHELL).catch(() => { })));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const { request } = e;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.pathname.startsWith('/socket.io') || url.pathname.startsWith('/api')) return;

    if (request.mode === 'navigate') {
        e.respondWith(
            fetch(request)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(CACHE).then((c) => c.put('/index.html', copy));
                    return res;
                })
                .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
        );
        return;
    }

    e.respondWith(
        caches.match(request).then(
            (cached) =>
                cached ||
                fetch(request)
                    .then((res) => {
                        if (res.ok && url.origin === location.origin) {
                            const copy = res.clone();
                            caches.open(CACHE).then((c) => c.put(request, copy));
                        }
                        return res;
                    })
                    .catch(() => cached)
        )
    );
});

const CACHE_NAME = 'air-quality-pwa-cache-v1';
const urlsToCache = [
    '/',
    '/index.html',
    '/app.js',
    '/manifest.json',
    'https://cdn.jsdelivr.net/npm/bulma@0.9.3/css/bulma.min.css',
    '/icon-192.png', // 確保這些圖示檔案存在
    '/icon-512.png'
];

// 安裝 Service Worker 並快取資源
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache);
            })
    );
});

// 攔截請求並使用快取 (Cache-Only Strategy for Static Assets)
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // 快取命中 - 返回快取中的資源
                if (response) {
                    return response;
                }
                // 快取未命中 - 進行網路請求
                return fetch(event.request);
            })
    );
});

// 清理舊的快取
self.addEventListener('activate', event => {
    const cacheWhitelist = [CACHE_NAME];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});
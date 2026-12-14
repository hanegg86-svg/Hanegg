// sw.js - Service Worker for Han Vocab & Learning Games (Phase 1 v7)
const CACHE_NAME = 'han-vocab-cache-v8';

const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './ui-effects.js',
    './core.js',
    './daily-mission.js',
    './quest-shop.js',
    './minigames-main.js',
    './game-vocab.js',
    './game-math.js',
    './game-td.js',
    './game-number-dungeon.js',
    './game-farm.js',
    './mario.png',
    './luigi.png',
    './peach.png',
    './rosalina.png',
    './mushroom.png',
    './turtle.png',
    './boss.png'
];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        }).catch((err) => {
            console.warn('[Service Worker] Pre-cache failed for some assets:', err);
        })
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const requestUrl = new URL(event.request.url);

    if (
        event.request.method !== 'GET' ||
        requestUrl.origin !== self.location.origin ||
        requestUrl.pathname.includes('/v1beta/models') ||
        requestUrl.hostname.includes('firebaseio.com') ||
        requestUrl.hostname.includes('googleapis.com')
    ) {
        return;
    }

    const isCodeOrDoc =
        event.request.mode === 'navigate' ||
        requestUrl.pathname === '/' ||
        requestUrl.pathname.endsWith('/') ||
        requestUrl.pathname.endsWith('.html') ||
        requestUrl.pathname.endsWith('.js') ||
        requestUrl.pathname.endsWith('.css') ||
        requestUrl.pathname.endsWith('.json');

    if (isCodeOrDoc) {
        // Network-First: always get fresh code/HTML when online, fallback to cache if offline
        event.respondWith(
            fetch(event.request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    const copy = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                }
                return networkResponse;
            }).catch(() => {
                return caches.match(event.request, { ignoreSearch: true });
            })
        );
        return;
    }

    // Cache-First for images & static assets
    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const cachedResponse = await cache.match(event.request, { ignoreSearch: true });
            if (cachedResponse) return cachedResponse;
            const networkResponse = await fetch(event.request);
            if (networkResponse && networkResponse.status === 200) {
                cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
        })
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.action === 'skipWaiting') {
        self.skipWaiting();
    } else if (event.data && event.data.action === 'clearCache') {
        event.waitUntil(
            caches.keys().then((cacheNames) =>
                Promise.all(cacheNames.map((cache) => caches.delete(cache)))
            )
        );
    }
});

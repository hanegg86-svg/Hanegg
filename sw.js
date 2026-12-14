// sw.js - Service Worker for Han Vocab & Learning Games (Phase 1)
const CACHE_NAME = 'han-vocab-cache-v5';

// รายการไฟล์ที่ต้องการทำ Pre-cache (ตัด game-plant.js และ game-rpg.js ออกแล้ว)
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './ui-effects.js',
    './core.js',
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

// 1. ติดตั้ง Service Worker และบังคับเปิดใช้งานทันที
self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[Service Worker] Caching app shell & active minigames v5');
            return cache.addAll(ASSETS_TO_CACHE);
        }).catch((err) => {
            console.warn('[Service Worker] Pre-cache failed for some assets:', err);
        })
    );
});

// 2. ล้างแคชเวอร์ชันเก่าทั้งหมดทันทีที่ Activate และเข้าควบคุมหน้าเว็บทันที
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        console.log('[Service Worker] Deleting old cache completely:', cache);
                        return caches.delete(cache);
                    }
                })
            );
        }).then(() => {
            return self.clients.claim();
        }).then(() => {
            return self.clients.matchAll().then((clients) => {
                clients.forEach((client) => {
                    client.postMessage({ action: 'cacheUpdated', version: CACHE_NAME });
                });
            });
        })
    );
});

// 3. ดักจับการ Request ไฟล์ (Stale-While-Revalidate)
self.addEventListener('fetch', (event) => {
    const requestUrl = new URL(event.request.url);

    // ข้ามการแคชสำหรับ Firebase Realtime Database, Gemini API และบริการภายนอก
    if (
        event.request.method !== 'GET' ||
        requestUrl.origin !== self.location.origin ||
        requestUrl.pathname.includes('/v1beta/models') ||
        requestUrl.hostname.includes('firebaseio.com') ||
        requestUrl.hostname.includes('googleapis.com')
    ) {
        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const cachedResponse = await cache.match(event.request);

            const fetchPromise = fetch(event.request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    cache.put(event.request, networkResponse.clone());
                }
                return networkResponse;
            }).catch(() => {
                return cachedResponse;
            });

            return cachedResponse || fetchPromise;
        })
    );
});

// 4. รับคำสั่งล้างแคชแบบ Manual จากหน้าต่างตั้งค่าผู้ปกครอง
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

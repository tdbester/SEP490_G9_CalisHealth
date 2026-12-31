/* CalisHealth service worker — tối giản cho PWA/installability.
 * Mục đích chính: đáp ứng điều kiện fetch handler của Chrome để phát sinh
 * `beforeinstallprompt`, đồng thời cache tĩnh an toàn (không cache API/media,
 * không cache HTML lâu dài gây stale app sau deploy). */
const CACHE_NAME = "calis-pwa-v1";
const STATIC_ASSETS = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // API/media/video luôn đi thẳng mạng, không qua cache.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/media/")) return;

  // Điều hướng SPA: network-first, cache bản HTML vừa tải để offline có fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          return response;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }

  // Asset tĩnh (JS/CSS bundle đã hash, icon, manifest): cache-first. Bundle
  // Vite có hash trong tên nên không lo stale sau deploy.
  if (url.pathname.startsWith("/assets/") || /\.(png|css|js|webmanifest|woff2|svg)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});

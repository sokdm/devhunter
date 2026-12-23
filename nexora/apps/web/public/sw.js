/* Nexora PWA shell cache. Never persist API responses or account pages. */
const CACHE = "nexora-public-shell-v2";
const STATIC_ASSETS = new Set(["/manifest.webmanifest", "/logo.png", "/icon-512.png", "/apple-touch-icon.png"]);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(["/offline", ...STATIC_ASSETS])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("nexora-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (STATIC_ASSETS.has(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
    return;
  }

  // Only cache public, logged-out routes. Private app pages and API data are
  // always network-only; offline visits fall back to the static offline page.
  if (request.mode === "navigate") {
    const publicRoute = url.pathname === "/" || /^\/(about|features|categories|how-it-works|competitions|community-overview|faq|contact|privacy|terms|guidelines|login|register|offline)\/?$/.test(url.pathname);
    event.respondWith(fetch(request).then((response) => {
      const cacheable = publicRoute && response.ok && response.headers.get("cache-control")?.toLowerCase().includes("private") !== true;
      if (cacheable) void caches.open(CACHE).then((cache) => cache.put(request, response.clone()));
      return response;
    }).catch(() => publicRoute ? caches.match(request).then((cached) => cached ?? caches.match("/offline")) : caches.match("/offline")));
  }
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

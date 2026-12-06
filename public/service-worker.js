const CACHE_NAME = "DUMBDO_PWA_CACHE_V4";
const ASSETS_TO_CACHE = [];

// Strategy:
//  - app shell (documents, scripts, styles, manifests): network-first, so a
//    deploy is picked up on the next load without clearing caches; the cache
//    is only a fallback when offline
//  - images: cache-first (rarely change, saves bandwidth)
//  - /api/*: never cached
const SHELL_DESTINATIONS = new Set(["document", "script", "style", "manifest"]);

const preload = async () => {
  const cache = await caches.open(CACHE_NAME);
  try {
    // Bypass the HTTP cache so a fresh deploy is precached immediately
    const response = await fetch("/asset-manifest.json", { cache: "no-store" });
    const assets = await response.json();
    ASSETS_TO_CACHE.push(...assets.filter((url) => !url.startsWith("/api/")));
    await cache.addAll(ASSETS_TO_CACHE.map((url) => new Request(url, { cache: "no-store" })));
  } catch (error) {
    console.warn("Precache failed:", error);
  }
};

globalThis.addEventListener("install", (event) => {
  event.waitUntil(preload().then(() => self.skipWaiting()));
});

globalThis.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Purge caches from previous service worker versions
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
    await clients.claim();
  })());
});

globalThis.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // always go to network

  if (SHELL_DESTINATIONS.has(request.destination)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
  }
  return response;
}

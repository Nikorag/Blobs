// Lets the home screen and CPU games open with no connection. Online play always goes to the network.
const PAGES = "blobs-pages-1";
const FILES = "blobs-files-1";
const OFFLINE_PAGES = ["/", "/solo"];
const MAX_FILES = 250;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const files = await caches.open(FILES);
      for (const path of OFFLINE_PAGES) {
        const res = await fetch(path, { cache: "no-cache" });
        if (!res.ok) throw new Error(`${path} ${res.status}`);
        const html = await res.clone().text();
        await pages.put(path, res);
        // The page's own scripts, styles and fonts.
        const urls = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? []);
        await Promise.all([...urls].map((url) => files.add(url).catch(() => {})));
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("blobs-") && name !== PAGES && name !== FILES) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

async function page(request, path) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    if (res.ok && !res.redirected && OFFLINE_PAGES.includes(path)) await cache.put(path, res.clone());
    return res;
  } catch (err) {
    const saved = await cache.match(path);
    if (saved) return saved;
    throw err;
  }
}

/** Hashed build files never change, so the saved copy is always right. */
async function hashed(request) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.status === 200) {
    await cache.put(request, res.clone());
    // Drop the oldest once builds pile up.
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_FILES)).map((key) => cache.delete(key)));
  }
  return res;
}

/** Artwork and audio: use the saved copy straight away and freshen it in the background. */
async function media(event) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(event.request);
  const fresh = fetch(event.request).then(async (res) => {
    if (res.status === 200) await cache.put(event.request, res.clone());
    return res;
  });
  if (!saved) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return saved;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(page(request, url.pathname));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(hashed(request));
  else if (/^\/(art|audio|icons)\//.test(url.pathname)) event.respondWith(media(event));
});

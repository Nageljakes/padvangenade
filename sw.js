/* Pad van Genade service worker.
   Offline-first: the entire app shell, data bundles, ES modules, icons, and
   South African artwork are precached on install. Everything else is served
   cache-first with a background refresh so the site works reliably offline. */

const VERSION = "pvg-v6";
const BIBLE_CACHE = "pvg-bible-v1";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./app/css/app.css",
  "./app/js/app.js",
  "./app/js/bible.js",
  "./app/js/i18n.js",
  "./app/js/store.js",
  "./app/js/breathe.js",
  "./app/js/share-card.js",
  "./data/content.json",
  "./data/daily.json",
  "./data/journeys.json",
  "./data/prayers.json",
  "./data/treasury.json",
  "./data/help.json",
  "./data/bible/index.json",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable.png",
  "./assets/img/credits.json",
  "./assets/img/drakensberg.webp",
  "./assets/img/drakensberg.jpg",
  "./assets/img/tablemount.webp",
  "./assets/img/tablemount.jpg",
  "./assets/img/sunflowers.webp",
  "./assets/img/sunflowers.jpg",
  "./assets/img/springbok.webp",
  "./assets/img/springbok.jpg",
  "./assets/img/karoo-sunrise.webp",
  "./assets/img/karoo-sunrise.jpg",
  "./assets/img/fynbos-dawn.webp",
  "./assets/img/fynbos-dawn.jpg",
  "./assets/img/highveld-clearing.webp",
  "./assets/img/highveld-clearing.jpg",
  "./assets/img/sanctuary-light.webp",
  "./assets/img/sanctuary-light.jpg",
  "./assets/img/og-share.webp",
  "./assets/img/og-share.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) =>
        Promise.all(
          SHELL.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => {})
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("pvg-") && k !== VERSION && k !== BIBLE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function targetCacheFor(url) {
  if (url.pathname.includes("/data/bible/") && !url.pathname.endsWith("/data/bible/index.json")) {
    return BIBLE_CACHE;
  }
  return VERSION;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const reqUrl = new URL(req.url);
  if (req.method !== "GET" || reqUrl.origin !== self.location.origin) {
    return;
  }

  const cacheName = targetCacheFor(reqUrl);

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        event.waitUntil(
          fetch(req)
            .then(
              (res) =>
                res.ok && caches.open(cacheName).then((c) => c.put(req, res.clone()))
            )
            .catch(() => {})
        );
        return hit;
      }
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(cacheName).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          req.mode === "navigate"
            ? caches.match("./index.html")
            : Response.error()
        );
    })
  );
});

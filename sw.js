/* Service Worker for offline mobile reading (Network-First for reports & catalog) */
const CACHE_NAME = "insight-weekly-4a8ffc850e";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/portal.css",
  "./assets/portal.js",
  "./assets/analytics.js",
  "./assets/reader_inject.css",
  "./assets/reader_inject.js",
  "./assets/favicon.svg",
  "./assets/logo-mark.svg",
  "./assets/apple-touch-icon-v2.png",
  "./assets/icon-192-v2.png",
  "./assets/icon-512-v2.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const acceptHeader = req.headers.get("accept") || "";
  const isNavOrHtml =
    req.mode === "navigate" ||
    acceptHeader.includes("text/html") ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/");
  const isDynamic =
    isNavOrHtml ||
    url.pathname.endsWith(".json") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css");
  if (isDynamic) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((cached) => {
            if (cached) return cached;
            if (isNavOrHtml) return caches.match("./index.html");
            return new Response("", { status: 503, statusText: "Offline" });
          })
        )
    );
  } else {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      }))
    );
  }
});

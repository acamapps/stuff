const CACHE_NAME = "mgt-cache-v3";
const ASSETS = [
  "./mgt.html",
  "./manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    const isMgtPage = url.pathname.endsWith("/mgt.html") || url.pathname === "/mgt.html";

    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && isMgtPage) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./mgt.html", copy));
          }
          return response;
        })
        .catch(async () => {
          if (isMgtPage) {
            return (await caches.match("./mgt.html")) || Response.error();
          }
          return (await caches.match(event.request)) || Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached || new Response("Offline", { status: 503, statusText: "Offline" }));

      return cached || networkFetch;
    })
  );
});

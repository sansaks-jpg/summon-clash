/* =========================================================================
   SUMMON CLASH — Service Worker (Instant Install + Safe Runtime Cache)
   Avoids blocking SW install on the 11MB singlefile index.html bundle.
   ========================================================================= */
const CACHE_NAME = "summon-clash-vite-pwa-v3";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .catch(() => {})
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first, lazily cache index.html for offline fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put("./index.html", copy))
              .catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches
            .match("./index.html")
            .then((cached) => cached || Response.error())
            .catch(() => Response.error()),
        ),
    );
    return;
  }

  // Static assets (manifest, icons, etc.): cache-first with safe background fill
  event.respondWith(
    caches
      .match(req)
      .catch(() => undefined)
      .then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              const copy = res.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(req, copy))
                .catch(() => {});
            }
            return res;
          })
          .catch(() => Response.error());
      }),
  );
});

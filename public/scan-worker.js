// Opens the scanner page from the phone when there is no internet. The page itself decides what is kept.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  const kept = () => caches.match(url.origin + url.pathname + (request.mode === "navigate" ? "" : url.search));
  // The newest version when there is internet, the kept one when there isn't.
  event.respondWith(fetch(request).catch(async () => (await kept()) ?? Response.error()));
});

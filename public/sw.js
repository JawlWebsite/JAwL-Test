// Only cache the public icons. Authentication callbacks, application bundles,
// photos, API responses and all navigation are network-only.
const scope = self.registration.scope;
const icons = ["jawl-192.png", "jawl-512.png"].map(
  (name) => new URL(name, scope).href,
);
const cacheName = "jawl-icons-v2-" + scope;
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(icons)));
});
self.addEventListener("activate", (event) => {
  // Remove this site's icons from before the coin logo.
  event.waitUntil(caches.delete("jawl-icons-v1-" + scope));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.destination !== "image" ||
    !icons.includes(request.url)
  )
    return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (cache) => (await cache.match(request)) || fetch(request)),
  );
});

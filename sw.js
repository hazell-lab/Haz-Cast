// hazcast service worker
// keeps the app itself available offline. weather data is not cached here,
// the app saves its own copy of the last forecast per place and labels it as saved data

const version = "hazcast-v3";

const appFiles = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/weather-core.js",
  "./js/words.js",
  "./js/script.js",
  "./manifest.webmanifest",
  "./assets/fonts/archivo-latin.woff2",
  "./assets/icons/favicon.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(version)
      .then((cache) => cache.addAll(appFiles))
      .then(() => self.skipWaiting())
  );
});

// remove caches from older versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== version).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // map tiles, weather, alerts and radar go straight to the network
  if (url.origin !== self.location.origin) return;

  // the fonts do not change, so use the copy. a new font needs a new version above
  if (url.pathname.includes("/assets/fonts/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // app files: try the network first so updates show up, fall back to the copy
  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(version);

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    // shared links have a query, so match the page without it
    const saved = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
    return saved || (request.mode === "navigate" ? cache.match("./") : Response.error());
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(version);
  const saved = await cache.match(request);
  if (saved) return saved;

  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

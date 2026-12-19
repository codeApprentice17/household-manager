// Network first, so a reachable server always wins; the saved copy is for when it is not
const CACHE = "shopping-list-v24";
const FILES = [
  "./",
  "index.html",
  "history.html",
  "spending.html",
  "recurring.html",
  "pantry.html",
  "recipes.html",
  "account.html",
  "shared.html",
  "styles.css",
  "manifest.webmanifest",
  "src/account.js",
  "src/app.js",
  "src/barcode.js",
  "src/budgets.js",
  "src/cloud-boot.js",
  "src/cloud.js",
  "src/common.js",
  "src/export.js",
  "src/firebase-config.js",
  "src/facts-panel.js",
  "src/history-page.js",
  "src/household.js",
  "src/import.js",
  "src/pantry-page.js",
  "src/pantry.js",
  "src/pwa.js",
  "src/product-facts.js",
  "src/recipes-page.js",
  "src/recipes.js",
  "src/recurring-page.js",
  "src/recurring.js",
  "src/share.js",
  "src/shared-page.js",
  "src/shopping-list.js",
  "src/sidebar.js",
  "src/spending-page.js",
  "src/spending.js",
  "src/sync.js",
  // The sign-in and database library, so the installed app still starts offline
  // The barcode scanner, so scanning works with a poor signal in a store
  "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js",
  "https://fastly.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/reader/zxing_reader.wasm",
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png"
];
const URLS = new Set(FILES.map((file) => new URL(file, self.location).href));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("shopping-list-") && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

async function respond(request, url) {
  const cache = await caches.open(CACHE);
  try {
    // "no-cache" asks the server whether the browser's own copy is still current
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) {
      await cache.put(url, response.clone());
    }
    return response;
  } catch (error) {
    const saved = await cache.match(url);
    if (saved) {
      return saved;
    }
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  url.search = "";
  if (event.request.method === "GET" && URLS.has(url.href)) {
    event.respondWith(respond(event.request, url.href));
  }
});

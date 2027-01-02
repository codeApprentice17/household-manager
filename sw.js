// Network first, so a reachable server always wins; the saved copy is for when it is not
const CACHE = "shopping-list-1.0.0";
const FILES = [
  "./",
  "index.html",
  "cashflow.html",
  "income.html",
  "history.html",
  "spending.html",
  "recurring.html",
  "pantry.html",
  "recipes.html",
  "mealplan.html",
  "nutrition.html",
  "nutrition-foods.html",
  "nutrition-targets.html",
  "account.html",
  "shared.html",
  "styles.css",
  "styles/account.css",
  "styles/base.css",
  "styles/finances.css",
  "styles/food.css",
  "styles/history.css",
  "styles/mealplan.css",
  "styles/navigation.css",
  "styles/nutrition.css",
  "styles/pantry.css",
  "styles/recipes.css",
  "styles/recurring.css",
  "styles/responsive.css",
  "styles/scanner.css",
  "styles/shopping-list.css",
  "styles/spending.css",
  "styles/steps.css",
  "styles/tutorial.css",
  "manifest.webmanifest",
  "src/cloud/account.js",
  "src/ui/install.js",
  "src/cloud/cloud-boot.js",
  "src/cloud/cloud.js",
  "src/cloud/firebase-config.js",
  "src/cloud/household.js",
  "src/cloud/sync.js",
  "src/cloud/token.js",
  "src/extensions/current.js",
  "src/extensions/enabled.js",
  "src/extensions/goals.js",
  "src/extensions/tutorials.js",
  "src/extensions/registry.js",
  "src/extensions/summaries.js",
  "src/data/budgets.js",
  "src/data/changelog.js",
  "src/data/cashflow.js",
  "src/data/export.js",
  "src/data/format.js",
  "src/data/import.js",
  "src/data/income.js",
  "src/data/keys.js",
  "src/data/mealplan.js",
  "src/data/food-migration.js",
  "src/data/availability.js",
  "src/data/food-store.js",
  "src/ui/store-field.js",
  "src/data/recipe-foods.js",
  "src/data/foods.js",
  "src/data/undo.js",
  "src/data/units.js",
  "src/data/nutrition.js",
  "src/data/pantry.js",
  "src/data/practice.js",
  "src/data/product-facts.js",
  "src/data/recipes.js",
  "src/data/recurring.js",
  "src/data/share.js",
  "src/data/shopping-list.js",
  "src/data/spending.js",
  "src/data/storage.js",
  "src/pages/account-page.js",
  "src/pages/cashflow-page.js",
  "src/pages/history-page.js",
  "src/pages/income-page.js",
  "src/pages/list-page.js",
  "src/pages/mealplan-page.js",
  "src/pages/nutrition-foods-page.js",
  "src/pages/nutrition-page.js",
  "src/pages/nutrition-targets-page.js",
  "src/pages/pantry-page.js",
  "src/pages/recipes-page.js",
  "src/pages/recipes/food-picker.js",
  "src/pages/recipes/form.js",
  "src/pages/recipes/shared-offer.js",
  "src/pages/recipes/view.js",
  "src/pages/recurring-income.js",
  "src/pages/recurring-page.js",
  "src/pages/shared-page.js",
  "src/pages/spending-page.js",
  "src/pwa.js",
  "src/ui/added-foods.js",
  "src/ui/autocomplete.js",
  "src/ui/barcode.js",
  "src/ui/dom.js",
  "src/ui/edit-form.js",
  "src/ui/facts-panel.js",
  "src/ui/first-run.js",
  "src/ui/log-serving.js",
  "src/ui/nav.js",
  "src/ui/news.js",
  "src/ui/notices.js",
  "src/ui/nutrient-fields.js",
  "src/ui/row-actions.js",
  "src/ui/save-file.js",
  "src/ui/sidebar.js",
  "src/ui/steps.js",
  "src/ui/toast.js",
  "src/ui/tutorial.js",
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

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");
const PAGES = ["index.html", "cashflow.html", "income.html", "history.html", "spending.html", "recurring.html", "pantry.html", "recipes.html", "mealplan.html", "nutrition.html", "nutrition-foods.html", "nutrition-targets.html", "account.html", "shared.html"];
const ORIGIN = "http://localhost/app/";

test("every page links the manifest and icons and registers the service worker", () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.match(html, /rel="manifest" href="manifest.webmanifest"/, page);
    assert.match(html, /rel="apple-touch-icon" href="icons\/apple-touch-icon.png"/, page);
    assert.match(html, /src="src\/pwa.js"/, page);
  }
});

test("the manifest describes a standalone app with icons of the stated sizes", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./index.html");
  for (const { src, sizes } of manifest.icons) {
    const png = readFileSync(new URL(src, root));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
});

// Runs sw.js against a stand-in cache and network
function startWorker() {
  const listeners = {};
  const saved = new Map();
  const network = { online: true };
  const absolute = (request) => new URL(request.url ?? request, ORIGIN).href;
  const cache = {
    addAll: async (requests) => requests.forEach((request) => saved.set(absolute(request), "installed copy")),
    put: async (url, response) => saved.set(url, response.body),
    match: async (url) => (saved.has(url) ? { body: saved.get(url) } : undefined)
  };
  vm.runInNewContext(read("sw.js"), {
    URL,
    Request: class {
      constructor(url) {
        this.url = url;
      }
    },
    self: {
      location: new URL("sw.js", ORIGIN),
      addEventListener: (type, listener) => (listeners[type] = listener),
      skipWaiting: async () => {},
      clients: { claim: async () => {} }
    },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: async () => {
      if (!network.online) {
        throw new Error("offline");
      }
      return { ok: true, body: "from the server", clone: () => ({ body: "from the server" }) };
    }
  });

  return {
    saved,
    network,
    async install() {
      let done;
      listeners.install({ waitUntil: (promise) => (done = promise) });
      await done;
    },
    get(path) {
      let answer;
      listeners.fetch({ request: { url: new URL(path, ORIGIN).href, method: "GET" }, respondWith: (promise) => (answer = promise) });
      return answer;
    }
  };
}

test("installing saves every page, script and icon the app needs", async () => {
  const worker = startWorker();
  await worker.install();

  const needed = ["", ...PAGES, "styles.css", "manifest.webmanifest"];
  for (const folder of ["src", "styles", "icons"]) {
    const entries = readdirSync(new URL(folder, root), { recursive: true });
    needed.push(...entries.filter((name) => name.includes(".")).map((name) => `${folder}/${name}`));
  }
  const scanner = [
    "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js",
    "https://fastly.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/reader/zxing_reader.wasm"
  ];
  const library = ["app", "auth", "firestore"].map((part) => `https://www.gstatic.com/firebasejs/13.5.1/firebase-${part}.js`);
  assert.deepEqual([...worker.saved.keys()].sort(), [...needed.map((file) => ORIGIN + file), ...scanner, ...library].sort());
  assert.ok(needed.every((file) => existsSync(new URL(file, root))));
});

test("the server's copy is used when reachable and the saved copy when not", async () => {
  const worker = startWorker();
  await worker.install();

  assert.equal((await worker.get("history.html")).body, "from the server");
  worker.network.online = false;
  assert.equal((await worker.get("history.html?v=2")).body, "from the server");
  assert.equal((await worker.get("spending.html")).body, "installed copy");
  assert.equal(worker.get("something-else.txt"), undefined);
});

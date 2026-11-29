// Offline support: app shell precached, CDN libs + fonts cached on first use.
const VERSION = "bignotes-app-v2.0.0";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./css/product.css",
  "./js/app.js",
  "./js/db.js",
  "./js/config.js",
  "./js/ui.js",
  "./js/fsrs.js",
  "./js/pdf.js",
  "./js/ai.js",
  "./js/views/common.js",
  "./js/views/today.js",
  "./js/views/library.js",
  "./js/views/doc.js",
  "./js/views/qbank.js",
  "./js/views/cards.js",
  "./js/views/cases.js",
  "./js/views/focus.js",
  "./js/views/notes.js",
  "./js/views/match.js",
  "./js/views/bulk.js",
  "./js/labs.js",
  "./js/intro.js",
  "./js/profile.js",
  "./js/wording.js",
  "./js/demo.js",
  "./js/i18n.js",
  "./js/cloud.js",
  "./js/cloud-config.js",
  "./js/sync.js",
  "./js/print.js",
  "./js/views/welcome.js",
  "./js/views/teacher.js",
  "./js/views/student.js",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/fonts/fonts.json",
  "./assets/fonts/Surgena-SemiBold.ttf",
];
const RUNTIME_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== "bignotes-runtime").map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache AI calls
  if (url.hostname.includes("generativelanguage.googleapis.com")) return;

  // CDN + fonts: cache-first
  if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open("bignotes-runtime").then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok || res.type === "opaque") c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // Same-origin shell: network-first (updates show up immediately), cache when offline
  if (url.origin === location.origin) {
    e.respondWith(
      caches.open(VERSION).then(async (c) => {
        try {
          const res = await fetch(req, { cache: "no-cache" });
          if (res.ok) c.put(req, res.clone());
          return res;
        } catch {
          return (await c.match(req, { ignoreSearch: true })) || c.match("./index.html");
        }
      })
    );
  }
});

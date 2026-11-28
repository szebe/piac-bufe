// App-shell cache for the web/iPhone version (data itself is cached by Firestore)
const CACHE = "bufe-__VERSION__";
const SHELL = ["./", "index.html", "firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js", "firebase-config.js", "manifest.webmanifest", "icon-192.png", "logo.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // a (titkosított) app-letöltést nem tároljuk el – nagy, és mindig a legfrissebb kell
  if (/PiacBufe\.apk/.test(u.pathname)) return;
  // network first (so updates arrive immediately), cache as offline fallback
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match("index.html"))));
});

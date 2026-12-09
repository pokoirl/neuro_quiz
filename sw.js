// Offline cache. With signal: the app's code and page come fresh from the site (latest version at once);
// without signal: everything comes from the copy on the phone.
// figures-26.js (14 MB figures) is kept from the previous copy when there is one; if it is missing, the next opening with signal saves it.
const CACHE = 'neuroquiz-2.7.1';
const SMALL = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const BIG = 'figures-26.js';
const get = f => fetch(new Request(f, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(f); return r; });
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // the small files must all arrive (a few kB): the new version only installs with them
    await Promise.all(SMALL.map(f => get(f).then(r => c.put(f, r))));
    // the figures: reuse the copy already on the phone, otherwise try to download — a weak signal no longer blocks the install
    const old = await caches.match(BIG, { ignoreSearch: true });
    if (old) await c.put(BIG, old);
    else await get(BIG).then(r => c.put(BIG, r)).catch(() => {});
  })());
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('neuroquiz-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const FRESH = /\/(index\.html|app\.js|manifest\.webmanifest)?$/;   // small files: network first
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate' || FRESH.test(url.pathname)) {
    e.respondWith(Promise.race([
      fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {})); } return r; }),
      new Promise((_, no) => setTimeout(no, 4000))                // weak signal: don't wait more than 4 s
    ]).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && await caches.match('index.html')) || fetch(req)));
    return;
  }
  // everything else (figures-26.js, icons): from the phone; anything missing is downloaded once and saved, so the copy repairs itself
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
    // waitUntil: the phone must keep this worker alive until the copy is fully written (14 MB takes a while on 4G)
    if (r.ok) { const cp = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(url.pathname.endsWith('/' + BIG) ? BIG : req, cp)).catch(() => {})); }
    return r;
  })));
});

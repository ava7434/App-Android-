// Service worker: l'app funziona anche senza connessione.
// Strategia: risponde subito dalla cache e aggiorna in background.
const CACHE = 'carte-v7';
const LOGOS = 'carte-loghi-3';
const ASSETS = [
  './', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest',
  'vendor/JsBarcode.all.min.js', 'vendor/qrcode.js', 'vendor/zxing.min.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== LOGOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Loghi dei negozi: una volta scaricati restano sul telefono (anche offline)
  const isLogo = (url.hostname === 'www.google.com' && url.pathname === '/s2/favicons') ||
    url.hostname === 'icons.duckduckgo.com';
  if (req.method === 'GET' && isLogo) {
    e.respondWith(caches.open(LOGOS).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      // Solo risposte leggibili: una copia "opaca" impedirebbe poi di leggere i colori del logo
      if (res.ok && res.type !== 'opaque') cache.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const key = req.mode === 'navigate' ? 'index.html' : req;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(key, { ignoreSearch: true });
      // no-cache: chiede sempre al server se c'è una versione nuova (risposta veloce se non c'è)
      const network = fetch(req, { cache: 'no-cache' })
        .then((res) => { if (res.ok) cache.put(key, res.clone()); return res; })
        .catch(() => cached);
      if (cached) { e.waitUntil(network); return cached; }
      return network;
    }),
  );
});

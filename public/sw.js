'use strict';
// Service worker: permite instalar la app, abrirla sin conexión y recibir notificaciones.
const VERSION = 'mc-v9';
// Rutas relativas al lugar donde está instalada la app.
const SHELL = ['./', 'index.html', 'styles.css', 'icons.js', 'learn.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const SHELL_URLS = SHELL.map((p) => new URL(p, self.registration.scope).href);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('mc-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/api/')) return; // los datos siempre van al servidor
  // Red primero; si no hay conexión, lo guardado.
  e.respondWith(
    // La página y config.json se piden sin caché HTTP: así una publicación nueva se ve al abrir la app, no 10 minutos después.
    (req.mode === 'navigate' || /\/(index\.html|config\.json)?$/.test(url.pathname) ? fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then((res) => {
      if (res.ok && (SHELL_URLS.includes(url.origin + url.pathname) || url.pathname.includes('/icons/'))) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match(new URL('index.html', self.registration.scope).href) : Response.error()))),
  );
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(data.title || 'Mis cuentas', {
    body: data.body || '',
    tag: data.tag || 'mis-cuentas',
    icon: new URL('icons/icon-192.png', self.registration.scope).href,
    badge: new URL('icons/badge-96.png', self.registration.scope).href,
    vibrate: [200, 100, 200, 100, 300],
    renotify: true,
    silent: false,
    requireInteraction: /^(presupuesto|credito|cuota|seguridad)/.test(data.tag || ''),
    data: { url: self.registration.scope },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.postMessage('refresh'); return c.focus(); }
    return self.clients.openWindow(target);
  }));
});

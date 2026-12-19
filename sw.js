// JaoSaGe offline: a página e as fotos dos exercícios ficam guardadas no celular. A página abre na hora
// (cópia guardada) e a versão nova, quando houver internet, chega na abertura seguinte.
const VERSION = '82db8d181e40';
const SHELL_CACHE = `jaosage-shell-${VERSION}`;
const ASSETS = 'jaosage-assets-v1'; // fotos, fontes e a biblioteca do mapa (mudam pouco)
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './fundo-8f77282e.jpg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('jaosage-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const offline = () => new Response('<!doctype html><meta charset="utf-8"><title>JaoSaGe</title><body style="font-family:sans-serif;background:#0B0E12;color:#F2F5F7;padding:24px">Sem internet na primeira abertura. Conecte uma vez para o app ficar guardado no celular.</body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (r.mode === 'navigate') {
    // cópia guardada na hora; em paralelo, busca a versão nova para a próxima abertura
    const net = fetch(r)
      .then(async (res) => {
        if (res && res.ok) {
          const c = await caches.open(SHELL_CACHE);
          await c.put('./index.html', res.clone());
        }
        return res;
      })
      .catch(() => null);
    e.waitUntil(net);
    e.respondWith(
      caches.open(SHELL_CACHE)
        .then((c) => c.match('./index.html'))
        .then((hit) => hit || net.then((res) => res || offline())),
    );
    return;
  }
  const same = url.origin === self.location.origin;
  const fonts = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  const leaflet = url.hostname === 'cdnjs.cloudflare.com' && url.pathname.includes('/leaflet/');
  if (!same && !fonts && !leaflet) return; // mapa, academias e IA: sempre direto na rede
  e.respondWith(
    caches.match(r).then((hit) => hit || fetch(r).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) {
        const copy = res.clone();
        caches.open(same && /\/(index\.html|manifest\.webmanifest|icons\/)/.test(url.pathname) ? SHELL_CACHE : ASSETS).then((c) => c.put(r, copy));
      }
      return res;
    })),
  );
});

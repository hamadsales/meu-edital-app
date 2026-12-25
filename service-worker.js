/*
 * Service Worker do Meu Edital.
 * Armazena somente os arquivos do aplicativo para permitir a abertura offline.
 * Requisições ao GitHub/API não são interceptadas nem armazenadas em cache.
 */
const CACHE_NAME = "meu-edital-shell-v1";
const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("meu-edital-shell-") && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Não intercepta APIs externas, especialmente a GitHub Contents API.
  if (url.origin !== self.location.origin) return;
  // Não interfere em outros caminhos do mesmo domínio fora deste PWA.
  if (!url.href.startsWith(self.registration.scope)) return;

  if (request.mode === "navigate") {
    // Online: entrega a versão mais recente e atualiza o cache; offline: usa a cópia local.
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(new URL("./index.html", self.registration.scope).href, response.clone());
        }
        return response;
      } catch (error) {
        return (await caches.match(request)) ||
          (await caches.match(new URL("./index.html", self.registration.scope).href));
      }
    })());
    return;
  }

  // Arquivos do app: cache primeiro; se não houver cópia, busca na rede e guarda.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});

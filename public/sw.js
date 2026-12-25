/*
 * Offline support. The page is fetched from the network first, so a new
 * release shows up on the next visit; the cached copy is only used offline.
 * Built files have a hash in their name, so a cached one never goes stale.
 */
const CACHE = 'wfh-optimizer-v1';
// Hashed files are the same for every request, whatever the server's Vary header says.
const MATCH = { ignoreVary: true };
const SCOPE = self.registration.scope;

const assetsIn = html =>
  [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map(match => new URL(match[1], SCOPE).href)
    .filter(url => url.startsWith(SCOPE));

const savePage = async response => {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const wanted = assetsIn(html);
  // Save the files before the page, so the cached page always has what it needs.
  await Promise.all(wanted.map(async url => (await cache.match(url, MATCH)) || cache.add(url)));
  await cache.put(SCOPE, response);
  const stale = (await cache.keys()).filter(({ url }) => url !== SCOPE && !wanted.includes(url));
  await Promise.all(stale.map(request => cache.delete(request)));
};

self.addEventListener('install', event => {
  event.waitUntil(fetch(SCOPE, { cache: 'no-cache' }).then(savePage).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;

  if (request.mode === 'navigate') {
    const network = fetch(request);
    event.waitUntil(network.then(r => (r.ok ? savePage(r.clone()) : undefined)).catch(() => undefined));
    event.respondWith(network.catch(() => caches.match(SCOPE, MATCH)));
    return;
  }
  event.respondWith(caches.match(request, MATCH).then(cached => cached || fetch(request)));
});

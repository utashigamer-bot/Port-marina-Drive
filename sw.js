// Port Marina Drive : les binaires (textures, sons, modèles) sont stockés
// dans le dépôt en base64 texte (.b64) pour pouvoir être publiés par lots.
// Ce service worker les décode à la volée, depuis le même dépôt uniquement.
const MIME = { png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif', ico:'image/x-icon', bin:'application/octet-stream', glb:'model/gltf-binary', m4a:'audio/mp4', wav:'audio/wav', mp3:'audio/mpeg', woff2:'font/woff2', woff:'font/woff' };
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const ext = url.pathname.split('.').pop().toLowerCase();
  if (!MIME[ext]) return;
  e.respondWith((async () => {
    const cache = await caches.open('pmd-bin-v1');
    const hit = await cache.match(e.request);
    if (hit) return hit;
    let res = await fetch(url.pathname + '.b64');
    let b64 = '';
    if (res.ok) b64 = await res.text();
    else { for (let i = 1; ; i++) { const r = await fetch(url.pathname + '.b64.' + i); if (!r.ok) break; b64 += await r.text(); } if (!b64) return res; }
    b64 = b64.replace(/\s/g, '');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const out = new Response(bytes, { headers: { 'Content-Type': MIME[ext], 'Cache-Control': 'public, max-age=31536000, immutable' } });
    cache.put(e.request, out.clone());
    return out;
  })());
});

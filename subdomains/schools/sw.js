/* Cache-free workspace worker. Do not add a CacheStorage or API strategy here. */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const expected = new URL('./app.html', self.registration.scope);
  const requested = new URL(request.url);
  if (requested.href !== expected.href) return;
  event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Schools offline</title><main><h1>You’re offline</h1><p>Reconnect to access Schools. School records and sign-in data are not saved for offline use.</p><a href="./app.html">Try again</a></main></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }
  )));
});

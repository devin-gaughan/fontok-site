/* FonTok's service worker. Its main job: when a page of FonTok cannot be
   loaded (no connection, or the host answers with an error), it shows
   offline.html in place of the browser's own error screen. The Android app
   needs this, because an error screen there counts as the app crashing.

   It handles page loads only. Posts, pictures, sign-in and ads go straight
   to the network and are never stored here. Its one other job, at the end
   of this file, is to bring FonTok to the front when a notification the
   page showed is pressed.

   Change VERSION whenever offline.html or the files it uses change. */
const VERSION = 'fontok-offline-7'
const FALLBACK = '/offline.html'
const KEEP = [FALLBACK, '/pages.css', '/favicon.svg', '/mark.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(KEEP.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

async function fallback() {
  const cache = await caches.open(VERSION)
  return (await cache.match(FALLBACK)) ?? Response.error()
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => (response.status === 404 || response.status >= 500 ? fallback() : response))
        .catch(fallback),
    )
    return
  }
  // The files the fallback page needs, when the network cannot supply them.
  if (request.method === 'GET' && KEEP.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(request).then((hit) => hit ?? Response.error())))
  }
})

/* A press on a notification (a friend's challenge or message, shown by the
   page: see src/sound.ts) brings FonTok to the front. Nothing is pushed
   from a server; the page asks for each notification itself. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow('/'))),
  )
})

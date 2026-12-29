/* Opens the courier's page when there is no network: always the newest copy
   first, the last one seen when nothing answers in time. */
const CACHE = "courier-1"
const PATIENCE_MS = 5000

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim())
)

const fromNetwork = async (request) => {
  const response = await fetch(request)
  const cache = await caches.open(CACHE)

  if (response.ok) {
    await cache.put(request.url, response.clone())
  } else if (response.status === 404) {
    // The link was replaced: nothing of it stays on the phone.
    await cache.delete(request.url)
  }

  return response
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const isOurs =
    request.mode === "navigate" ||
    new URL(request.url).pathname === "/courier/app.js"

  if (request.method !== "GET" || !isOurs) {
    return
  }

  const network = fromNetwork(request)

  event.waitUntil(network.catch(() => {}))
  event.respondWith(
    (async () => {
      const kept = await (await caches.open(CACHE)).match(request.url)

      if (!kept) {
        return network
      }

      return Promise.race([
        network.then(
          (response) => (response.status < 500 ? response : kept),
          () => kept
        ),
        new Promise((resolve) => setTimeout(() => resolve(kept), PATIENCE_MS)),
      ])
    })()
  )
})

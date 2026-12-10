/** Bust the public GET /api/oeuvres edge cache after atelier writes. */
export function bustPublicCatalogCache(context) {
  try {
    const origin = new URL(context.request.url).origin;
    // Keep in sync with functions/api/oeuvres.js CACHE_KEY_QUERY.
    const keys = [
      new Request(`${origin}/api/oeuvres`, { method: "GET" }),
      new Request(`${origin}/api/oeuvres?v=2`, { method: "GET" }),
    ];
    const done = Promise.all(keys.map((key) => caches.default.delete(key)));
    if (context.waitUntil) context.waitUntil(done);
  } catch {
    /* optional */
  }
}

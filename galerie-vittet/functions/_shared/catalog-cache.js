/** Shared edge-cache key for public GET /api/oeuvres (bust after atelier writes). */
export const PUBLIC_CATALOG_CACHE_QUERY = "v=3";

export function publicCatalogCacheKey(origin) {
  return new Request(`${origin}/api/oeuvres?${PUBLIC_CATALOG_CACHE_QUERY}`, {
    method: "GET",
  });
}

/** Bust the public catalog edge cache after atelier writes. */
export function bustPublicCatalogCache(context) {
  try {
    const origin = new URL(context.request.url).origin;
    const keys = [
      publicCatalogCacheKey(origin),
      // Legacy keys from earlier payload shapes — safe no-ops once expired.
      new Request(`${origin}/api/oeuvres?v=2`, { method: "GET" }),
      new Request(`${origin}/api/oeuvres`, { method: "GET" }),
    ];
    const done = Promise.all(keys.map((key) => caches.default.delete(key)));
    if (context.waitUntil) context.waitUntil(done);
  } catch {
    /* optional */
  }
}

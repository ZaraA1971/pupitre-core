/** Bust the public GET /api/oeuvres edge cache after atelier writes. */
export function bustPublicCatalogCache(context) {
  try {
    const origin = new URL(context.request.url).origin;
    const key = new Request(`${origin}/api/oeuvres`, { method: "GET" });
    const done = caches.default.delete(key);
    if (context.waitUntil) context.waitUntil(done);
  } catch {
    /* optional */
  }
}

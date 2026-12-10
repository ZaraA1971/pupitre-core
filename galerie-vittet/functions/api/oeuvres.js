/**
 * Endpoint public (sans Basic Auth) — œuvres marquées exposed=1 uniquement.
 * Champ `carousel` inclus (bool) sur chaque œuvre. Le front filtre :
 * hero = carousel ; #collection = toutes les exposées (carousel inclus).
 * Ordre stable : sort_order ASC, created_at ASC, id ASC (via listExposedWorks).
 *
 * Perf: Cache API edge + SQL exposed-only + payload compact (champs vides / faux omis).
 * Les dérivés `carousel_image` restent atelier-only (le hero public utilise web/une).
 */
import { publicCatalogCacheKey } from "../_shared/catalog-cache.js";
import {
  displayImagePath,
  listExposedWorks,
  originalImagePath,
} from "../_shared/works.js";

function catalogHeaders() {
  return {
    "Content-Type": "application/json; charset=utf-8",
    // Browser 2 min; edge 30 min + long SWR so cold D1 is rare for visitors.
    "Cache-Control": "public, max-age=120, s-maxage=1800, stale-while-revalidate=86400",
    "CDN-Cache-Control": "public, max-age=1800, stale-while-revalidate=86400",
    "X-Content-Type-Options": "nosniff",
  };
}

function json(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...catalogHeaders(), ...extraHeaders },
  });
}

/** Drop empty strings, false flags, empty arrays — keeps gzip smaller & parse faster. */
function compact(record) {
  const out = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === "" || value === false || value == null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    out[key] = value;
  }
  return out;
}

/**
 * Public remap (documented):
 * - image = display (web derivative preferred)
 * - original = D1 `image` (loupe, lazy)
 * - `web` omitted when identical to `image`
 * - atelier APIs keep D1 `image` as original, no remap
 */
function publicWork(work) {
  const display = displayImagePath(work);
  const original = originalImagePath(work);
  const web = work.web || "";
  const record = {
    id: work.id,
    artist: work.artist || "",
    title: work.title || "",
    note: work.note || "",
    signed_dated: work.signed_dated || "",
    support: work.support || "",
    dimensions: work.dimensions || "",
    editions: work.editions || "",
    alt: work.alt || "",
    categories: work.categories || [],
    source_file: work.source_file || "",
    image: display,
    original,
    preview: work.preview || "",
    section_une_image: work.section_une_image || "",
    updated_at: work.updated_at || "",
    order: work.order || 0,
    carousel: !!work.carousel,
    section_une: !!work.section_une,
  };
  if (web && web !== display) record.web = web;
  return compact(record);
}

function cacheKeyFor(request) {
  const origin = new URL(request.url).origin;
  return publicCatalogCacheKey(origin);
}

async function buildCatalog(env) {
  const works = await listExposedWorks(env.DB);
  return {
    version: 3,
    sections: ["peinture", "miniature", "nicolle", "dessin"],
    oeuvres: works.map(publicWork),
  };
}

export async function onRequestGet(context) {
  const { request, env, waitUntil } = context;
  const cache = caches.default;
  const cacheKey = cacheKeyFor(request);

  try {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set("X-Catalog-Cache", "HIT");
      return new Response(hit.body, { status: hit.status, headers });
    }
  } catch {
    /* cache match optional */
  }

  try {
    const payload = await buildCatalog(env);
    const response = json(200, payload, { "X-Catalog-Cache": "MISS" });
    try {
      waitUntil(cache.put(cacheKey, response.clone()));
    } catch {
      /* cache put optional */
    }
    return response;
  } catch {
    return json(500, { error: "Bibliothèque indisponible." }, {
      "Cache-Control": "no-store",
      "CDN-Cache-Control": "no-store",
      "X-Catalog-Cache": "ERROR",
    });
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: "GET, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}

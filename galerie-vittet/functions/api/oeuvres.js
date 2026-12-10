/**
 * Endpoint public (sans Basic Auth) — œuvres marquées exposed=1 uniquement.
 * Champ `carousel` inclus (bool) sur chaque œuvre. Le front filtre :
 * hero = carousel ; #collection = toutes les exposées (carousel inclus).
 * Ordre stable : sort_order ASC, created_at ASC, id ASC (via listExposedWorks).
 *
 * Perf: Cache API edge + SQL exposed-only + payload compact (pas de tableau
 * `carousel` dupliqué, champs vides / faux omis).
 */
import {
  displayImagePath,
  listExposedWorks,
  originalImagePath,
} from "../_shared/works.js";

const CACHE_PATH = "/api/oeuvres";
/** Bump when public payload shape changes so edge Cache API drops the fat blob. */
const CACHE_KEY_QUERY = "v=2";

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
    carousel_image: work.carousel_image || "",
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
  const url = new URL(request.url);
  url.pathname = CACHE_PATH;
  url.search = CACHE_KEY_QUERY;
  url.hash = "";
  return new Request(url.toString(), { method: "GET" });
}

async function buildCatalog(env) {
  const works = await listExposedWorks(env.DB);
  const oeuvres = works.map(publicWork);
  return {
    version: 2,
    pageSize: 15,
    pageSizeAfterFirst: 18,
    sections: ["peinture", "miniature", "nicolle", "dessin"],
    oeuvres,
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

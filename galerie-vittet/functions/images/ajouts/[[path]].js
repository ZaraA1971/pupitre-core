import { requireBasicAuth } from "../../_shared/auth.js";
import { ASSET_RE, ID_RE, LIBRARY_ID_RE, kvKeys } from "../../_shared/limits.js";
import { getWork } from "../../_shared/works.js";

/**
 * Sert les binaires KV derrière le même chemin logique que Scaleway.
 * Variantes : original, web/, preview/, carousel/ (hero), une/ (cover section).
 * Public uniquement si l’œuvre est exposed=1 ; sinon Basic Auth (brouillons).
 */

const KIND_PREFIXES = [
  ["preview/", "preview"],
  ["web/", "web"],
  ["carousel/", "carousel"],
  ["une/", "une"],
];

function resolveKind(relative) {
  for (const [prefix, kind] of KIND_PREFIXES) {
    if (relative.startsWith(prefix)) {
      return { kind, fileName: relative.slice(prefix.length) };
    }
  }
  return { kind: "detail", fileName: relative };
}

function expectedPath(work, kind) {
  if (kind === "preview") return work.preview;
  if (kind === "web") return work.web;
  if (kind === "carousel") return work.carousel_image;
  if (kind === "une") return work.section_une_image;
  return work.image;
}

function kvKeyFor(keys, kind) {
  if (kind === "preview") return keys.preview;
  if (kind === "web") return keys.web;
  if (kind === "carousel") return keys.carousel;
  if (kind === "une") return keys.une;
  return keys.detail;
}

export async function onRequestGet(context) {
  const parts = context.params.path;
  const relative = Array.isArray(parts) ? parts.join("/") : String(parts || "");
  const assetPath = `images/ajouts/${relative}`;
  if (!ASSET_RE.test(assetPath)) {
    return new Response("Introuvable.", { status: 404 });
  }

  const { kind, fileName } = resolveKind(relative);
  const match = /^([a-z0-9][a-z0-9._-]{0,80})\.(webp|jpg|png)$/.exec(fileName);
  if (!match) {
    return new Response("Introuvable.", { status: 404 });
  }
  const id = match[1];
  // Carousel / une crops may exist for exposee-* as well as ajout-*.
  if (kind === "carousel" || kind === "une" ? !LIBRARY_ID_RE.test(id) : !ID_RE.test(id)) {
    return new Response("Introuvable.", { status: 404 });
  }

  const work = await getWork(context.env.DB, id);
  if (!work) {
    return new Response("Introuvable.", { status: 404 });
  }

  const expected = expectedPath(work, kind);
  if (!expected || expected !== assetPath) {
    return new Response("Introuvable.", { status: 404 });
  }

  if (!work.exposed) {
    const denied = requireBasicAuth(context.request, context.env);
    if (denied) return denied;
  }

  const result = await context.env.IMAGES.getWithMetadata(kvKeyFor(kvKeys(id), kind), {
    type: "arrayBuffer",
  });
  if (!result || !result.value) {
    return new Response("Introuvable.", { status: 404 });
  }
  const contentType =
    (result.metadata && result.metadata.contentType) ||
    (match[2] === "png" ? "image/png" : match[2] === "jpg" ? "image/jpeg" : "image/webp");

  // Same-path rewrites (Remplacer / Recadré) — short TTL + updated_at ETag
  // so the front sees the new binary without waiting for a 1h edge cache.
  // Query `?v=updated_at` (main.js withAssetRev) is the primary bust.
  const exposedCache = "public, max-age=60, must-revalidate";
  const headers = {
    "Content-Type": contentType,
    "Cache-Control": work.exposed ? exposedCache : "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (work.updated_at) {
    headers.ETag = `"img-${kind}-${work.updated_at}"`;
  }
  return new Response(result.value, {
    status: 200,
    headers,
  });
}

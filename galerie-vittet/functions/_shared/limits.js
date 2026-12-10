/**
 * Limites explicites KV + application.
 * Cloudflare KV : valeur max 25 MiB (https://developers.cloudflare.com/kv/platform/limits/).
 * Free plan KV : 1 Go stockage / compte, 1 000 écritures / jour (inclus, pas de facturation ajoutée).
 */
export const KV_VALUE_MAX_BYTES = 25 * 1024 * 1024;
export const APP_MAX_IMAGE_BYTES = 12_000_000;
export const APP_MAX_BODY_BYTES = 28_000_000;
/**
 * Catégories atelier (= coches) :
 * peinture | miniature | aquarelle→Nicolle | dessin→Dessins & Gouaches.
 */
export const CATEGORY_KEYS = ["peinture", "miniature", "aquarelle", "dessin"];
export const ALLOWED_CATEGORIES = new Set(CATEGORY_KEYS);
export const CATEGORIES_REQUIRED_ERROR =
  "Cochez au moins une option : peinture, miniature, aquarelle ou Dessins & Gouaches.";

export function canonicalizeCategories(list) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    const key = String(item || "").trim().toLowerCase();
    if (!ALLOWED_CATEGORIES.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}
/** Ajouts atelier (KV). */
export const ID_RE = /^ajout-[a-z0-9-]{1,80}$/;
/** Anciens ids assets site (hors KV) encore acceptés en bibliothèque. */
export const EXPOSEE_ID_RE = /^exposee-[a-z0-9-]{1,80}$/;
/** Toute entrée bibliothèque D1. */
export const LIBRARY_ID_RE = /^(ajout|exposee)-[a-z0-9-]{1,80}$/;
/** original | web/ | preview/ | carousel/ (hero) | une/ (cover section) — même stem id. */
export const ASSET_RE =
  /^images\/ajouts\/(?:preview\/|web\/|carousel\/|une\/)?[a-z0-9][a-z0-9._-]{0,80}\.(webp|jpg|png)$/;
/** Chemins images site (hors /ajouts KV) pour proxy atelier/media. */
export const PUBLIC_ASSET_RE =
  /^images\/(?:preview\/|web\/)?[a-z0-9][a-z0-9._-]{0,80}\.(webp|jpg|png)$/;
/* Web encode: atelier.js + backfill — max edge 1600 WebP, budget ~220 Ko. */

const WEBP = [0x52, 0x49, 0x46, 0x46];
const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Plafonds métadonnées Artlogic (atelier + API) — texte long accepté. */
export const META_MAX = {
  artist: 400,
  title: 500,
  note: 4000,
  signed_dated: 400,
  support: 800,
  dimensions: 400,
  editions: 800,
  alt: 500,
  source_file: 300,
};

/** Flags D1/API/atelier : true | 1 | "1". */
export function asFlag(value) {
  return value === true || value === 1 || value === "1";
}

export function clean(value, limit) {
  return String(value || "")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ")
    .slice(0, limit);
}

/** Comme clean, mais conserve les sauts de ligne (notes longues). */
export function cleanMultiline(value, limit) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.split(/\s+/).filter(Boolean).join(" "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, limit)
    .trim();
}

export function slugify(value) {
  const ascii = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return ascii || "oeuvre";
}

function startsWith(bytes, prefix) {
  if (bytes.byteLength < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

export function imageKind(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (startsWith(view, PNG)) return "png";
  if (startsWith(view, JPEG)) return "jpeg";
  if (
    startsWith(view, WEBP) &&
    view.byteLength >= 12 &&
    view[8] === 0x57 &&
    view[9] === 0x45 &&
    view[10] === 0x42 &&
    view[11] === 0x50
  ) {
    return "webp";
  }
  return "";
}

export function extensionFor(kind) {
  return { webp: "webp", jpeg: "jpg", png: "png" }[kind] || "";
}

export function contentTypeFor(kind) {
  return { webp: "image/webp", jpeg: "image/jpeg", png: "image/png" }[kind] || "";
}

/**
 * Valide un binaire image pour stockage KV.
 * @returns {{ ok: true, kind: string, ext: string, ctype: string, bytes: Uint8Array } | { ok: false, error: string, status: number }}
 */
export function validateImageForKv(buffer, label) {
  if (!buffer || (!(buffer instanceof ArrayBuffer) && !(buffer instanceof Uint8Array))) {
    return { ok: false, status: 400, error: `${label} manquante.` };
  }
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength === 0) {
    return { ok: false, status: 400, error: `${label} manquante.` };
  }
  if (bytes.byteLength > APP_MAX_IMAGE_BYTES) {
    return {
      ok: false,
      status: 400,
      error: `${label} trop lourde (limite application ${APP_MAX_IMAGE_BYTES} octets).`,
    };
  }
  if (bytes.byteLength > KV_VALUE_MAX_BYTES) {
    return {
      ok: false,
      status: 413,
      error: `${label} dépasse la limite KV (${KV_VALUE_MAX_BYTES} octets / 25 MiB).`,
    };
  }
  const kind = imageKind(bytes);
  const ext = extensionFor(kind);
  const ctype = contentTypeFor(kind);
  if (!ext || !ctype) {
    return { ok: false, status: 400, error: `${label} : format non accepté (WebP, JPEG ou PNG).` };
  }
  return { ok: true, kind, ext, ctype, bytes };
}

export function kvKeys(workId) {
  return {
    detail: `detail:${workId}`,
    web: `web:${workId}`,
    preview: `preview:${workId}`,
    carousel: `carousel:${workId}`,
    une: `une:${workId}`,
  };
}

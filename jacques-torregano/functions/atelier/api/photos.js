import { requireBasicAuth } from "../../_shared/auth.js";
import {
  ALLOWED_SERIES,
  cleanLayout,
  APP_MAX_BODY_BYTES,
  ID_RE,
  META_MAX,
  clean,
  cleanMultiline,
  json,
  kvKeys,
  slugify,
  validateImageForKv,
} from "../../_shared/limits.js";
import {
  ensureLibrary,
  insertPhoto,
  listPhotos,
  nextSortOrder,
  takenIds,
  updatePhotoOrders,
  withBrowserPaths,
} from "../../_shared/photos.js";

async function onGet(context) {
  await ensureLibrary(context.env.DB);
  const photos = await listPhotos(context.env.DB);
  return json(200, photos.map(withBrowserPaths));
}

async function onPatch(context) {
  const { request, env } = context;
  if (request.headers.get("X-Atelier") !== "1") {
    return json(403, { error: "Requête refusée." });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "JSON invalide." });
  }
  if (!body || typeof body !== "object" || !Array.isArray(body.orders)) {
    return json(400, { error: "Champ orders (tableau) nécessaire." });
  }
  if (!body.orders.length || body.orders.length > 500) {
    return json(400, { error: "Ordre invalide." });
  }
  const seen = new Set();
  const orders = [];
  for (const item of body.orders) {
    if (!item || typeof item !== "object") {
      return json(400, { error: "Entrée orders invalide." });
    }
    const id = String(item.id || "");
    if (!ID_RE.test(id) || seen.has(id)) {
      return json(400, { error: "Identifiant invalide ou en double." });
    }
    seen.add(id);
    const order = Number(item.order);
    if (!Number.isFinite(order) || order < 0 || order > 1_000_000_000) {
      return json(400, { error: "Ordre invalide." });
    }
    orders.push({ id, order: Math.floor(order) });
  }
  try {
    await ensureLibrary(env.DB);
    const existing = await takenIds(env.DB);
    for (const item of orders) {
      if (!existing.has(item.id)) {
        return json(404, { error: `Photo inconnue : ${item.id}` });
      }
    }
    const result = await updatePhotoOrders(env.DB, orders);
    return json(200, { ok: true, count: result.count, updated_at: result.updated_at });
  } catch {
    return json(500, { error: "Enregistrement de l’ordre impossible." });
  }
}

async function onPost(context) {
  const { request, env } = context;
  if (request.headers.get("X-Atelier") !== "1") {
    return json(403, { error: "Requête refusée." });
  }
  const lengthHeader = request.headers.get("Content-Length");
  if (lengthHeader != null) {
    const length = Number(lengthHeader);
    if (!Number.isFinite(length) || length < 0 || length > APP_MAX_BODY_BYTES) {
      return json(413, { error: "Fichier trop lourd." });
    }
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json(400, { error: "Formulaire invalide." });
  }

  let title = clean(form.get("title"), META_MAX.title);
  const caption = clean(form.get("caption"), META_MAX.caption);
  const place = clean(form.get("place"), META_MAX.place);
  const country = clean(form.get("country"), META_MAX.country);
  const year = clean(form.get("year"), META_MAX.year);
  const note = cleanMultiline(form.get("note"), META_MAX.note);
  const source_file = clean(form.get("source_file"), META_MAX.source_file);
  let alt = clean(form.get("alt"), META_MAX.alt);
  const seriesRaw = clean(form.get("series"), 40);
  const series = ALLOWED_SERIES.has(seriesRaw) ? seriesRaw : "";
  const exposed = clean(form.get("exposed"), 8) === "1";
  const carousel = clean(form.get("carousel"), 8) === "1";
  const layout = cleanLayout(form.get("layout"));
  const keyword = clean(form.get("keyword"), META_MAX.keyword);
  const hero = clean(form.get("hero"), 8) === "1";

  if (!title) title = source_file || "Sans titre";
  if (!series) {
    return json(400, { error: "Choisissez portraits ou reportages." });
  }
  if (!alt) alt = title;

  const detailFile = form.get("detail");
  const previewFile = form.get("preview");
  const webFile = form.get("web");
  if (!(detailFile instanceof File) || !(previewFile instanceof File) || !(webFile instanceof File)) {
    return json(400, { error: "Les images original, web et aperçu sont nécessaires." });
  }

  const detail = validateImageForKv(await detailFile.arrayBuffer(), "Image originale");
  if (!detail.ok) return json(detail.status, { error: detail.error });
  const preview = validateImageForKv(await previewFile.arrayBuffer(), "Image aperçu");
  if (!preview.ok) return json(preview.status, { error: preview.error });
  const web = validateImageForKv(await webFile.arrayBuffer(), "Image web");
  if (!web.ok) return json(web.status, { error: web.error });

  await ensureLibrary(env.DB);
  const existing = await takenIds(env.DB);
  const fileStem = source_file
    ? source_file.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "")
    : "";
  const base = slugify(fileStem) || slugify(title);
  let photoId = `ajout-${base}`;
  let number = 2;
  while (existing.has(photoId)) {
    photoId = `ajout-${base}-${number}`;
    number += 1;
  }
  if (!ID_RE.test(photoId)) {
    return json(400, { error: "Le titre ne donne pas un nom de fichier utilisable." });
  }

  const stamp = new Date().toISOString().slice(0, 19).replace("T", " ");
  const photo = {
    id: photoId,
    title,
    caption,
    place,
    country,
    year,
    series,
    note,
    source_file,
    alt,
    image: `images/ajouts/${photoId}.${detail.ext}`,
    web: `images/ajouts/web/${photoId}.${web.ext}`,
    preview: `images/ajouts/preview/${photoId}.${preview.ext}`,
    detail_ctype: detail.ctype,
    preview_ctype: preview.ctype,
    exposed,
    carousel,
    layout,
    keyword,
    hero,
    order: await nextSortOrder(env.DB),
    created_at: stamp,
    updated_at: stamp,
  };

  const keys = kvKeys(photoId);
  try {
    await env.IMAGES.put(keys.detail, detail.bytes, {
      metadata: { contentType: detail.ctype, kind: "original", id: photoId },
    });
    await env.IMAGES.put(keys.web, web.bytes, {
      metadata: { contentType: web.ctype, kind: "web", id: photoId },
    });
    await env.IMAGES.put(keys.preview, preview.bytes, {
      metadata: { contentType: preview.ctype, kind: "preview", id: photoId },
    });
  } catch {
    await env.IMAGES.delete(keys.detail).catch(() => {});
    await env.IMAGES.delete(keys.web).catch(() => {});
    await env.IMAGES.delete(keys.preview).catch(() => {});
    return json(500, { error: "Écriture des images impossible." });
  }

  try {
    await insertPhoto(env.DB, photo);
  } catch {
    await env.IMAGES.delete(keys.detail).catch(() => {});
    await env.IMAGES.delete(keys.web).catch(() => {});
    await env.IMAGES.delete(keys.preview).catch(() => {});
    return json(500, { error: "Enregistrement impossible." });
  }

  const { detail_ctype, preview_ctype, ...publicPhoto } = photo;
  return json(201, withBrowserPaths(publicPhoto));
}

export async function onRequest(context) {
  const denied = requireBasicAuth(context.request, context.env);
  if (denied) return denied;
  if (context.request.method === "GET") return onGet(context);
  if (context.request.method === "POST") return onPost(context);
  if (context.request.method === "PATCH") return onPatch(context);
  return json(405, { error: "Méthode non autorisée." });
}

import { requireBasicAuth } from "../../../_shared/auth.js";
import {
  ALLOWED_LAYOUTS,
  ALLOWED_SERIES,
  APP_MAX_BODY_BYTES,
  ID_RE,
  META_MAX,
  clean,
  cleanMultiline,
  json,
  kvKeys,
  validateImageForKv,
} from "../../../_shared/limits.js";
import {
  deletePhoto,
  getPhoto,
  updatePhotoFiles,
  updatePhotoMeta,
  withBrowserPaths,
} from "../../../_shared/photos.js";

export async function onRequestDelete(context) {
  const denied = requireBasicAuth(context.request, context.env);
  if (denied) return denied;
  if (context.request.headers.get("X-Atelier") !== "1") {
    return json(403, { error: "Requête refusée." });
  }
  const photoId = context.params.id;
  if (!ID_RE.test(photoId || "")) {
    return json(400, { error: "Photo inconnue." });
  }
  const target = await getPhoto(context.env.DB, photoId);
  if (!target) {
    return json(404, { error: "Photo inconnue." });
  }
  const keys = kvKeys(photoId);
  try {
    await deletePhoto(context.env.DB, photoId);
  } catch {
    return json(500, { error: "Suppression impossible." });
  }
  await context.env.IMAGES.delete(keys.detail).catch(() => {});
  await context.env.IMAGES.delete(keys.web).catch(() => {});
  await context.env.IMAGES.delete(keys.preview).catch(() => {});
  return json(200, { ok: true, id: photoId });
}

export async function onRequestPut(context) {
  const denied = requireBasicAuth(context.request, context.env);
  if (denied) return denied;
  if (context.request.headers.get("X-Atelier") !== "1") {
    return json(403, { error: "Requête refusée." });
  }
  const photoId = context.params.id;
  if (!ID_RE.test(photoId || "")) {
    return json(400, { error: "Photo inconnue." });
  }
  const lengthHeader = context.request.headers.get("Content-Length");
  if (lengthHeader != null) {
    const length = Number(lengthHeader);
    if (!Number.isFinite(length) || length < 0 || length > APP_MAX_BODY_BYTES) {
      return json(413, { error: "Fichier trop lourd." });
    }
  }

  const current = await getPhoto(context.env.DB, photoId);
  if (!current) {
    return json(404, { error: "Photo inconnue." });
  }

  let form;
  try {
    form = await context.request.formData();
  } catch {
    return json(400, { error: "Formulaire invalide." });
  }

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

  const source_file = clean(form.get("source_file"), META_MAX.source_file) || current.source_file;
  const keys = kvKeys(photoId);
  try {
    await context.env.IMAGES.put(keys.detail, detail.bytes, {
      metadata: { contentType: detail.ctype, kind: "original", id: photoId },
    });
    await context.env.IMAGES.put(keys.web, web.bytes, {
      metadata: { contentType: web.ctype, kind: "web", id: photoId },
    });
    await context.env.IMAGES.put(keys.preview, preview.bytes, {
      metadata: { contentType: preview.ctype, kind: "preview", id: photoId },
    });
  } catch {
    return json(500, { error: "Écriture des images impossible." });
  }

  try {
    const updated = await updatePhotoFiles(context.env.DB, photoId, {
      source_file,
      image: `images/ajouts/${photoId}.${detail.ext}`,
      web: `images/ajouts/web/${photoId}.${web.ext}`,
      preview: `images/ajouts/preview/${photoId}.${preview.ext}`,
      detail_ctype: detail.ctype,
      preview_ctype: preview.ctype,
    });
    if (!updated) return json(404, { error: "Photo inconnue." });
    return json(200, withBrowserPaths(updated));
  } catch {
    return json(500, { error: "Enregistrement impossible." });
  }
}

export async function onRequestPatch(context) {
  const denied = requireBasicAuth(context.request, context.env);
  if (denied) return denied;
  if (context.request.headers.get("X-Atelier") !== "1") {
    return json(403, { error: "Requête refusée." });
  }
  const photoId = context.params.id;
  if (!ID_RE.test(photoId || "")) {
    return json(400, { error: "Photo inconnue." });
  }
  let body;
  try {
    body = await context.request.json();
  } catch {
    return json(400, { error: "JSON invalide." });
  }
  if (!body || typeof body !== "object") {
    return json(400, { error: "JSON invalide." });
  }
  const patch = {};
  if (body.title !== undefined) patch.title = clean(body.title, META_MAX.title);
  if (body.caption !== undefined) patch.caption = clean(body.caption, META_MAX.caption);
  if (body.place !== undefined) patch.place = clean(body.place, META_MAX.place);
  if (body.country !== undefined) patch.country = clean(body.country, META_MAX.country);
  if (body.year !== undefined) patch.year = clean(body.year, META_MAX.year);
  if (body.note !== undefined) patch.note = cleanMultiline(body.note, META_MAX.note);
  if (body.alt !== undefined) patch.alt = clean(body.alt, META_MAX.alt);
  if (body.keyword !== undefined) patch.keyword = clean(body.keyword, META_MAX.keyword);
  if (body.hero !== undefined) patch.hero = !!body.hero;
  if (body.series !== undefined) {
    const series = clean(body.series, 40);
    if (!ALLOWED_SERIES.has(series)) {
      return json(400, { error: "Série invalide." });
    }
    patch.series = series;
  }
  if (body.exposed !== undefined) patch.exposed = !!body.exposed;
  if (body.carousel !== undefined) patch.carousel = !!body.carousel;
  if (body.layout !== undefined) {
    const layout = clean(body.layout, 20);
    if (!ALLOWED_LAYOUTS.has(layout)) {
      return json(400, { error: "Taille invalide." });
    }
    patch.layout = layout;
  }
  try {
    const updated = await updatePhotoMeta(context.env.DB, photoId, patch);
    if (!updated) return json(404, { error: "Photo inconnue." });
    return json(200, withBrowserPaths(updated));
  } catch {
    return json(500, { error: "Enregistrement impossible." });
  }
}

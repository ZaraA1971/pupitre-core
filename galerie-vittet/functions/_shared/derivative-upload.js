/**
 * POST/DELETE handlers partagés pour dérivés atelier (carousel, une, …).
 * Ne touche jamais original / web / preview / collection.
 */
import {
  APP_MAX_BODY_BYTES,
  ASSET_RE,
  LIBRARY_ID_RE,
  json,
  kvKeys,
  validateImageForKv,
} from "./limits.js";
import { getWork } from "./works.js";

function requireAtelierHeader(request) {
  if (request.headers.get("X-Atelier") !== "1") {
    return json(403, { error: "Requête refusée." });
  }
  return null;
}

function parseWorkId(context) {
  const workId = context.params.id;
  if (!LIBRARY_ID_RE.test(workId || "")) return null;
  return workId;
}

/**
 * @param {{
 *   formField: string,
 *   pathPrefix: string,
 *   kvKind: 'carousel'|'une',
 *   d1Field: string,
 *   label: string,
 *   updateFn: (db: any, id: string, path: string) => Promise<any>,
 * }} spec
 */
export function makeDerivativeHandlers(spec) {
  const { formField, pathPrefix, kvKind, d1Field, label, updateFn } = spec;

  async function onPost(context) {
    const { request, env } = context;
    const denied = requireAtelierHeader(request);
    if (denied) return denied;

    const workId = parseWorkId(context);
    if (!workId) return json(400, { error: "Œuvre inconnue." });

    const lengthHeader = request.headers.get("Content-Length");
    if (lengthHeader != null) {
      const length = Number(lengthHeader);
      if (!Number.isFinite(length) || length < 0 || length > APP_MAX_BODY_BYTES) {
        return json(413, { error: "Fichier trop lourd." });
      }
    }

    const target = await getWork(env.DB, workId);
    if (!target) return json(404, { error: "Œuvre inconnue." });

    let form;
    try {
      form = await request.formData();
    } catch {
      return json(400, { error: "Formulaire invalide." });
    }

    const file = form.get(formField);
    if (!(file instanceof File)) {
      return json(400, { error: `${label} manquante.` });
    }

    const crop = validateImageForKv(await file.arrayBuffer(), label);
    if (!crop.ok) return json(crop.status, { error: crop.error });

    const assetPath = `images/ajouts/${pathPrefix}/${workId}.${crop.ext}`;
    if (!ASSET_RE.test(assetPath)) {
      return json(400, { error: "Chemin refusé." });
    }

    const keys = kvKeys(workId);
    const kvKey = keys[kvKind];
    const previous = target[d1Field] || "";
    try {
      await env.IMAGES.put(kvKey, crop.bytes, {
        metadata: { contentType: crop.ctype, kind: kvKind, id: workId },
      });
    } catch {
      return json(500, { error: "Écriture KV impossible." });
    }

    try {
      const updated = await updateFn(env.DB, workId, assetPath);
      if (!updated) {
        await env.IMAGES.delete(kvKey).catch(() => {});
        return json(404, { error: "Œuvre inconnue." });
      }
      return json(200, {
        ok: true,
        id: workId,
        [d1Field]: assetPath,
        [`previous_${d1Field}`]: previous,
        bytes: crop.bytes.byteLength,
        work: updated,
      });
    } catch {
      await env.IMAGES.delete(kvKey).catch(() => {});
      return json(500, { error: "Enregistrement métadonnées impossible." });
    }
  }

  async function onDelete(context) {
    const { request, env } = context;
    const denied = requireAtelierHeader(request);
    if (denied) return denied;

    const workId = parseWorkId(context);
    if (!workId) return json(400, { error: "Œuvre inconnue." });

    const target = await getWork(env.DB, workId);
    if (!target) return json(404, { error: "Œuvre inconnue." });

    const keys = kvKeys(workId);
    await env.IMAGES.delete(keys[kvKind]).catch(() => {});
    const updated = await updateFn(env.DB, workId, "");
    return json(200, { ok: true, id: workId, work: updated });
  }

  return { onPost, onDelete };
}

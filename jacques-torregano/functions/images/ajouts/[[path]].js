import { requireBasicAuth } from "../../_shared/auth.js";
import { ASSET_RE, ID_RE, kvKeys } from "../../_shared/limits.js";
import { getPhoto } from "../../_shared/photos.js";

export async function onRequestGet(context) {
  const parts = context.params.path;
  const relative = Array.isArray(parts) ? parts.join("/") : String(parts || "");
  const assetPath = `images/ajouts/${relative}`;
  if (!ASSET_RE.test(assetPath)) {
    return new Response("Introuvable.", { status: 404 });
  }

  let kind = "detail";
  let fileName = relative;
  if (relative.startsWith("preview/")) {
    kind = "preview";
    fileName = relative.slice("preview/".length);
  } else if (relative.startsWith("web/")) {
    kind = "web";
    fileName = relative.slice("web/".length);
  }

  const match = /^([a-z0-9][a-z0-9._-]{0,80})\.(webp|jpg|png)$/.exec(fileName);
  if (!match) {
    return new Response("Introuvable.", { status: 404 });
  }
  const id = match[1];
  if (!ID_RE.test(id)) {
    return new Response("Introuvable.", { status: 404 });
  }

  const photo = await getPhoto(context.env.DB, id);
  if (!photo) {
    return new Response("Introuvable.", { status: 404 });
  }

  const expected =
    kind === "preview" ? photo.preview : kind === "web" ? photo.web : photo.image;
  if (!expected || expected !== assetPath) {
    return new Response("Introuvable.", { status: 404 });
  }

  if (!photo.exposed) {
    const denied = requireBasicAuth(context.request, context.env);
    if (denied) return denied;
  }

  const keys = kvKeys(id);
  const key = kind === "preview" ? keys.preview : kind === "web" ? keys.web : keys.detail;
  const result = await context.env.IMAGES.getWithMetadata(key, { type: "arrayBuffer" });
  if (!result || !result.value) {
    return new Response("Introuvable.", { status: 404 });
  }
  const contentType =
    (result.metadata && result.metadata.contentType) ||
    (match[2] === "png" ? "image/png" : match[2] === "jpg" ? "image/jpeg" : "image/webp");

  return new Response(result.value, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": photo.exposed ? "public, max-age=60" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

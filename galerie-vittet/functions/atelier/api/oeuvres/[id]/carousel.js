import { requireBasicAuth } from "../../../../_shared/auth.js";
import { makeDerivativeHandlers } from "../../../../_shared/derivative-upload.js";
import { json } from "../../../../_shared/limits.js";
import { updateWorkCarouselImage } from "../../../../_shared/works.js";

/** Dérivé carousel (cadre hero). Ne touche ni original, ni web, ni collection. */

const { onPost, onDelete } = makeDerivativeHandlers({
  formField: "carousel",
  pathPrefix: "carousel",
  kvKind: "carousel",
  d1Field: "carousel_image",
  label: "Image carousel",
  updateFn: (db, id, path) => updateWorkCarouselImage(db, id, { carousel_image: path }),
});

export async function onRequest(context) {
  const denied = requireBasicAuth(context.request, context.env);
  if (denied) return denied;
  if (context.request.method === "POST") return onPost(context);
  if (context.request.method === "DELETE") return onDelete(context);
  return json(405, { error: "Méthode non autorisée." });
}

import { requireBasicAuth } from "../../../../_shared/auth.js";
import { makeDerivativeHandlers } from "../../../../_shared/derivative-upload.js";
import { json } from "../../../../_shared/limits.js";
import { updateWorkUneImage } from "../../../../_shared/works.js";

/** Dérivé « une » (cover section hors Peinture). Ne touche ni original, ni web, ni collection. */

const { onPost, onDelete } = makeDerivativeHandlers({
  formField: "une",
  pathPrefix: "une",
  kvKind: "une",
  d1Field: "section_une_image",
  label: "Image une",
  updateFn: (db, id, path) => updateWorkUneImage(db, id, { section_une_image: path }),
});

export async function onRequest(context) {
  const denied = requireBasicAuth(context.request, context.env);
  if (denied) return denied;
  if (context.request.method === "POST") return onPost(context);
  if (context.request.method === "DELETE") return onDelete(context);
  return json(405, { error: "Méthode non autorisée." });
}

import {
  browserPath,
  displayImagePath,
  ensureLibrary,
  listPhotos,
  photoCaption,
} from "../_shared/photos.js";

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=10",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function publicPhoto(photo) {
  return {
    id: photo.id,
    title: photo.title,
    caption: photoCaption(photo),
    place: photo.place,
    year: photo.year,
    series: photo.series,
    alt: photo.alt || photo.title,
    image: browserPath(displayImagePath(photo)),
    preview: browserPath(photo.preview),
    order: photo.order,
    carousel: !!photo.carousel,
    layout: photo.layout || "auto",
  };
}

export async function onRequestGet(context) {
  try {
    await ensureLibrary(context.env.DB);
    const photos = await listPhotos(context.env.DB);
    const published = photos.filter((photo) => photo.exposed).map(publicPhoto);
    return json(200, {
      version: 1,
      photos: published,
      carousel: published.filter((photo) => photo.carousel),
      portraits: published.filter((photo) => photo.series === "portrait"),
      reportages: published.filter((photo) => photo.series === "reportage"),
    });
  } catch {
    return json(500, { error: "Bibliothèque indisponible." });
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

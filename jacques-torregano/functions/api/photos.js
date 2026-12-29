import { slugify } from "../_shared/limits.js";
import {
  browserPath,
  displayImagePath,
  ensureLibrary,
  keywordKey,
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
    legend: photo.caption || photo.title || "",
    caption: photoCaption(photo),
    place: photo.place,
    country: photo.country || "",
    year: photo.year,
    series: photo.series,
    alt: photo.alt || photo.title,
    image: browserPath(displayImagePath(photo)),
    preview: browserPath(photo.preview),
    order: photo.order,
    carousel: !!photo.carousel,
    layout: photo.layout || "auto",
    keyword: photo.keyword || "",
    hero: !!photo.hero,
    reportage: photo.keyword ? slugify(photo.keyword) : "",
    countrySlug: photo.country ? slugify(photo.country) : "",
  };
}

function byFrenchName(a, b) {
  return String(a || "").localeCompare(String(b || ""), "fr", { sensitivity: "base" });
}

function photoYear(photo) {
  const match = String(photo.year || "").match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

function byYearThenTitle(a, b) {
  const yearA = photoYear(a);
  const yearB = photoYear(b);
  if (yearA != null && yearB != null && yearA !== yearB) return yearA - yearB;
  if (yearA != null && yearB == null) return -1;
  if (yearA == null && yearB != null) return 1;
  return byFrenchName(a.title || a.caption, b.title || b.caption);
}

function reportageGroups(photos) {
  const groups = new Map();
  for (const photo of photos) {
    if (photo.series !== "reportage" || !photo.keyword) continue;
    const key = keywordKey(photo.keyword);
    if (!groups.has(key)) {
      groups.set(key, {
        keyword: photo.keyword,
        slug: slugify(photo.keyword),
        photos: [],
      });
    }
    groups.get(key).photos.push(photo);
  }
  return [...groups.values()]
    .map((group) => {
      const photosInGroup = [...group.photos].sort(byYearThenTitle);
      const hero = photosInGroup.find((photo) => photo.hero) || photosInGroup[0];
      return {
        keyword: hero.keyword || group.keyword,
        slug: group.slug,
        hero,
        photos: photosInGroup,
      };
    })
    .sort((a, b) => byFrenchName(a.keyword, b.keyword));
}

function countryKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function countryGroups(photos) {
  const groups = new Map();
  for (const photo of photos) {
    if (photo.series !== "reportage") continue;
    const country = String(photo.country || "").trim();
    if (!country) continue;
    const key = countryKey(country);
    if (!groups.has(key)) {
      groups.set(key, {
        country,
        slug: slugify(country),
        photos: [],
      });
    }
    groups.get(key).photos.push(photo);
  }
  return [...groups.values()]
    .map((group) => {
      const photosInGroup = [...group.photos].sort(byYearThenTitle);
      const hero = photosInGroup.find((photo) => photo.hero) || photosInGroup[0];
      return {
        country: hero.country || group.country,
        slug: group.slug,
        hero,
        photos: photosInGroup,
      };
    })
    .sort((a, b) => byFrenchName(a.country, b.country));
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
      reportageGroups: reportageGroups(published),
      countryGroups: countryGroups(published),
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

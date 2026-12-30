import { ASSET_RE, ID_RE } from "./limits.js";

const SELECT_COLS =
  "id, title, caption, place, country, year, series, note, source_file, alt, image, web, preview, created_at, updated_at, exposed, carousel, sort_order, layout, keyword, hero";

export function stampNow() {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function captionKey(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function captionHas(text, token) {
  const hay = ` ${captionKey(text)} `;
  const needle = captionKey(token);
  return Boolean(needle) && hay.includes(` ${needle} `);
}

export function photoCaption(photo, omit) {
  const caption = String(photo.caption || photo.legend || "").trim();
  const title = String(photo.title || "").trim();
  const place = String(photo.place || "").trim();
  const country = String(photo.country || "").trim();
  const year = String(photo.year || "").trim();
  const skip = new Set((omit || []).map(captionKey).filter(Boolean));
  const base = caption || title;
  const bits = [base];
  const already = () => bits.join(", ");
  const add = (value) => {
    if (!value || skip.has(captionKey(value)) || captionHas(already(), value)) return;
    bits.push(value);
  };
  add(place);
  add(country);
  add(year);
  return bits.filter(Boolean).join(", ");
}

export function rowToPhoto(row) {
  return {
    id: row.id,
    title: row.title || "",
    caption: row.caption || "",
    place: row.place || "",
    country: row.country || "",
    year: row.year || "",
    series: row.series === "portrait" ? "portrait" : "reportage",
    note: row.note || "",
    source_file: row.source_file || "",
    alt: row.alt || "",
    image: row.image,
    web: row.web || "",
    preview: row.preview,
    created_at: row.created_at || "",
    updated_at: row.updated_at || row.created_at || "",
    exposed: Number(row.exposed) === 1,
    carousel: Number(row.carousel) === 1,
    order: Number(row.sort_order) || 1000,
    layout: row.layout || "auto",
    keyword: row.keyword || "",
    hero: Number(row.hero) === 1,
  };
}

export function keywordKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

export function displayImagePath(photo) {
  if (photo && typeof photo.web === "string" && photo.web) return photo.web;
  return (photo && photo.image) || "";
}

export function browserPath(path, version) {
  const value = String(path || "").trim();
  if (!value) return "";
  const href = value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://")
    ? value
    : `/${value}`;
  if (!version || href.includes("?")) return href;
  return `${href}?v=${encodeURIComponent(version)}`;
}

export function withBrowserPaths(photo) {
  if (!photo) return photo;
  const version = photo.updated_at || "";
  return {
    ...photo,
    image: browserPath(photo.image, version),
    web: browserPath(photo.web, version),
    preview: browserPath(photo.preview, version),
  };
}

export async function ensureSchema(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        caption TEXT NOT NULL DEFAULT '',
        place TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        year TEXT NOT NULL DEFAULT '',
        series TEXT NOT NULL DEFAULT 'reportage',
        note TEXT NOT NULL DEFAULT '',
        source_file TEXT NOT NULL DEFAULT '',
        alt TEXT NOT NULL DEFAULT '',
        image TEXT NOT NULL,
        web TEXT NOT NULL DEFAULT '',
        preview TEXT NOT NULL,
        detail_ctype TEXT NOT NULL DEFAULT 'image/jpeg',
        preview_ctype TEXT NOT NULL DEFAULT 'image/jpeg',
        exposed INTEGER NOT NULL DEFAULT 0,
        carousel INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 1000,
        layout TEXT NOT NULL DEFAULT 'auto',
        keyword TEXT NOT NULL DEFAULT '',
        hero INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT ''
      )`
    )
    .run();
  const info = await db.prepare("PRAGMA table_info(photos)").all();
  const columns = new Set((info.results || []).map((row) => row.name));
  if (!columns.has("layout")) {
    await db.prepare("ALTER TABLE photos ADD COLUMN layout TEXT NOT NULL DEFAULT 'auto'").run();
  }
  if (!columns.has("keyword")) {
    await db.prepare("ALTER TABLE photos ADD COLUMN keyword TEXT NOT NULL DEFAULT ''").run();
  }
  if (!columns.has("hero")) {
    await db.prepare("ALTER TABLE photos ADD COLUMN hero INTEGER NOT NULL DEFAULT 0").run();
  }
  if (!columns.has("country")) {
    await db.prepare("ALTER TABLE photos ADD COLUMN country TEXT NOT NULL DEFAULT ''").run();
  }
}

export async function ensureLibrary(db) {
  await ensureSchema(db);
}

export async function listPhotos(db) {
  await ensureSchema(db);
  const result = await db
    .prepare(
      `SELECT ${SELECT_COLS} FROM photos ORDER BY sort_order ASC, created_at ASC, id ASC`
    )
    .all();
  return (result.results || []).map(rowToPhoto);
}

export async function getPhoto(db, id) {
  if (!ID_RE.test(id)) return null;
  await ensureSchema(db);
  const row = await db.prepare(`SELECT ${SELECT_COLS} FROM photos WHERE id = ?`).bind(id).first();
  return row ? rowToPhoto(row) : null;
}

export async function nextSortOrder(db) {
  await ensureSchema(db);
  const row = await db.prepare("SELECT MAX(sort_order) AS m FROM photos").first();
  const max = Number(row && row.m);
  return (Number.isFinite(max) ? max : 0) + 10;
}

export async function takenIds(db) {
  await ensureSchema(db);
  const result = await db.prepare("SELECT id FROM photos").all();
  return new Set((result.results || []).map((row) => row.id));
}

export async function insertPhoto(db, photo) {
  if (!ID_RE.test(photo.id)) throw new Error("id");
  if (!ASSET_RE.test(photo.image) || !ASSET_RE.test(photo.preview)) throw new Error("path");
  if (photo.web && !ASSET_RE.test(photo.web)) throw new Error("path");
  await ensureSchema(db);
  const stamp = photo.created_at || stampNow();
  await db
    .prepare(
      `INSERT INTO photos (
        id, title, caption, place, country, year, series, note, source_file, alt,
        image, web, preview, detail_ctype, preview_ctype,
        exposed, carousel, sort_order, layout, keyword, hero, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      photo.id,
      photo.title || "",
      photo.caption || "",
      photo.place || "",
      photo.country || "",
      photo.year || "",
      photo.series === "portrait" ? "portrait" : "reportage",
      photo.note || "",
      photo.source_file || "",
      photo.alt || photo.title || "",
      photo.image,
      photo.web || "",
      photo.preview,
      photo.detail_ctype || "image/jpeg",
      photo.preview_ctype || "image/jpeg",
      photo.exposed ? 1 : 0,
      photo.carousel ? 1 : 0,
      Number.isFinite(photo.order) ? photo.order : await nextSortOrder(db),
      photo.layout || "auto",
      photo.keyword || "",
      photo.hero ? 1 : 0,
      stamp,
      photo.updated_at || stamp
    )
    .run();
  if (photo.hero && photo.keyword) {
    await clearOtherHeroes(db, photo.keyword, photo.id);
  }
}

export async function updatePhotoFiles(db, id, files) {
  if (!ID_RE.test(id)) throw new Error("id");
  if (!ASSET_RE.test(files.image) || !ASSET_RE.test(files.preview)) throw new Error("path");
  if (files.web && !ASSET_RE.test(files.web)) throw new Error("path");
  await ensureSchema(db);
  const current = await getPhoto(db, id);
  if (!current) return null;
  await db
    .prepare(
      `UPDATE photos SET
        source_file = ?, image = ?, web = ?, preview = ?,
        detail_ctype = ?, preview_ctype = ?, updated_at = ?
      WHERE id = ?`
    )
    .bind(
      files.source_file || current.source_file || "",
      files.image,
      files.web || "",
      files.preview,
      files.detail_ctype || "image/jpeg",
      files.preview_ctype || "image/jpeg",
      stampNow(),
      id
    )
    .run();
  return getPhoto(db, id);
}

export async function updatePhotoMeta(db, id, patch) {
  if (!ID_RE.test(id)) throw new Error("id");
  await ensureSchema(db);
  const current = await getPhoto(db, id);
  if (!current) return null;
  const next = {
    title: patch.title !== undefined ? patch.title : current.title,
    caption: patch.caption !== undefined ? patch.caption : current.caption,
    place: patch.place !== undefined ? patch.place : current.place,
    country: patch.country !== undefined ? patch.country : current.country,
    year: patch.year !== undefined ? patch.year : current.year,
    series: patch.series !== undefined ? patch.series : current.series,
    note: patch.note !== undefined ? patch.note : current.note,
    alt: patch.alt !== undefined ? patch.alt : current.alt,
    exposed: patch.exposed !== undefined ? patch.exposed : current.exposed,
    carousel: patch.carousel !== undefined ? patch.carousel : current.carousel,
    layout: patch.layout !== undefined ? patch.layout : current.layout,
    keyword: patch.keyword !== undefined ? patch.keyword : current.keyword,
    hero: patch.hero !== undefined ? patch.hero : current.hero,
  };
  await db
    .prepare(
      `UPDATE photos SET
        title = ?, caption = ?, place = ?, country = ?, year = ?, series = ?, note = ?, alt = ?,
        exposed = ?, carousel = ?, layout = ?, keyword = ?, hero = ?, updated_at = ?
      WHERE id = ?`
    )
    .bind(
      next.title,
      next.caption,
      next.place,
      next.country,
      next.year,
      next.series === "portrait" ? "portrait" : "reportage",
      next.note,
      next.alt,
      next.exposed ? 1 : 0,
      next.carousel ? 1 : 0,
      next.layout || "auto",
      next.keyword || "",
      next.hero ? 1 : 0,
      stampNow(),
      id
    )
    .run();
  if (next.hero && next.keyword) {
    await clearOtherHeroes(db, next.keyword, id);
  }
  return getPhoto(db, id);
}

async function clearOtherHeroes(db, keyword, keepId) {
  const key = keywordKey(keyword);
  if (!key) return;
  const result = await db.prepare("SELECT id, keyword FROM photos WHERE hero = 1 AND id != ?").bind(keepId).all();
  const ids = (result.results || [])
    .filter((row) => keywordKey(row.keyword) === key)
    .map((row) => row.id);
  if (!ids.length) return;
  await db.batch(ids.map((id) => db.prepare("UPDATE photos SET hero = 0 WHERE id = ?").bind(id)));
}

export async function updatePhotoOrders(db, orders) {
  if (!Array.isArray(orders) || !orders.length) throw new Error("orders");
  await ensureSchema(db);
  const stamp = stampNow();
  const stmts = orders.map((item) =>
    db
      .prepare("UPDATE photos SET sort_order = ?, updated_at = ? WHERE id = ?")
      .bind(Math.floor(Number(item.order)), stamp, String(item.id))
  );
  await db.batch(stmts);
  return { count: stmts.length, updated_at: stamp };
}

export async function deletePhoto(db, id) {
  if (!ID_RE.test(id)) throw new Error("id");
  await ensureSchema(db);
  await db.prepare("DELETE FROM photos WHERE id = ?").bind(id).run();
}

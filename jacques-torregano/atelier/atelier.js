const WEB_MAX_EDGE = 1800;
const PREVIEW_MAX_EDGE = 720;
const MAX_BYTES = 12_000_000;

const form = document.getElementById("photo-form");
const filesInput = document.getElementById("files");
const statusEl = document.getElementById("form-status");
const libraryEl = document.getElementById("library");
const countEl = document.getElementById("count");
const filterSeries = document.getElementById("filter-series");
const filterSearch = document.getElementById("filter-search");
const defaultExposed = document.getElementById("default-exposed");
const defaultCarousel = document.getElementById("default-carousel");
const defaultKeyword = document.getElementById("default-keyword");
const defaultCountry = document.getElementById("default-country");
const libraryPagers = [...document.querySelectorAll("[data-library-pager]")];

let photos = [];
let libraryPage = 1;
let lastSearch = "";
let searchTimer = 0;

function assetUrl(path) {
  const value = String(path || "");
  if (!value || value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return `/${value}`;
}

function setStatus(text) {
  statusEl.textContent = text || "";
}

function bindExclusiveChecks(root, name) {
  const boxes = [...root.querySelectorAll(`input[name="${name}"]`)];
  boxes.forEach((box) => {
    box.addEventListener("change", () => {
      if (box.checked) {
        boxes.forEach((other) => {
          if (other !== box) other.checked = false;
        });
      } else if (!boxes.some((other) => other.checked)) {
        box.checked = true;
      }
    });
  });
}

function keywordKey(value) {
  return String(value || "").trim().toLowerCase();
}

function checkedSeries(root, name) {
  const box = root.querySelector(`input[name="${name}"]:checked`);
  return box && box.value === "portrait" ? "portrait" : "reportage";
}

function setValidateButton(button, state) {
  if (!button) return;
  button.classList.toggle("is-ready", state === "ready");
  button.classList.toggle("is-valid", state === "valid");
  button.classList.toggle("is-busy", state === "busy");
  button.disabled = state === "idle" || state === "busy" || state === "valid";
  if (state === "busy") button.textContent = "Validation…";
  else if (state === "valid") button.textContent = "✓ Validé";
  else button.textContent = "Valider";
}

function textValues(edit) {
  return {
    title: edit.title.value,
    caption: edit.caption.value,
    place: edit.place.value,
    country: edit.country.value,
    year: edit.year.value,
    keyword: edit.keyword.value,
  };
}

function textsChanged(edit, saved) {
  const current = textValues(edit);
  return current.title !== saved.title
    || current.caption !== saved.caption
    || current.place !== saved.place
    || current.country !== saved.country
    || current.year !== saved.year
    || current.keyword !== saved.keyword;
}

function rememberPhoto(updated) {
  const index = photos.findIndex((item) => item.id === updated.id);
  if (index >= 0) photos[index] = { ...photos[index], ...updated };
  return index >= 0 ? photos[index] : updated;
}

async function patchPhoto(id, patch) {
  return api(`/atelier/api/photos/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("X-Atelier", "1");
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Erreur");
  return data;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible"));
    };
    img.src = url;
  });
}

async function preparePhotoFiles(file) {
  if (file.size > 40 * 1024 * 1024) throw new Error(`${file.name} est trop lourde.`);
  const img = await loadImage(file);
  const web = await canvasBlob(img, WEB_MAX_EDGE, 0.82);
  const preview = await canvasBlob(img, PREVIEW_MAX_EDGE, 0.78);
  let detail = file;
  if (file.size > MAX_BYTES || file.type === "image/png") {
    detail = await canvasBlob(img, 3200, 0.88);
  }
  if (detail.size > MAX_BYTES) throw new Error(`${file.name} reste trop lourde après réduction.`);
  return { detail, web, preview };
}

const LAYOUT_LABELS = {
  auto: "Automatique",
  port: "Portrait étroit",
  port3: "Portrait",
  squa: "Carré",
  land: "Paysage",
  land2: "Grand paysage",
};

function layoutFromRatio(ratio) {
  if (ratio < 0.75) return "port";
  if (ratio < 0.95) return "port3";
  if (ratio < 1.15) return "squa";
  return "land";
}

function layoutPixels(layout) {
  const mobile = window.innerWidth <= 800;
  const pad = mobile ? 20 : 45;
  const grid = Math.max(0, window.innerWidth - pad * 2);
  const share = mobile
    ? { port: 0.47, port3: 0.47, squa: 0.47, land: 1, land2: 1 }
    : { port: 0.14, port3: 0.16, squa: 0.2, land: 0.3, land2: 0.46 };
  const ratio = { port: 3 / 4, port3: 4 / 5, squa: 1, land: 3 / 2, land2: 3 / 2 };
  const width = Math.round(grid * share[layout]);
  const height = Math.round(width / ratio[layout]);
  return { width, height };
}

function fillLayoutSizes(select, photoRatio) {
  [...select.options].forEach((option) => {
    const layout = option.value === "auto" ? (photoRatio ? layoutFromRatio(photoRatio) : "") : option.value;
    const name = LAYOUT_LABELS[option.value];
    if (!layout) {
      option.textContent = name;
      return;
    }
    const size = layoutPixels(layout);
    option.textContent = `${name} (${size.width} × ${size.height} px)`;
  });
}

function refreshLayoutSizes() {
  document.querySelectorAll(".library-item").forEach((item) => {
    const select = item.querySelector('select[name="layout"]');
    const img = item.querySelector("img");
    if (!select) return;
    const ratio = img && img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0;
    fillLayoutSizes(select, ratio);
  });
}

function canvasBlob(img, maxEdge, quality) {
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Encodage impossible"))),
      "image/jpeg",
      quality
    );
  });
}

function titleFromName(name) {
  return String(name || "")
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

function decodeIptcText(bytes, utf8) {
  const encodings = utf8 ? ["utf-8", "windows-1252"] : ["utf-8", "windows-1252"];
  for (const encoding of encodings) {
    try {
      const text = new TextDecoder(encoding, { fatal: encoding === "utf-8" }).decode(bytes);
      const clean = text.replace(/\s+/g, " ").trim();
      if (clean) return clean;
    } catch {
      /* try the next encoding */
    }
  }
  return "";
}

function looksDamaged(text) {
  return /[È‡ËÍÌ]/.test(String(text || ""));
}

function frenchCountry(value) {
  const key = String(value || "").trim().toLowerCase();
  const names = {
    "russian federation": "Russie",
    russia: "Russie",
    "saudi arabia": "Arabie saoudite",
    romania: "Roumanie",
    mozambique: "Mozambique",
    france: "France",
    china: "Chine",
    "ivory coast": "Côte d'Ivoire",
    "cote d'ivoire": "Côte d'Ivoire",
  };
  return names[key] || String(value || "").trim();
}

function usableCountry(country, headline, caption, place) {
  const value = String(country || "").trim();
  if (!value) return "";
  if (value.toLowerCase() !== "france") return value;
  const text = `${headline || ""} ${caption || ""} ${place || ""}`;
  return /\b(france|paris|amiens|lyon|marseille|lille|bordeaux|nantes|toulouse)\b/i.test(text) ? value : "";
}

function yearFromIptcText(...values) {
  for (const value of values) {
    const years = String(value || "").match(/\b(?:19|20)\d{2}\b/g);
    if (years && years.length) return years[years.length - 1];
  }
  return "";
}

function parseIptcBlock(bytes) {
  const fields = {};
  let utf8 = false;
  let offset = 0;
  while (offset + 5 <= bytes.length) {
    if (bytes[offset] !== 0x1c) break;
    const record = bytes[offset + 1];
    const dataset = bytes[offset + 2];
    let size = (bytes[offset + 3] << 8) | bytes[offset + 4];
    let start = offset + 5;
    if (size & 0x8000) {
      const lengthBytes = size & 0x7fff;
      if (start + lengthBytes > bytes.length) break;
      size = 0;
      for (let i = 0; i < lengthBytes; i += 1) size = (size << 8) | bytes[start + i];
      start += lengthBytes;
    }
    const end = start + size;
    if (end > bytes.length) break;
    const value = bytes.subarray(start, end);
    if (record === 1 && dataset === 90) {
      utf8 = value.length >= 3 && value[0] === 0x1b && value[1] === 0x25 && value[2] === 0x47;
    } else if (record === 2) {
      const text = decodeIptcText(value, utf8);
      if (text) {
        if (!fields[dataset]) fields[dataset] = text;
        else if (dataset === 25) fields[dataset] = `${fields[dataset]}, ${text}`;
      }
    }
    offset = end;
  }
  const rawCaption = fields[120] || "";
  const headline = fields[105] || "";
  const caption = looksDamaged(rawCaption) && headline && !looksDamaged(headline) ? headline : rawCaption;
  const place = fields[90] === "Darhan" ? "Dahran" : fields[90] || "";
  return {
    caption,
    headline,
    place,
    country: usableCountry(frenchCountry(fields[101] || ""), headline, caption, place),
    year: yearFromIptcText(caption, rawCaption, headline),
  };
}

function findIptcBytes(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const size = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (size < 2 || offset + 2 + size > bytes.length) break;
    if (marker === 0xed) {
      const start = offset + 4;
      const end = offset + 2 + size;
      const header = String.fromCharCode(...bytes.subarray(start, Math.min(start + 14, end)));
      if (header.startsWith("Photoshop 3.0")) {
        let cursor = start + 14;
        while (cursor + 12 <= end) {
          if (String.fromCharCode(...bytes.subarray(cursor, cursor + 4)) !== "8BIM") break;
          const resource = (bytes[cursor + 4] << 8) | bytes[cursor + 5];
          const nameLen = bytes[cursor + 6];
          const nameSize = nameLen + (nameLen % 2 === 0 ? 1 : 0);
          const dataLenOffset = cursor + 7 + nameSize;
          if (dataLenOffset + 4 > end) break;
          const dataLen =
            (bytes[dataLenOffset] << 24) |
            (bytes[dataLenOffset + 1] << 16) |
            (bytes[dataLenOffset + 2] << 8) |
            bytes[dataLenOffset + 3];
          const dataStart = dataLenOffset + 4;
          const dataEnd = dataStart + dataLen;
          if (dataEnd > end) break;
          if (resource === 0x0404) return bytes.subarray(dataStart, dataEnd);
          cursor = dataEnd + (dataLen % 2);
        }
      }
    }
    offset += 2 + size;
  }
  return null;
}

async function readJpegIptc(file) {
  const empty = { caption: "", headline: "", place: "", country: "", year: "" };
  if (!file || file.type === "image/png" || file.type === "image/webp") return empty;
  try {
    const block = findIptcBytes(await file.arrayBuffer());
    return block ? parseIptcBlock(block) : empty;
  } catch {
    return empty;
  }
}

function libraryPageSize() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--atelier-page-size").trim();
  const size = Number.parseInt(raw, 10);
  return Number.isFinite(size) && size > 0 ? size : 25;
}

function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function photoSearchHaystack(photo) {
  return normalizeSearchText(
    [
      photo.id,
      photo.title,
      photo.caption,
      photo.place,
      photo.country,
      photo.year,
      photo.keyword,
      photo.series === "portrait" ? "portrait portraits" : "reportage reportages",
      photo.source_file,
    ].join(" ")
  );
}

function photoMatchesSearch(photo, query) {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const hay = photoSearchHaystack(photo);
  return q.split(/\s+/).filter(Boolean).every((token) => hay.includes(token));
}

function filteredPhotos() {
  const series = filterSeries.value;
  const query = filterSearch ? filterSearch.value : "";
  return photos.filter((photo) => (!series || photo.series === series) && photoMatchesSearch(photo, query));
}

function libraryPageCount(total) {
  return Math.max(1, Math.ceil(total / libraryPageSize()) || 1);
}

function clampLibraryPage(total) {
  const pages = libraryPageCount(total);
  if (libraryPage > pages) libraryPage = pages;
  if (libraryPage < 1) libraryPage = 1;
  return pages;
}

function pageForIndex(index) {
  return Math.floor(Math.max(0, index) / libraryPageSize()) + 1;
}

function hasUnsavedTexts() {
  return [...libraryEl.querySelectorAll(".card-edit")].some((edit) => edit.dataset.dirty === "1");
}

function confirmLeavePage() {
  if (!hasUnsavedTexts()) return true;
  return confirm("Des textes ne sont pas validés. Continuer quand même ?");
}

function scrollLibraryToTop() {
  const topPager = document.querySelector(".library-pagination--top");
  const target = topPager && !topPager.hidden ? topPager : libraryEl;
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function updateLibraryChrome(visible, pagePhotos, pages, start) {
  const size = libraryPageSize();
  const from = visible.length ? start + 1 : 0;
  const to = start + pagePhotos.length;
  const noun = visible.length > 1 ? "photos" : "photo";
  const narrowed = visible.length !== photos.length;
  const base = narrowed
    ? `${visible.length} ${noun} sur ${photos.length}`
    : `${visible.length} ${noun}`;
  countEl.textContent = visible.length > size ? `${base} · ${from}–${to}` : base;
  const showPager = visible.length > size;
  libraryPagers.forEach((pager) => {
    pager.hidden = !showPager;
    const current = pager.querySelector("[data-page-current]");
    const total = pager.querySelector("[data-page-total]");
    const prev = pager.querySelector("[data-page-prev]");
    const next = pager.querySelector("[data-page-next]");
    if (current) current.textContent = String(libraryPage);
    if (total) total.textContent = String(pages);
    if (prev) prev.disabled = libraryPage <= 1;
    if (next) next.disabled = libraryPage >= pages;
  });
}

async function refresh() {
  photos = await api("/atelier/api/photos");
  render();
}

function render({ resetPage = false } = {}) {
  if (resetPage) libraryPage = 1;
  const visible = filteredPhotos();
  const pages = clampLibraryPage(visible.length);
  const start = (libraryPage - 1) * libraryPageSize();
  const pagePhotos = visible.slice(start, start + libraryPageSize());
  updateLibraryChrome(visible, pagePhotos, pages, start);
  libraryEl.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement("li");
    empty.className = "library-empty";
    const searching = !!(filterSearch && filterSearch.value.trim());
    empty.textContent = photos.length
      ? (searching ? "Aucune photo pour cette recherche." : "Aucune photo pour ce filtre.")
      : "Aucune photo dans l’atelier.";
    libraryEl.append(empty);
    return;
  }
  pagePhotos.forEach((photo) => {
    const item = document.createElement("li");
    item.className = "library-item";
    const img = document.createElement("img");
    img.src = assetUrl(photo.preview || photo.web || photo.image);
    img.alt = photo.alt || photo.title;
    const edit = document.createElement("form");
    edit.className = "card-edit";
    edit.innerHTML = `
      <label>Titre<input name="title" value=""></label>
      <label>Légende<input name="caption" value=""></label>
      <label>Lieu<input name="place" value=""></label>
      <label>Pays<input name="country" value=""></label>
      <label>Année<input name="year" value=""></label>
      <label>Mot-clé<input name="keyword" value=""></label>
      <fieldset class="series-picks">
        <legend>Série</legend>
        <label class="check"><input type="checkbox" name="series" value="reportage"> Reportages</label>
        <label class="check"><input type="checkbox" name="series" value="portrait"> Portraits</label>
      </fieldset>
      <label>Taille
        <select name="layout">
          <option value="auto">Automatique</option>
          <option value="port">Portrait étroit</option>
          <option value="port3">Portrait</option>
          <option value="squa">Carré</option>
          <option value="land">Paysage</option>
          <option value="land2">Grand paysage</option>
        </select>
      </label>
      <label class="check"><input type="checkbox" name="exposed"> Publiée</label>
      <label class="check"><input type="checkbox" name="carousel"> Diaporama</label>
      <label class="check"><input type="checkbox" name="hero"> Image hero</label>
      <div class="row-actions wide">
        <button type="submit" class="button-validate" data-save disabled>Valider</button>
        <button type="button" class="quiet" data-up>Monter</button>
        <button type="button" class="quiet" data-down>Descendre</button>
        <button type="button" class="quiet" data-replace>Remplacer</button>
        <button type="button" class="quiet" data-del>Supprimer</button>
        <input type="file" accept="image/jpeg,image/png,image/webp" data-replace-file hidden>
      </div>
    `;
    edit.title.value = photo.title || "";
    edit.caption.value = photo.caption || "";
    edit.place.value = photo.place || "";
    edit.country.value = photo.country || "";
    edit.year.value = photo.year || "";
    edit.keyword.value = photo.keyword || "";
    edit.querySelectorAll('input[name="series"]').forEach((box) => {
      box.checked = box.value === (photo.series || "reportage");
    });
    bindExclusiveChecks(edit, "series");
    edit.layout.value = photo.layout || "auto";
    const photoRatio = () => (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0);
    fillLayoutSizes(edit.layout, photoRatio());
    img.addEventListener("load", () => fillLayoutSizes(edit.layout, photoRatio()));
    edit.exposed.checked = !!photo.exposed;
    edit.carousel.checked = !!photo.carousel;
    edit.hero.checked = !!photo.hero;
    const saveBtn = edit.querySelector("[data-save]");
    let savedTexts = {
      title: photo.title || "",
      caption: photo.caption || "",
      place: photo.place || "",
      country: photo.country || "",
      year: photo.year || "",
      keyword: photo.keyword || "",
    };
    let current = photo;
    let saveChain = Promise.resolve();
    const syncTextButton = () => {
      const dirty = textsChanged(edit, savedTexts);
      edit.dataset.dirty = dirty ? "1" : "0";
      setValidateButton(saveBtn, dirty ? "ready" : "idle");
    };
    const queueSave = (task) => {
      saveChain = saveChain.then(task, task);
      return saveChain;
    };
    const saveChoices = (patch, revert) => queueSave(async () => {
      try {
        const updated = rememberPhoto(await patchPhoto(current.id, patch));
        current = updated;
        if ((filterSeries.value && updated.series !== filterSeries.value) || !photoMatchesSearch(updated, filterSearch ? filterSearch.value : "")) {
          render();
          return;
        }
        setStatus("");
      } catch (error) {
        revert();
        setStatus(error.message);
      }
    });
    edit.dataset.dirty = "0";
    setValidateButton(saveBtn, "idle");
    edit.addEventListener("input", (event) => {
      if (event.target && event.target.matches("input[name='title'], input[name='caption'], input[name='place'], input[name='country'], input[name='year'], input[name='keyword']")) {
        syncTextButton();
      }
    });
    edit.querySelectorAll('input[name="series"]').forEach((box) => {
      box.addEventListener("change", () => {
        const previous = current.series || "reportage";
        const series = checkedSeries(edit, "series");
        if (series === previous) return;
        saveChoices({ series }, () => {
          edit.querySelectorAll('input[name="series"]').forEach((item) => {
            item.checked = item.value === previous;
          });
        });
      });
    });
    edit.layout.addEventListener("change", () => {
      const previous = current.layout || "auto";
      const layout = edit.layout.value;
      if (layout === previous) return;
      saveChoices({ layout }, () => {
        edit.layout.value = previous;
      });
    });
    edit.exposed.addEventListener("change", () => {
      const previous = !!current.exposed;
      const exposed = edit.exposed.checked;
      if (exposed === previous) return;
      saveChoices({ exposed }, () => {
        edit.exposed.checked = previous;
      });
    });
    edit.carousel.addEventListener("change", () => {
      const previous = !!current.carousel;
      const carousel = edit.carousel.checked;
      if (carousel === previous) return;
      saveChoices({ carousel }, () => {
        edit.carousel.checked = previous;
      });
    });
    edit.hero.addEventListener("change", () => {
      const previous = !!current.hero;
      const hero = edit.hero.checked;
      if (hero === previous) return;
      saveChoices({ hero }, () => {
        edit.hero.checked = previous;
      }).then(() => render());
    });
    edit.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!textsChanged(edit, savedTexts)) {
        setValidateButton(saveBtn, "idle");
        return;
      }
      setValidateButton(saveBtn, "busy");
      try {
        await queueSave(async () => {
          const updated = rememberPhoto(await patchPhoto(current.id, textValues(edit)));
          current = updated;
          savedTexts = {
            title: updated.title || "",
            caption: updated.caption || "",
            place: updated.place || "",
            country: updated.country || "",
            year: updated.year || "",
            keyword: updated.keyword || "",
          };
          if (updated.hero) {
            photos.forEach((item) => {
              if (item.id !== updated.id && keywordKey(item.keyword) === keywordKey(updated.keyword)) {
                item.hero = false;
              }
            });
          }
          edit.title.value = savedTexts.title;
          edit.caption.value = savedTexts.caption;
          edit.place.value = savedTexts.place;
          edit.country.value = savedTexts.country;
          edit.year.value = savedTexts.year;
          edit.keyword.value = savedTexts.keyword;
          edit.dataset.dirty = "0";
          render();
        });
        setValidateButton(saveBtn, "valid");
        setStatus("");
      } catch (error) {
        setValidateButton(saveBtn, "ready");
        setStatus(error.message);
      }
    });
    const replaceInput = edit.querySelector("[data-replace-file]");
    edit.querySelector("[data-replace]").addEventListener("click", () => {
      replaceInput.value = "";
      replaceInput.click();
    });
    replaceInput.addEventListener("change", async () => {
      const file = replaceInput.files && replaceInput.files[0];
      if (!file) return;
      if (!confirm("Remplacer le fichier de cette photo ? Les données restent.")) return;
      const replaceBtn = edit.querySelector("[data-replace]");
      replaceBtn.disabled = true;
      setStatus("Remplacement…");
      try {
        const prepared = await preparePhotoFiles(file);
        const body = new FormData();
        body.set("source_file", file.name);
        body.set("detail", prepared.detail, file.name.replace(/\.[^.]+$/, ".jpg"));
        body.set("web", prepared.web, "web.jpg");
        body.set("preview", prepared.preview, "preview.jpg");
        const updated = rememberPhoto(await api(`/atelier/api/photos/${current.id}`, { method: "PUT", body }));
        current = updated;
        img.src = assetUrl(updated.preview || updated.web || updated.image);
        setStatus("Photo remplacée.");
      } catch (error) {
        setStatus(error.message);
      } finally {
        replaceBtn.disabled = false;
        replaceInput.value = "";
      }
    });
    edit.querySelector("[data-del]").addEventListener("click", async () => {
      if (!confirm("Supprimer cette photo ?")) return;
      try {
        await api(`/atelier/api/photos/${current.id}`, { method: "DELETE" });
        photos = photos.filter((photo) => photo.id !== current.id);
        await refresh();
      } catch (error) {
        setStatus(error.message);
      }
    });
    edit.querySelector("[data-up]").addEventListener("click", () => move(current.id, -1));
    edit.querySelector("[data-down]").addEventListener("click", () => move(current.id, 1));
    item.append(img, edit);
    libraryEl.append(item);
  });
}

async function move(id, delta) {
  const visible = filteredPhotos();
  const index = visible.findIndex((photo) => photo.id === id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= visible.length) return;
  const from = photos.findIndex((photo) => photo.id === visible[index].id);
  const to = photos.findIndex((photo) => photo.id === visible[target].id);
  if (from < 0 || to < 0) return;
  const copy = photos.slice();
  const swap = copy[from];
  copy[from] = copy[to];
  copy[to] = swap;
  const orders = copy.map((photo, i) => ({ id: photo.id, order: (i + 1) * 10 }));
  try {
    await api("/atelier/api/photos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orders }),
    });
    photos = await api("/atelier/api/photos");
    const nextVisible = filteredPhotos();
    const nextIndex = nextVisible.findIndex((photo) => photo.id === id);
    if (nextIndex >= 0) libraryPage = pageForIndex(nextIndex);
    render();
  } catch (error) {
    setStatus(error.message);
  }
}

const uploadBtn = form.querySelector(".button-validate");
setValidateButton(uploadBtn, "idle");
filesInput.addEventListener("change", () => {
  setValidateButton(uploadBtn, filesInput.files && filesInput.files.length ? "ready" : "idle");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const files = [...(filesInput.files || [])];
  if (!files.length) {
    setStatus("Choisissez au moins une photo.");
    return;
  }
  setValidateButton(uploadBtn, "busy");
  setStatus("Validation…");
  try {
    for (const file of files) {
      const prepared = await preparePhotoFiles(file);
      const iptc = await readJpegIptc(file);
      const fallback = titleFromName(file.name);
      const body = new FormData();
      body.set("title", iptc.headline || fallback);
      body.set("caption", iptc.caption || iptc.headline || fallback);
      body.set("place", iptc.place || "");
      body.set("series", checkedSeries(form, "default-series"));
      body.set("exposed", defaultExposed.checked ? "1" : "0");
      body.set("carousel", defaultCarousel.checked ? "1" : "0");
      body.set("layout", "auto");
      body.set("keyword", defaultKeyword ? defaultKeyword.value : "");
      body.set("country", (defaultCountry && defaultCountry.value) || iptc.country || "");
      body.set("year", iptc.year || "");
      body.set("source_file", file.name);
      body.set("detail", prepared.detail, file.name.replace(/\.[^.]+$/, ".jpg"));
      body.set("web", prepared.web, "web.jpg");
      body.set("preview", prepared.preview, "preview.jpg");
      await api("/atelier/api/photos", { method: "POST", body });
    }
    filesInput.value = "";
    setValidateButton(uploadBtn, "valid");
    setStatus("Photos validées.");
    photos = await api("/atelier/api/photos");
    libraryPage = libraryPageCount(filteredPhotos().length);
    render();
    setValidateButton(uploadBtn, "idle");
  } catch (error) {
    setValidateButton(uploadBtn, filesInput.files && filesInput.files.length ? "ready" : "idle");
    setStatus(error.message);
  }
});

function applySearch() {
  searchTimer = 0;
  if (!filterSearch) return;
  if (!confirmLeavePage()) {
    filterSearch.value = lastSearch;
    return;
  }
  lastSearch = filterSearch.value;
  render({ resetPage: true });
}

bindExclusiveChecks(form, "default-series");
filterSeries.addEventListener("change", () => {
  if (!confirmLeavePage()) {
    filterSeries.value = filterSeries.dataset.current || "";
    return;
  }
  filterSeries.dataset.current = filterSeries.value;
  render({ resetPage: true });
});
filterSeries.dataset.current = filterSeries.value;
if (filterSearch) {
  filterSearch.addEventListener("input", () => {
    if (searchTimer) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(applySearch, 80);
  });
  filterSearch.addEventListener("search", () => {
    if (searchTimer) window.clearTimeout(searchTimer);
    applySearch();
  });
}
libraryPagers.forEach((pager) => {
  const prev = pager.querySelector("[data-page-prev]");
  const next = pager.querySelector("[data-page-next]");
  if (prev) {
    prev.addEventListener("click", () => {
      if (libraryPage <= 1 || !confirmLeavePage()) return;
      libraryPage -= 1;
      render();
      scrollLibraryToTop();
    });
  }
  if (next) {
    next.addEventListener("click", () => {
      const pages = libraryPageCount(filteredPhotos().length);
      if (libraryPage >= pages || !confirmLeavePage()) return;
      libraryPage += 1;
      render();
      scrollLibraryToTop();
    });
  }
});
window.addEventListener("resize", refreshLayoutSizes);
refresh().catch((error) => setStatus(error.message));

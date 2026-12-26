const WEB_MAX_EDGE = 1800;
const PREVIEW_MAX_EDGE = 720;
const MAX_BYTES = 12_000_000;

const form = document.getElementById("photo-form");
const filesInput = document.getElementById("files");
const statusEl = document.getElementById("form-status");
const libraryEl = document.getElementById("library");
const countEl = document.getElementById("count");
const filterSeries = document.getElementById("filter-series");
const defaultExposed = document.getElementById("default-exposed");
const defaultCarousel = document.getElementById("default-carousel");

let photos = [];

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

function checkedSeries(root, name) {
  const box = root.querySelector(`input[name="${name}"]:checked`);
  return box && box.value === "portrait" ? "portrait" : "reportage";
}

function setValidateButton(button, state) {
  if (!button) return;
  button.classList.toggle("is-valid", state === "valid");
  button.disabled = state === "busy";
  if (state === "busy") button.textContent = "Validation…";
  else if (state === "valid") button.textContent = "✓ Validé";
  else button.textContent = "Valider";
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

async function refresh() {
  photos = await api("/atelier/api/photos");
  render();
}

function render() {
  const series = filterSeries.value;
  const visible = photos.filter((photo) => !series || photo.series === series);
  countEl.textContent = `${visible.length} photo${visible.length > 1 ? "s" : ""}`;
  libraryEl.replaceChildren();
  visible.forEach((photo, index) => {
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
      <label>Année<input name="year" value=""></label>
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
      <div class="row-actions wide">
        <button type="submit" class="button-validate" data-save>Valider</button>
        <button type="button" class="quiet" data-up>Monter</button>
        <button type="button" class="quiet" data-down>Descendre</button>
        <button type="button" class="quiet" data-del>Supprimer</button>
      </div>
    `;
    edit.title.value = photo.title || "";
    edit.caption.value = photo.caption || "";
    edit.place.value = photo.place || "";
    edit.year.value = photo.year || "";
    edit.querySelectorAll('input[name="series"]').forEach((box) => {
      box.checked = box.value === (photo.series || "reportage");
    });
    bindExclusiveChecks(edit, "series");
    edit.layout.value = photo.layout || "auto";
    edit.exposed.checked = !!photo.exposed;
    edit.carousel.checked = !!photo.carousel;
    const saveBtn = edit.querySelector("[data-save]");
    const markDirty = () => setValidateButton(saveBtn, "ready");
    edit.addEventListener("input", markDirty);
    edit.addEventListener("change", markDirty);
    edit.addEventListener("submit", async (event) => {
      event.preventDefault();
      setValidateButton(saveBtn, "busy");
      try {
        const updated = await api(`/atelier/api/photos/${photo.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: edit.title.value,
            caption: edit.caption.value,
            place: edit.place.value,
            year: edit.year.value,
            series: checkedSeries(edit, "series"),
            layout: edit.layout.value,
            exposed: edit.exposed.checked,
            carousel: edit.carousel.checked,
          }),
        });
        const index = photos.findIndex((item) => item.id === photo.id);
        if (index >= 0) photos[index] = { ...photos[index], ...updated };
        if (filterSeries.value && updated.series !== filterSeries.value) {
          render();
          return;
        }
        setValidateButton(saveBtn, "valid");
        setStatus("");
      } catch (error) {
        setValidateButton(saveBtn, "ready");
        setStatus(error.message);
      }
    });
    edit.querySelector("[data-del]").addEventListener("click", async () => {
      if (!confirm("Supprimer cette photo ?")) return;
      try {
        await api(`/atelier/api/photos/${photo.id}`, { method: "DELETE" });
        await refresh();
      } catch (error) {
        setStatus(error.message);
      }
    });
    edit.querySelector("[data-up]").addEventListener("click", () => move(photo.id, -1));
    edit.querySelector("[data-down]").addEventListener("click", () => move(photo.id, 1));
    item.append(img, edit);
    libraryEl.append(item);
    void index;
  });
}

async function move(id, delta) {
  const index = photos.findIndex((photo) => photo.id === id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= photos.length) return;
  const copy = photos.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  const orders = copy.map((photo, i) => ({ id: photo.id, order: (i + 1) * 10 }));
  try {
    await api("/atelier/api/photos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orders }),
    });
    await refresh();
  } catch (error) {
    setStatus(error.message);
  }
}

const uploadBtn = form.querySelector(".button-validate");
filesInput.addEventListener("change", () => setValidateButton(uploadBtn, "ready"));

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
      if (file.size > 40 * 1024 * 1024) throw new Error(`${file.name} est trop lourde.`);
      const img = await loadImage(file);
      const web = await canvasBlob(img, WEB_MAX_EDGE, 0.82);
      const preview = await canvasBlob(img, PREVIEW_MAX_EDGE, 0.78);
      let detail = file;
      if (file.size > MAX_BYTES || file.type === "image/png") {
        detail = await canvasBlob(img, 3200, 0.88);
      }
      if (detail.size > MAX_BYTES) throw new Error(`${file.name} reste trop lourde après réduction.`);
      const body = new FormData();
      body.set("title", titleFromName(file.name));
      body.set("caption", titleFromName(file.name));
      body.set("series", checkedSeries(form, "default-series"));
      body.set("exposed", defaultExposed.checked ? "1" : "0");
      body.set("carousel", defaultCarousel.checked ? "1" : "0");
      body.set("layout", "auto");
      body.set("source_file", file.name);
      body.set("detail", detail, file.name.replace(/\.[^.]+$/, ".jpg"));
      body.set("web", web, "web.jpg");
      body.set("preview", preview, "preview.jpg");
      await api("/atelier/api/photos", { method: "POST", body });
    }
    filesInput.value = "";
    setValidateButton(uploadBtn, "valid");
    setStatus("Photos validées.");
    await refresh();
  } catch (error) {
    setValidateButton(uploadBtn, "ready");
    setStatus(error.message);
  }
});

bindExclusiveChecks(form, "default-series");
filterSeries.addEventListener("change", render);
refresh().catch((error) => setStatus(error.message));

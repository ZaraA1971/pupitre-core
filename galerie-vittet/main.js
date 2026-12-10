/** Collection page 1: 15 works (3 vertical columns). Room for the gallery block below. */
const PAGE_SIZE_FIRST = 15;
/** From page 2: gallery hidden → 18 works. */
const PAGE_SIZE_NEXT = 18;
const PAGE_WINDOW = 5;
/** Tabs: peinture | miniature | nicolle←aquarelle/artiste | dessin←Dessins & Gouaches. */
const SECTIONS = ["peinture", "miniature", "nicolle", "dessin"];
const CONTACT_MAIL = "vittet.claude@yahoo.fr";

function t(key, vars) {
  return window.GalerieI18n ? window.GalerieI18n.t(key, vars) : key;
}

function sectionLabel(key) {
  return window.GalerieI18n
    ? window.GalerieI18n.sectionLabel(key)
    : key;
}

const filters = [...document.querySelectorAll(".filter")];
const grid = document.getElementById("art-grid");
const collectionStatus = document.getElementById("collection-status");
const collectionEndLabel = document.getElementById("collection-end-label");
const collectionPanel = document.getElementById("collection-panel");
const pagination = document.getElementById("pagination");
const pagePrev = pagination.querySelector(".page-prev");
const pageNext = pagination.querySelector(".page-next");
const pageNumbers = document.getElementById("page-numbers");
const dialog = document.querySelector(".lightbox");
const dialogPhoto = dialog.querySelector(".lightbox-photo");
const dialogImage = dialog.querySelector(".lightbox-photo img");
const dialogLoupe = dialog.querySelector(".lightbox-loupe");
const dialogZoomGauge = dialog.querySelector(".lightbox-zoom-gauge");
const dialogZoomRange = dialog.querySelector(".lightbox-zoom-range");
const dialogZoomGaugeValue = dialog.querySelector(".lightbox-zoom-gauge-value");
const dialogZoomStatus = dialog.querySelector(".lightbox-zoom-status");
const dialogArtist = document.getElementById("lightbox-artist");
const dialogTitle = document.getElementById("lightbox-title");
const dialogSupport = document.getElementById("lightbox-support");
const dialogSupportBlock = document.getElementById("lightbox-support-block");
const dialogDimensions = document.getElementById("lightbox-dimensions");
const dialogDimensionsBlock = document.getElementById("lightbox-dimensions-block");
const dialogNote = dialog.querySelector(".lightbox-note");
const dialogNoteBlock = document.getElementById("lightbox-note-block");
const dialogCta = document.getElementById("lightbox-cta");
const dialogPos = dialog.querySelector(".lightbox-pos");
const dialogPrev = dialog.querySelector(".lightbox-prev");
const dialogNext = dialog.querySelector(".lightbox-next");
let siteSearch = document.getElementById("site-search");
let siteSearchInput = document.getElementById("site-search-input");
let searchPage = document.getElementById("recherche");
let searchStatus = document.getElementById("search-status");
let searchLede = document.getElementById("search-lede");
let searchGrid = document.getElementById("search-grid");
const heroStage = document.querySelector(".hero-stage");
const heroViewport = document.querySelector(".hero-viewport");
const heroDots = document.getElementById("hero-dots");
const heroTitle = document.getElementById("hero-title");
const heroArtist = document.getElementById("hero-artist");
const heroCurrent = document.querySelector(".hero-current");
const heroTotal = document.querySelector(".hero-total");
const heroLive = document.getElementById("hero-live");
const heroPrevBtn = heroStage.querySelector(".hero-prev");
const heroNextBtn = heroStage.querySelector(".hero-next");

/** Slides hero — remplies uniquement après /api/oeuvres (pas de placeholders HTML). */
let slides = [];
/** Œuvres liées aux slides hero (pour lightbox). */
let heroWorks = [];
/** true une fois syncHeroFromWorks terminé (évite un 1er démarrage fantôme). */
let heroSynced = false;

let heroIndex = 0;
let openButton = null;
let opener = null;
let works = [];
let activeSection = "peinture";
let currentPage = 1;
let cardObserver = null;
let cards = [];
let searchCards = [];
let searchQuery = "";
let searchMode = false;
let lightboxSource = "grid";

/** Lightbox loupe — web par défaut ; original lazy au zoom. */
const LOUPE_ZOOM_MIN = 1;
/** Chrome loupe (Quitter + jauge) : masqué après idle, réaffiché à l’action. */
const LOUPE_CHROME_IDLE_MS = 3000;
let lightboxDisplaySrc = "";
let lightboxOriginalSrc = "";
let lightboxZoomed = false;
let lightboxZoomLoading = false;
let lightboxZoomToken = 0;
/** Phys props of the open lightbox work (resting view). */
let lightboxSizeProps = { physW: 1, physH: 1, soft: 1, edgeCm: 0 };
/** Taille affichée lightbox normale (avant loupe) — base 100 %. */
let lightboxDefaultFit = { w: 0, h: 0 };
let zoomPan = { x: 0, y: 0 };
/** Facteur CSS relatif au contain loupe courant. */
let zoomScale = 1;
/**
 * Niveau utilisateur : 1 = 100 % du fit lightbox.
 * Plafond = loupeZoomMax = min(naturalW/displayW, naturalH/displayH) (pas d’upscale).
 */
let zoomLevel = LOUPE_ZOOM_MIN;
/** Max jauge pour l’œuvre courante (≥ 1). Si native déjà atteinte → 1 + jauge désactivée. */
let loupeZoomMax = 1;
let zoomDrag = null;
let zoomMoved = false;
let loupeChromeTimer = null;

function pad(value) {
  return String(value).padStart(2, "0");
}

function wrap(index, length) {
  return (index % length + length) % length;
}

function prefersReduce() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (error) {
    return false;
  }
}

function categoriesOf(work) {
  const raw = work.categories;
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") return raw.split(/\s+/).filter(Boolean);
  return [];
}

function factsLine(work) {
  if (
    window.GalerieI18n &&
    typeof window.GalerieI18n.localizeFacts === "function"
  ) {
    return window.GalerieI18n.localizeFacts(work.support, work.dimensions);
  }
  return [work.support, work.dimensions].filter(Boolean).join(" · ");
}

function displaySupport(value) {
  if (
    window.GalerieI18n &&
    typeof window.GalerieI18n.localizeSupport === "function"
  ) {
    return window.GalerieI18n.localizeSupport(value);
  }
  return value || "";
}

function displayDimensions(value) {
  if (
    window.GalerieI18n &&
    typeof window.GalerieI18n.localizeDimensions === "function"
  ) {
    return window.GalerieI18n.localizeDimensions(value);
  }
  return value || "";
}

/* Phys size — knobs in style.css :root.
 * Guides: FR H×W (« avec cadre » wins); grille = aspect × soft log
 * (plein cadre si edge ≥ ref). Lightbox = même soft / aspect que la grille. */
const SIZE_CSS_FALLBACKS = {
  "--size-ref-cm": 24,
  "--size-log-k": 0.8,
  "--size-min-scale": 0.62,
  "--loupe-max": 1.8,
  "--loupe-small-max": 1.2,
  "--loupe-small-edge-cm": 15,
};

function cssNum(name, fallback = SIZE_CSS_FALLBACKS[name]) {
  try {
    const n = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    );
    return Number.isFinite(n) ? n : fallback;
  } catch (_) {
    return fallback;
  }
}

function parseFrCmNumber(raw) {
  const n = parseFloat(
    String(raw || "")
      .replace(/\s+/g, "")
      .replace(",", ".")
  );
  return Number.isFinite(n) && n > 0 ? n : NaN;
}

function pairFromMatch(match) {
  if (!match) return null;
  const h = parseFrCmNumber(match[1]);
  const w = parseFrCmNumber(match[2]);
  return Number.isFinite(h) && Number.isFinite(w) ? { w, h } : null;
}

/** { w, h } cm from Atelier `dimensions` (FR = H × W). « avec cadre » wins. */
function parsePhysCm(raw) {
  const text = String(raw || "")
    .replace(/\u00a0/g, " ")
    .trim();
  if (!text || /\bpx\b/i.test(text)) return null;
  const unit = "(?:cm|centim[eè]tres?)\\b";
  const pairRe = `([\\d\\s.,]+)\\s*[x×X]\\s*([\\d\\s.,]+)\\s*${unit}`;

  const framed = pairFromMatch(
    text.match(
      new RegExp(`(?:avec\\s+cadre|with\\s+frame|cadre)\\s*:?\\s*${pairRe}`, "i")
    )
  );
  if (framed) return framed;

  const diam = text.match(
    new RegExp(`(?:diam[eè]tre|ø|diameter)\\s*:?\\s*([\\d\\s.,]+)\\s*${unit}`, "i")
  );
  if (diam) {
    const d = parseFrCmNumber(diam[1]);
    return Number.isFinite(d) ? { w: d, h: d } : null;
  }

  const pair = pairFromMatch(text.match(new RegExp(pairRe)));
  if (pair) return pair;

  const single = text.match(new RegExp(`([\\d\\s.,]+)\\s*${unit}`, "i"));
  if (single) {
    const n = parseFrCmNumber(single[1]);
    return Number.isFinite(n) ? { w: n, h: n } : null;
  }
  return null;
}

function roundPhys(n) {
  return Math.round(n * 1000) / 1000;
}

/** soft log : ≥ ref → 1 ; sinon ln(1+k·cm)/ln(1+k·ref), plancher --size-min-scale. */
function softSizeScale(edgeCm) {
  const refRaw = cssNum("--size-ref-cm");
  const kRaw = cssNum("--size-log-k");
  const floor = Math.min(1, Math.max(0.05, cssNum("--size-min-scale")));
  const ref = refRaw > 0 ? refRaw : SIZE_CSS_FALLBACKS["--size-ref-cm"];
  const k = kRaw > 0 ? kRaw : SIZE_CSS_FALLBACKS["--size-log-k"];
  if (!(edgeCm > 0) || edgeCm >= ref) return 1;
  const den = Math.log(1 + k * ref);
  const num = Math.log(1 + k * edgeCm);
  let soft =
    den > 0 && Number.isFinite(num) ? num / den : Math.min(1, edgeCm / ref);
  soft = Math.min(1, Math.max(0, soft));
  return soft > 0 && soft < floor ? floor : soft;
}

/** Aspect (long côté = 1) + soft pour CSS grille. */
function physBox(dims, soft) {
  const edge = Math.max(dims.w, dims.h);
  return {
    physW: roundPhys(dims.w / edge),
    physH: roundPhys(dims.h / edge),
    soft: roundPhys(soft),
    edgeCm: roundPhys(edge),
  };
}

function physicalSizeProps(raw) {
  const dims = parsePhysCm(raw);
  if (!dims) return { physW: 1, physH: 1, soft: 1, edgeCm: 0 };
  return physBox(dims, softSizeScale(Math.max(dims.w, dims.h)));
}

/** Loupe : edge < seuil → small-max, sinon max. */
function loupePhysCap() {
  const hi = Math.max(1, cssNum("--loupe-max"));
  const lo = Math.min(hi, Math.max(1, cssNum("--loupe-small-max")));
  const edge = lightboxSizeProps?.edgeCm;
  if (!(edge > 0)) return hi;
  const threshold = cssNum("--loupe-small-edge-cm");
  return edge < (threshold > 0 ? threshold : 15) ? lo : hi;
}

function setPhysCss(el, { physW = 1, physH = 1, soft = 1 } = {}) {
  if (!el) return;
  el.style.setProperty("--phys-w", String(physW));
  el.style.setProperty("--phys-h", String(physH));
  el.style.setProperty("--phys-soft", String(soft > 0 ? soft : 1));
}

/**
 * Lightbox repos : même soft / aspect que la grille.
 * Cap puits + natif (pas d’upscale). Loupe → plein puits.
 */
function applyLightboxPhysDisplay({ forLoupe = false } = {}) {
  if (!dialogPhoto) return;
  const inLoupe = forLoupe || lightboxZoomed || lightboxZoomLoading;
  if (inLoupe) {
    setPhysCss(dialogPhoto, { physW: 1, physH: 1, soft: 1 });
    return;
  }

  const { physW, physH, soft } = lightboxSizeProps || {};
  setPhysCss(dialogPhoto, {
    physW: physW > 0 ? physW : 1,
    physH: physH > 0 ? physH : 1,
    soft: soft > 0 ? soft : 1,
  });
}

function applySizeScale(el, raw) {
  const props = physicalSizeProps(raw);
  setPhysCss(el, props);
  return props;
}

/**
 * Sans dimensions cm : aspect = pixels naturels (évite le carré 1×1
 * qui déforme la place dans la grille colonnes).
 */
function bindNaturalAspectFallback(button, img) {
  if (!button || !img) return;
  const apply = () => {
    if (parsePhysCm(button.dataset.dimensions || "")) return;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!(nw > 0 && nh > 0)) return;
    const edge = Math.max(nw, nh);
    setPhysCss(button, {
      physW: roundPhys(nw / edge),
      physH: roundPhys(nh / edge),
      soft: 1,
    });
  };
  if (img.complete && img.naturalWidth > 0) apply();
  else img.addEventListener("load", apply, { once: true });
}

/**
 * Soft artist match for the NICOLLE tab: fold case/accents, require NICOLLE
 * + Victor (covers Victor-Jean / Victor Jean / NICOLLE / Nicolle).
 * Excludes homonyms like Nicolas TAUNAY / Louis Nicolas BLARENBERGHE.
 */
function isNicolleArtist(work) {
  const artist = foldText(work && work.artist)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return artist.includes("nicolle") && artist.includes("victor");
}

function allowsEmpty(name) {
  return name === "dessin";
}

function sectionOf(work) {
  const cats = categoriesOf(work).map((item) => item.toLowerCase());
  if (isNicolleArtist(work) || cats.includes("aquarelle")) return "nicolle";
  if (cats.includes("dessin")) return "dessin";
  if (cats.includes("miniature")) return "miniature";
  if (cats.includes("peinture")) return "peinture";
  const text = `${work.note || ""} ${work.support || ""} ${work.title || ""} ${work.id || ""}`.toLowerCase();
  if (text.includes("miniature")) return "miniature";
  return "peinture";
}

/** Collection grid by section — carousel works stay in hero and also appear here. */
function worksFor(section) {
  return works.filter((work) => sectionOf(work) === section);
}

/** Same-origin relative path (CMS + front share host). No cross-host rewrite. */
function assetPath(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return String(path).replace(/^\//, "");
}

/** Bust browser/edge cache when a same-path asset is rewritten (Remplacer, crop…). */
function withAssetRev(path, rev) {
  const base = assetPath(path);
  if (!base || !rev) return base;
  const stamp = String(rev).trim().replace(/\s+/g, "T");
  if (!stamp) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}v=${encodeURIComponent(stamp)}`;
}

/**
 * Public API contract (one resolution path):
 * - display = web derivative when present, else image
 * - preview = vignette
 * - original = loupe source only when distinct from display
 * - carousel = hero crop only (collection keeps display)
 * All paths carry `updated_at` so Remplacer / Recadré invalidates caches.
 */
function workAssetPaths(work) {
  const rev = work && work.updated_at;
  const display = withAssetRev((work && (work.web || work.image)) || "", rev);
  const preview = withAssetRev(
    (work && (work.preview || work.web || work.image)) || "",
    rev
  );
  const rawOriginal = withAssetRev((work && work.original) || "", rev);
  const displayBase = display.split("?")[0];
  const originalBase = rawOriginal.split("?")[0];
  const original =
    originalBase && originalBase !== displayBase ? rawOriginal : "";
  const carousel = withAssetRev(
    (work && work.carousel_image) || "",
    rev
  );
  const une = withAssetRev((work && work.section_une_image) || "", rev);
  return { display, preview, original, carousel, une };
}

function countFor(name) {
  return worksFor(name).length;
}

function refreshCounts() {
  let firstAvailable = null;
  filters.forEach((button) => {
    const name = button.dataset.filter;
    const count = countFor(name);
    const countEl = button.querySelector(".filter-count");
    if (countEl) countEl.textContent = `(${count})`;
    const empty = count === 0;
    const hide = empty && !allowsEmpty(name);
    button.classList.toggle("is-empty", hide);
    button.disabled = hide;
    button.hidden = hide;
    button.setAttribute("aria-disabled", hide ? "true" : "false");
    if (!empty && !firstAvailable) firstAvailable = name;
  });
  return firstAvailable;
}

function pageSizeFor(page) {
  return page <= 1 ? PAGE_SIZE_FIRST : PAGE_SIZE_NEXT;
}

function pageStart(page) {
  if (page <= 1) return 0;
  return PAGE_SIZE_FIRST + (page - 2) * PAGE_SIZE_NEXT;
}

function pageCount(total) {
  if (total <= 0) return 1;
  if (total <= PAGE_SIZE_FIRST) return 1;
  return 1 + Math.ceil((total - PAGE_SIZE_FIRST) / PAGE_SIZE_NEXT);
}

function pageWindow(current, total, size = PAGE_WINDOW) {
  if (total <= size) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const half = Math.floor(size / 2);
  let start = Math.max(1, current - half);
  let end = start + size - 1;
  if (end > total) {
    end = total;
    start = Math.max(1, end - size + 1);
  }
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function cardsForSource(source = lightboxSource) {
  if (source === "search") return searchCards.filter((card) => !card.hidden);
  return cards.filter((card) => !card.hidden);
}

function bindCard(button, source = "grid") {
  button.addEventListener("click", () => {
    opener = button;
    lightboxSource = source;
    const visible = cardsForSource(source);
    fillDialogFromDataset(button.dataset, {
      imageAlt: button.querySelector("img")?.alt || "",
      positionLabel: positionLabelForButton(button, source),
      navEnabled: visible.length > 1,
    });
    dialog.showModal();
    dialog.querySelector(".lightbox-close").focus();
  });
}

function positionLabelForButton(button, source = lightboxSource) {
  const visible = cardsForSource(source);
  const position = visible.indexOf(button.closest(".art-card"));
  return position >= 0 ? `${position + 1} / ${visible.length}` : "";
}

function makeCard(work, { source = "grid", eager = false } = {}) {
  const section = sectionOf(work);
  const article = document.createElement("article");
  article.className = "art-card";
  article.dataset.category = section;
  article.dataset.id = work.id || "";

  const button = document.createElement("button");
  button.className = "art-open";
  button.type = "button";
  const assets = workAssetPaths(work);
  button.dataset.image = assets.display;
  button.dataset.original = assets.original;
  button.dataset.preview = assets.preview;
  button.dataset.title = work.title || "";
  button.dataset.artist = work.artist || "";
  button.dataset.support = work.support || "";
  button.dataset.dimensions = work.dimensions || "";
  button.dataset.note = work.note || "";
  button.dataset.section = section;
  button.dataset.categories = categoriesOf(work).join(" ");
  const sizeProps = applySizeScale(button, work.dimensions || "");
  button.setAttribute(
    "aria-label",
    t("enlarge", { title: work.title || t("theWork") })
  );

  const img = document.createElement("img");
  img.className = "art-preview";
  img.alt = work.alt || work.title || "";
  img.decoding = "async";
  bindGridPreview(img, assets.preview, { eager });
  button.append(img);
  if (!(sizeProps && sizeProps.edgeCm > 0)) {
    bindNaturalAspectFallback(button, img);
  }

  const meta = document.createElement("div");
  meta.className = "art-meta";
  const title = document.createElement("h3");
  title.textContent = work.title || t("untitled");
  const artist = document.createElement("span");
  artist.className = "art-artist";
  artist.textContent = work.artist || "Galerie Vittet";
  const factsText = factsLine(work);
  /* Ordre DOM: titre → auteur → taille */
  meta.append(title, artist);
  if (factsText) {
    const facts = document.createElement("p");
    facts.className = "art-facts";
    facts.textContent = factsText;
    meta.append(facts);
  }

  article.append(button, meta);
  bindCard(button, source);
  return article;
}

function observeCard(card) {
  if (!document.documentElement.classList.contains("motion") || !cardObserver) {
    card.classList.add("is-in");
    return;
  }
  card.setAttribute("data-reveal", "");
  if (!card.style.getPropertyValue("--reveal-delay")) {
    const pool = searchCards.includes(card) ? searchCards : cards;
    const delay = `${(Math.max(0, pool.indexOf(card)) % 3) * 90}ms`;
    card.style.setProperty("--reveal-delay", delay);
  }
  cardObserver.observe(card);
}

/** Grid previews: native lazy is too eager in multi-column; IO with tight margin. */
let previewObserver = null;

function ensurePreviewObserver() {
  if (previewObserver || !("IntersectionObserver" in window)) return previewObserver;
  previewObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const img = entry.target;
        const url = img.dataset.previewSrc || "";
        if (url) {
          img.src = url;
          delete img.dataset.previewSrc;
        }
        previewObserver.unobserve(img);
      });
    },
    { root: null, rootMargin: "48px 0px", threshold: 0.01 }
  );
  return previewObserver;
}

function bindGridPreview(img, url, { eager = false } = {}) {
  if (!img || !url) return;
  if (eager || !("IntersectionObserver" in window)) {
    img.loading = eager ? "eager" : "lazy";
    if (eager) img.fetchPriority = "low";
    img.src = url;
    return;
  }
  img.loading = "lazy";
  img.dataset.previewSrc = url;
  ensurePreviewObserver()?.observe(img);
}

function renderPageNumbers(totalPages) {
  pageNumbers.replaceChildren();
  const pages = pageWindow(currentPage, totalPages);
  pages.forEach((page) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "page-num" + (page === currentPage ? " is-active" : "");
    button.textContent = String(page);
    button.setAttribute("aria-label", t("pageN", { n: page }));
    if (page === currentPage) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => goToPage(page));
    pageNumbers.append(button);
  });
}

function goToPage(page) {
  const total = pageCount(worksFor(activeSection).length);
  if (page < 1 || page > total || page === currentPage) return;
  currentPage = page;
  renderPage();
  collectionPanel.scrollIntoView({ behavior: prefersReduce() ? "auto" : "smooth", block: "start" });
}

function syncGalleryVisibility() {
  const showGallery = currentPage <= 1;
  const about = document.getElementById("galerie");
  const ornament = document.querySelector(".section-ornament");
  if (about) about.hidden = !showGallery;
  if (ornament) ornament.hidden = !showGallery;
  document.documentElement.classList.toggle("collection-page-deep", !showGallery);
}

function renderPage() {
  const filtered = worksFor(activeSection);
  const totalPages = pageCount(filtered.length);
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;
  const size = pageSizeFor(currentPage);
  const start = pageStart(currentPage);
  const pageWorks = filtered.slice(start, start + size);

  grid.classList.remove("is-loading");
  grid.removeAttribute("aria-busy");
  grid.replaceChildren();
  cards = pageWorks.map((work, index) =>
    makeCard(work, { eager: index < 1 })
  );
  cards.forEach((card, index) => {
    grid.append(card);
    const delay = `${(index % 3) * 90}ms`;
    card.style.setProperty("--reveal-delay", delay);
    observeCard(card);
  });

  refreshCounts();
  renderPageNumbers(totalPages);
  pagePrev.disabled = currentPage <= 1;
  pageNext.disabled = currentPage >= totalPages;
  pagination.hidden = filtered.length === 0 || totalPages <= 1;
  syncGalleryVisibility();
  const label = sectionLabel(activeSection) || activeSection;
  if (!filtered.length) {
    collectionStatus.hidden = false;
    collectionStatus.textContent = t("emptySection", { label });
  } else {
    collectionStatus.hidden = true;
    collectionStatus.textContent = "";
  }
  const from = filtered.length ? start + 1 : 0;
  const to = start + pageWorks.length;
  collectionEndLabel.textContent = filtered.length
    ? t("rangeOf", { label, from, to, total: filtered.length })
    : t("noneInSection", { label });

  if (dialog.open && lightboxSource === "grid") {
    const visible = cardsForSource("grid");
    if (openButton && !visible.includes(openButton.closest(".art-card"))) {
      dialog.close();
    } else if (openButton) {
      fillDialogFromDataset(openButton.dataset, {
        imageAlt: openButton.querySelector("img")?.alt || "",
        positionLabel: positionLabelForButton(openButton, "grid"),
        navEnabled: visible.length > 1,
      });
    }
  }
}

function applySection(name, { resetPage = true } = {}) {
  if (!SECTIONS.includes(name)) name = "peinture";
  if (countFor(name) === 0 && !allowsEmpty(name)) {
    const fallback = SECTIONS.find((section) => countFor(section) > 0);
    if (fallback) name = fallback;
  }
  activeSection = name;
  if (resetPage) currentPage = 1;
  presentSectionHero(name);
  filters.forEach((button) => {
    const on = button.dataset.filter === name;
    button.classList.toggle("active", on);
    button.setAttribute("aria-selected", on ? "true" : "false");
  });
  const activeTab = filters.find((button) => button.dataset.filter === name);
  if (activeTab) collectionPanel.setAttribute("aria-labelledby", activeTab.id);
  renderPage();
}

function scrollToTop() {
  if (searchMode) leaveSearchView({ replaceHash: true });
  else if (location.hash) history.replaceState(null, "", pathWithSearch(""));
  window.scrollTo({
    top: 0,
    behavior: prefersReduce() ? "auto" : "smooth",
  });
}

filters.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.disabled || button.hidden) return;
    applySection(button.dataset.filter);
    scrollToTop();
  });
});

pagePrev.addEventListener("click", () => goToPage(currentPage - 1));
pageNext.addEventListener("click", () => goToPage(currentPage + 1));

/** Same-origin Functions only — D1 via `/api/oeuvres` (no cross-host fallback). */
const OEUVRES_API = "/api/oeuvres";
/** Instant hero on return visits — paint from last good payload while fetch runs. */
const WORKS_CACHE_KEY = "gv-oeuvres-cache-v2";

async function fetchWorksPayload() {
  // credentials:omit matches <link rel=preload as=fetch crossorigin> (anonymous).
  const response = await fetch(OEUVRES_API, {
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`${OEUVRES_API} ${response.status}`);
  const type = response.headers.get("content-type") || "";
  if (
    !type.includes("application/json") &&
    !type.includes("text/json") &&
    !type.includes("+json")
  ) {
    const text = await response.text();
    if (text.trimStart().startsWith("<")) throw new Error(`${OEUVRES_API} html`);
    return JSON.parse(text);
  }
  return response.json();
}

function readWorksCache() {
  try {
    const raw = localStorage.getItem(WORKS_CACHE_KEY);
    if (!raw) return null;
    const payload = JSON.parse(raw);
    const list = normalizePayload(payload);
    return list.length ? list : null;
  } catch {
    return null;
  }
}

function writeWorksCache(payload) {
  try {
    if (!payload || typeof payload !== "object") return;
    localStorage.setItem(WORKS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    /* quota / private mode */
  }
}

async function loadWorks() {
  const payload = await fetchWorksPayload();
  writeWorksCache(payload);
  return normalizePayload(payload);
}

/** Kick off the network catalog immediately (in parallel with the rest of parse). */
const worksNetworkPromise = loadWorks();

/** Front order ASC (API déjà triée ; filet client). */
function compareByFrontOrder(a, b) {
  const oa = Number(a.order) || 0;
  const ob = Number(b.order) || 0;
  if (oa !== ob) return oa - ob;
  return String(a.id || "").localeCompare(String(b.id || ""));
}

/**
 * Contract: GET /api/oeuvres → { oeuvres: exposed[] } (carousel flag included).
 * Hero = carousel; collection tabs = all exposed (carousel included).
 */
function asFlag(value) {
  return value === true || value === 1 || value === "1";
}

function normalizePayload(data) {
  const list = Array.isArray(data && data.oeuvres) ? data.oeuvres : [];
  return list
    .filter((item) => item && (item.preview || item.image) && (item.title || item.artist))
    .map((item) => ({
      id: item.id || "",
      artist: item.artist || "",
      title: item.title || "",
      note: item.note || "",
      signed_dated: item.signed_dated || "",
      support: item.support || "",
      dimensions: item.dimensions || "",
      editions: item.editions || "",
      alt: item.alt || item.title || "",
      categories: categoriesOf(item),
      source_file: item.source_file || "",
      image: item.image || "",
      web: item.web || "",
      original: item.original || "",
      preview: item.preview || item.image || "",
      carousel_image: item.carousel_image || "",
      section_une_image: item.section_une_image || "",
      updated_at: item.updated_at || "",
      order: Number(item.order) || 0,
      carousel: asFlag(item.carousel),
      section_une: asFlag(item.section_une),
    }))
    .sort(compareByFrontOrder);
}

function foldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Soft orthography: gh→g, doubled letters (Brueghel ↔ Bruegel). */
function softFold(value) {
  return foldText(value)
    .replace(/gh/g, "g")
    .replace(/(.)\1+/g, "$1");
}

function searchHaystack(work) {
  return foldText(
    [
      work.title,
      work.artist,
      work.support,
      work.dimensions,
      work.note,
      work.signed_dated,
      work.editions,
      work.alt,
      work.id,
      work.source_file,
      categoriesOf(work).join(" "),
    ].join(" ")
  );
}

/** Exact fold + soft fold + one-step ue↔eu (Breugel). */
function tokenVariants(token) {
  const folded = foldText(token);
  const soft = softFold(folded);
  const out = new Set([folded, soft]);
  if (soft.includes("ue")) out.add(soft.replace("ue", "eu"));
  if (soft.includes("eu")) out.add(soft.replace("eu", "ue"));
  return out;
}

function tokenMatchesHay(hay, softHay, token) {
  if (!token) return true;
  if (hay.includes(token)) return true;
  for (const variant of tokenVariants(token)) {
    if (variant.length < 3) continue;
    if (softHay.includes(variant) || hay.includes(variant)) return true;
  }
  return false;
}

function worksMatching(query) {
  const tokens = foldText(query).trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return works.filter((work) => {
    const hay = searchHaystack(work);
    const softHay = softFold(hay);
    return tokens.every((token) => tokenMatchesHay(hay, softHay, token));
  });
}

function readSearchRoute(hash = location.hash) {
  const raw = String(hash || "").replace(/^#/, "");
  const active =
    raw === "recherche" ||
    raw.startsWith("recherche?") ||
    raw.startsWith("recherche&");
  if (!active) return { active: false, query: "" };
  const mark = raw.includes("?") ? "?" : raw.includes("&") ? "&" : "";
  if (!mark) return { active: true, query: "" };
  const params = new URLSearchParams(raw.slice(raw.indexOf(mark) + 1));
  return { active: true, query: (params.get("q") || "").trim() };
}

/** Leave search → no section hash (reload must open at the top). */
function searchHashFor(query) {
  const q = String(query || "").trim();
  return q ? `#recherche?q=${encodeURIComponent(q)}` : "";
}

function pathWithSearch(hash = "") {
  return `${location.pathname}${location.search}${hash || ""}`;
}

function mountSiteSearch(inSearchMode) {
  refreshSearchDom();
  if (!siteSearch) return;
  const home = document.getElementById("collection-search-slot");
  const searchSlot = document.getElementById("recherche-search-slot");
  const target = inSearchMode && searchSlot ? searchSlot : home;
  if (target && siteSearch.parentElement !== target) {
    const focused = document.activeElement === siteSearchInput;
    const caret = focused && siteSearchInput
      ? siteSearchInput.selectionStart
      : null;
    target.appendChild(siteSearch);
    if (focused && siteSearchInput) {
      siteSearchInput.focus({ preventScroll: true });
      if (caret != null) {
        try {
          siteSearchInput.setSelectionRange(caret, caret);
        } catch (_) {}
      }
    }
  }
}

function setSearchMode(on) {
  searchMode = Boolean(on);
  document.body.classList.toggle("view-recherche", searchMode);
  if (!searchPage) return;
  if (searchMode) searchPage.removeAttribute("hidden");
  else searchPage.setAttribute("hidden", "");
  mountSiteSearch(searchMode);
}

function leaveSearchView({ replaceHash = false, scroll = false } = {}) {
  searchQuery = "";
  syncSearchInput("", { force: true });
  if (searchGrid) searchGrid.replaceChildren();
  searchCards = [];
  if (searchStatus) {
    searchStatus.hidden = true;
    searchStatus.textContent = "";
    searchStatus.classList.remove("is-empty");
  }
  if (searchLede) {
    searchLede.textContent = t("searchLede");
  }
  if (searchMode) {
    setSearchMode(false);
    closeSearchLightbox();
  }
  if (replaceHash && location.hash) {
    history.replaceState(null, "", pathWithSearch(""));
  }
  if (scroll) {
    const target = document.getElementById("collection");
    if (target) {
      target.scrollIntoView({ behavior: prefersReduce() ? "auto" : "smooth", block: "start" });
    }
  }
}

function closeSearchLightbox() {
  if (dialog.open && lightboxSource === "search") dialog.close();
}

function refreshSearchDom() {
  siteSearch = document.getElementById("site-search");
  siteSearchInput = document.getElementById("site-search-input");
  searchPage = document.getElementById("recherche");
  searchStatus = document.getElementById("search-status");
  searchLede = document.getElementById("search-lede");
  searchGrid = document.getElementById("search-grid");
  if (siteSearch && !siteSearch.parentElement?.classList.contains("site-search-slot")) {
    const home = document.getElementById("collection-search-slot");
    if (home && !home.contains(siteSearch)) home.appendChild(siteSearch);
  }
}

function syncSearchInput(query, { force = false } = {}) {
  if (!siteSearchInput) refreshSearchDom();
  if (!siteSearchInput) return;
  const focused = document.activeElement === siteSearchInput;
  if (force || !focused || !siteSearchInput.value) siteSearchInput.value = query;
}

function renderSearchResults(query) {
  if (!searchGrid || !searchStatus) return;
  searchQuery = String(query || "").trim();
  syncSearchInput(searchQuery);

  if (searchLede) {
    searchLede.textContent = searchQuery
      ? t("searchResultsFor", { query: searchQuery })
      : t("searchLede");
  }

  searchGrid.replaceChildren();
  searchCards = [];

  if (!searchQuery) {
    searchStatus.hidden = false;
    searchStatus.classList.add("is-empty");
    searchStatus.textContent = t("searchPrompt");
    closeSearchLightbox();
    return;
  }

  const matches = worksMatching(searchQuery);
  if (!matches.length) {
    searchStatus.hidden = false;
    searchStatus.classList.add("is-empty");
    searchStatus.textContent = t("searchNone", { query: searchQuery });
    closeSearchLightbox();
    return;
  }

  searchStatus.classList.remove("is-empty");
  searchStatus.hidden = false;
  searchStatus.textContent =
    matches.length === 1
      ? t("searchOne")
      : t("searchMany", { n: matches.length });

  searchCards = matches.map((work) => makeCard(work, { source: "search" }));
  searchCards.forEach((card, index) => {
    searchGrid.append(card);
    card.style.setProperty("--reveal-delay", `${(index % 3) * 90}ms`);
    observeCard(card);
  });

  if (dialog.open && lightboxSource === "search") {
    const visible = cardsForSource("search");
    if (openButton && !visible.includes(openButton.closest(".art-card"))) {
      dialog.close();
    } else if (openButton) {
      fillDialogFromDataset(openButton.dataset, {
        imageAlt: openButton.querySelector("img")?.alt || "",
        positionLabel: positionLabelForButton(openButton, "search"),
        navEnabled: visible.length > 1,
      });
    }
  }
}

function applySearchRoute({ scroll } = {}) {
  const route = readSearchRoute();
  /* Active search only with a non-empty query — empty #recherche is not a results page. */
  if (route.active && route.query) {
    const entering = !searchMode;
    setSearchMode(true);
    renderSearchResults(route.query);
    if (entering || scroll === true) {
      window.scrollTo({ top: 0, behavior: prefersReduce() ? "auto" : "smooth" });
    }
    return true;
  }
  if (route.active && !route.query) {
    leaveSearchView({ replaceHash: true, scroll: scroll === true });
    return false;
  }
  if (searchMode || searchQuery) {
    leaveSearchView({ scroll: scroll === true });
  }
  return false;
}

function navigateSearch(query, { replace = false, scroll = false } = {}) {
  const next = searchHashFor(query);
  if ((location.hash || "") === next) {
    applySearchRoute({ scroll });
    return;
  }
  if (replace || !next) {
    history.replaceState(null, "", pathWithSearch(next));
    applySearchRoute({ scroll });
    return;
  }
  location.hash = next;
}

let searchLiveTimer = 0;
const SEARCH_LIVE_MS = 200;

function scheduleLiveSearch() {
  window.clearTimeout(searchLiveTimer);
  searchLiveTimer = window.setTimeout(() => {
    navigateSearch(siteSearchInput?.value || "", { replace: true });
  }, SEARCH_LIVE_MS);
}

function bindSiteSearch() {
  refreshSearchDom();
  if (siteSearch && !siteSearch.dataset.searchBound) {
    siteSearch.dataset.searchBound = "1";
    siteSearch.addEventListener("submit", (event) => {
      event.preventDefault();
      window.clearTimeout(searchLiveTimer);
      refreshSearchDom();
      navigateSearch(siteSearchInput?.value || "", { scroll: true });
    });
  }
  if (siteSearchInput && !siteSearchInput.dataset.searchBound) {
    siteSearchInput.dataset.searchBound = "1";
    siteSearchInput.addEventListener("input", scheduleLiveSearch);
    siteSearchInput.addEventListener("search", () => {
      window.clearTimeout(searchLiveTimer);
      refreshSearchDom();
      navigateSearch(siteSearchInput?.value || "", { replace: true });
    });
  }
}

/**
 * Per-slide hero fit.
 * Always cover the full viewport stage — no letterbox bands on --stage.
 * Cover is anchored to the bottom edge (painting feet stay in frame).
 */
function applyHeroFit(img, fit = "cover") {
  img.style.objectFit = fit;
  img.style.objectPosition = fit === "cover" ? "center bottom" : "center center";
}

function fitHeroImage(img) {
  if (!img) return;

  const apply = () => {
    img.style.setProperty("width", "100%");
    img.style.setProperty("height", "100%");
    applyHeroFit(img, "cover");
  };

  if (img.complete && img.naturalWidth > 0) {
    apply();
    return;
  }
  img.addEventListener("load", apply, { once: true });
}

/** Refit only the hydrated window (active ±1) — same scope as hydrateHeroWindow. */
function fitHeroWindow(centerIndex = heroIndex) {
  if (!slides.length) return;
  const n = slides.length;
  const indices =
    n === 1
      ? [0]
      : n === 2
        ? [0, 1]
        : [
            wrap(centerIndex - 1, n),
            wrap(centerIndex, n),
            wrap(centerIndex + 1, n),
          ];
  indices.forEach((i) => {
    const img = slides[i]?.querySelector("img");
    if (img && img.getAttribute("src")) fitHeroImage(img);
  });
}

function fitAllHeroImages() {
  fitHeroWindow(heroIndex);
}

/**
 * Hero: web (or une) directly — no preview flash.
 * Neighbors stay cold until swipe / just-before autoplay.
 * Catalog wait is the real blocker → cache-first boot below.
 */
let heroShowToken = 0;
let heroPrefetchTimer = 0;

function hydrateHeroImage(img, { priority = "auto" } = {}) {
  if (!img) return;
  const url = img.dataset.src || "";
  if (!url) return;
  const current = img.getAttribute("src") || "";
  if (current === url) {
    if (priority === "high") img.fetchPriority = "high";
    fitHeroImage(img);
    return;
  }
  if (priority === "high") img.fetchPriority = "high";
  else img.fetchPriority = "low";
  img.decoding = "async";
  img.src = url;
  fitHeroImage(img);
}

function hydrateHeroWindow(centerIndex) {
  if (!slides.length) return;
  window.clearTimeout(heroPrefetchTimer);
  const activeImg = slides[centerIndex]?.querySelector("img");
  hydrateHeroImage(activeImg, { priority: "high" });
}

function prefetchHeroSlide(index) {
  const img = slides[wrap(index, slides.length)]?.querySelector("img");
  hydrateHeroImage(img, { priority: "low" });
}

/** Hero slide — web/une URL only (no preview stand-in). */
function buildHeroFigure(work, { active = false, prefer = "carousel" } = {}) {
  const figure = document.createElement("figure");
  figure.className = "hero-slide" + (active ? " is-active" : "");
  figure.dataset.title = work.title || "";
  figure.dataset.artist = work.artist || "";
  figure.dataset.id = work.id || "";
  if (!active) figure.setAttribute("aria-hidden", "true");
  const assets = workAssetPaths(work);
  const une = prefer === "une" ? assets.une : "";
  const img = document.createElement("img");
  img.className = "art-hero";
  img.dataset.src = une || assets.display || assets.preview;
  img.alt = work.alt || work.title || "";
  img.decoding = "async";
  figure.append(img);
  return figure;
}

function buildUneSlide(work) {
  return buildHeroFigure(work, { active: true, prefer: "une" });
}

function buildHeroSlide(work, index, startIndex = 0) {
  return buildHeroFigure(work, {
    active: index === startIndex,
    prefer: "carousel",
  });
}

function renderHeroDots() {
  if (!heroDots) return;
  heroDots.replaceChildren();
  if (slides.length < 2) return;
  slides.forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "hero-dot" + (index === heroIndex ? " is-active" : "");
    dot.setAttribute("aria-label", t("goToWork", { n: index + 1 }));
    dot.addEventListener("click", () => showHero(index));
    heroDots.append(dot);
  });
}

/**
 * Hero dynamique : œuvres exposed + carousel=1.
 * Si aucune coche → fallback sur la première œuvre de la collection (pas de cadre vide).
 * Appelé une seule fois au boot après /api/oeuvres — pas de pré-démarrage sur HTML statique.
 */
function syncHeroFromWorks(list) {
  if (!heroViewport) return;
  // list déjà triée (normalizePayload) ; carousel conserve l’ordre relatif.
  const chosen = (list || []).filter(
    (work) =>
      work &&
      work.carousel &&
      (work.web || work.preview || work.image)
  );

  // Sans coche carousel : première œuvre de la collection (hors carousel).
  const collectionPool = (list || []).filter((work) => work && !work.carousel);
  const fallback =
    !chosen.length && collectionPool.length
      ? [collectionPool[0]]
      : !chosen.length && list && list.length
        ? [list[0]]
        : [];
  const source = chosen.length ? chosen : fallback;

  // Keep the same frame when refreshing after cache-first boot (no random jump).
  let startIndex = 0;
  if (heroSynced && heroWorks.length) {
    const curId = heroWorks[heroIndex]?.id || heroWorks[0]?.id;
    const found = source.findIndex((work) => work && work.id === curId);
    startIndex = found >= 0 ? found : 0;
  } else if (source.length > 1) {
    startIndex = Math.floor(Math.random() * source.length);
  }

  stopHeroAutoplay();
  heroViewport.replaceChildren();
  heroWorks = source.slice();
  source.forEach((work, index) => {
    heroViewport.append(buildHeroSlide(work, index, startIndex));
  });
  slides = [...heroViewport.querySelectorAll(".hero-slide")];
  heroViewport.classList.toggle("is-static", slides.length < 2);
  heroPrevBtn.hidden = slides.length < 2;
  heroNextBtn.hidden = slides.length < 2;
  heroSynced = true;
  heroPresentation = "carousel";
  savedCarouselWorks = source.slice();
  savedCarouselIndex = startIndex;
  heroStage.classList.remove("is-section-une", "is-pending");
  heroStage.setAttribute("aria-roledescription", "carousel");
  heroStage.setAttribute("aria-busy", "false");
  showHero(startIndex);
}

/** Carousel Peintures, conservé quand on visite une autre section. */
let heroPresentation = "carousel";
let savedCarouselWorks = [];
let savedCarouselIndex = 0;

function captureCarousel() {
  if (heroPresentation !== "carousel") return;
  savedCarouselWorks = heroWorks.slice();
  savedCarouselIndex = heroIndex;
}

function mountCarousel(source, startIndex) {
  stopHeroAutoplay();
  heroViewport.replaceChildren();
  heroWorks = source.slice();
  source.forEach((work, index) => {
    heroViewport.append(buildHeroSlide(work, index, startIndex));
  });
  slides = [...heroViewport.querySelectorAll(".hero-slide")];
  heroViewport.classList.toggle("is-static", slides.length < 2);
  heroPrevBtn.hidden = slides.length < 2;
  heroNextBtn.hidden = slides.length < 2;
  showHero(source.length ? startIndex : 0);
}

/**
 * Peintures : carousel plein écran.
 * Autres sections : une seule photo, moitié de la hauteur, sans défilement.
 */
function presentSectionHero(section) {
  if (!heroViewport || !heroSynced) return;
  const une = section && section !== "peinture";
  if (!une) {
    heroStage.classList.remove("is-section-une");
    heroStage.setAttribute("aria-roledescription", "carousel");
    if (heroPresentation !== "carousel") {
      heroPresentation = "carousel";
      const count = savedCarouselWorks.length;
      const start = count ? wrap(savedCarouselIndex, count) : 0;
      mountCarousel(savedCarouselWorks, start);
    }
    return;
  }
  captureCarousel();
  heroPresentation = section;
  heroStage.classList.add("is-section-une");
  heroStage.removeAttribute("aria-roledescription");
  const cover = works.find(
    (work) =>
      work &&
      work.section_une &&
      sectionOf(work) === section &&
      (work.section_une_image || work.web || work.image || work.preview)
  );
  stopHeroAutoplay();
  heroViewport.replaceChildren();
  if (!cover) {
    heroWorks = [];
    slides = [];
    heroViewport.classList.add("is-static");
    heroPrevBtn.hidden = true;
    heroNextBtn.hidden = true;
    showHero(0);
    return;
  }
  heroWorks = [cover];
  heroViewport.append(buildUneSlide(cover));
  slides = [...heroViewport.querySelectorAll(".hero-slide")];
  heroViewport.classList.add("is-static");
  heroPrevBtn.hidden = true;
  heroNextBtn.hidden = true;
  showHero(0);
}

const HERO_AUTOPLAY_MS = 6500;
const HERO_PREFETCH_MS = 900;
let heroAutoplayTimer = 0;
let heroAutoplayPaused = false;

function stopHeroAutoplay() {
  window.clearTimeout(heroAutoplayTimer);
  heroAutoplayTimer = 0;
}

function scheduleHeroAutoplay() {
  stopHeroAutoplay();
  window.clearTimeout(heroPrefetchTimer);
  if (
    heroAutoplayPaused ||
    prefersReduce() ||
    slides.length < 2 ||
    document.hidden
  ) {
    return;
  }
  // Prefetch only the upcoming slide shortly before the advance.
  heroPrefetchTimer = window.setTimeout(() => {
    prefetchHeroSlide(heroIndex + 1);
  }, Math.max(0, HERO_AUTOPLAY_MS - HERO_PREFETCH_MS));
  heroAutoplayTimer = window.setTimeout(() => {
    showHero(heroIndex + 1);
  }, HERO_AUTOPLAY_MS);
}

function showHero(index) {
  // Pas de démarrage avant syncHeroFromWorks (évite 01–04 + mauvaises tailles).
  if (!heroSynced) return;
  if (!slides.length) {
    stopHeroAutoplay();
    heroTitle.textContent = "";
    heroArtist.textContent = "";
    heroCurrent.textContent = "";
    heroTotal.textContent = "";
    heroLive.textContent = heroStage.classList.contains("is-section-une")
      ? t("heroUneEmpty")
      : t("heroEmpty");
    renderHeroDots();
    return;
  }
  heroIndex = wrap(index, slides.length);
  hydrateHeroWindow(heroIndex);
  slides.forEach((slide, slideIndex) => {
    const active = slideIndex === heroIndex;
    slide.classList.toggle("is-active", active);
    slide.setAttribute("aria-hidden", active ? "false" : "true");
  });
  const slide = slides[heroIndex];
  // Légendes photo masquées (herocaption0) — texte seulement pour #hero-live / a11y.
  heroTitle.textContent = slide.dataset.title;
  heroArtist.textContent = slide.dataset.artist;
  if (heroStage.classList.contains("is-section-une")) {
    heroCurrent.textContent = "";
    heroTotal.textContent = "";
    heroLive.textContent = t("heroUneLive", {
      title: slide.dataset.title || "",
      artist: slide.dataset.artist || "",
    });
    renderHeroDots();
    stopHeroAutoplay();
    return;
  }
  heroCurrent.textContent = pad(heroIndex + 1);
  heroTotal.textContent = pad(slides.length);
  heroLive.textContent = t("heroLive", {
    n: heroIndex + 1,
    total: slides.length,
    title: slide.dataset.title || "",
    artist: slide.dataset.artist || "",
  });
  renderHeroDots();
  // Wait for the active frame before autoplay so we don't race the next heavy crop.
  const showToken = ++heroShowToken;
  const armAutoplay = () => {
    if (showToken !== heroShowToken) return;
    scheduleHeroAutoplay();
  };
  const activeImg = slides[heroIndex]?.querySelector("img");
  if (activeImg && !(activeImg.complete && activeImg.naturalWidth > 0)) {
    activeImg.addEventListener("load", armAutoplay, { once: true });
    window.setTimeout(armAutoplay, 2500);
  } else {
    armAutoplay();
  }
}

heroPrevBtn.addEventListener("click", () => {
  prefetchHeroSlide(heroIndex - 1);
  showHero(heroIndex - 1);
});
heroNextBtn.addEventListener("click", () => {
  prefetchHeroSlide(heroIndex + 1);
  showHero(heroIndex + 1);
});
heroStage.addEventListener("keydown", (event) => {
  if (heroStage.classList.contains("is-section-une")) return;
  if (event.key === "ArrowRight") {
    event.preventDefault();
    showHero(heroIndex + 1);
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    showHero(heroIndex - 1);
  }
});

/**
 * Align address ink width to the VITTET wordmark (same left/right edges).
 * Column width comes from CSS (shrink-wrap wordmark); we tune font-size /
 * letter-spacing against the text Range — not the 100%-wide box.
 */
function measureRangeWidth(el) {
  if (!el) return 0;
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect().width;
}

function measureWordmarkTitleWidth(wordmark) {
  const text = wordmark.firstChild;
  if (!text || text.nodeType !== Node.TEXT_NODE) {
    return wordmark.getBoundingClientRect().width;
  }
  const range = document.createRange();
  range.setStart(text, 0);
  range.setEnd(text, text.length);
  return range.getBoundingClientRect().width;
}

function fitHeaderPlace() {
  const brand = document.querySelector(".header-brand");
  const wordmark = brand && brand.querySelector(".wordmark");
  const place = brand && brand.querySelector(".header-place");
  const link = place && place.querySelector("a");
  if (!wordmark || !place || !link) return;

  link.style.letterSpacing = "0px";
  link.style.fontSize = "";
  link.style.transform = "";
  link.style.display = "inline-block";
  link.style.width = "auto";
  place.style.letterSpacing = "0px";

  const target = measureWordmarkTitleWidth(wordmark);
  if (!(target > 1)) return;

  const inkWidth = () => measureRangeWidth(link);
  const baseSize = parseFloat(getComputedStyle(link).fontSize) || 16;
  let natural = inkWidth();
  if (!(natural > 0)) return;

  /* Shrink type first when the line is wider than VITTET. */
  if (natural > target) {
    link.style.fontSize = `${(baseSize * target) / natural}px`;
    natural = inkWidth();
  }

  /* Spread letter-spacing so ink edges land on the wordmark. */
  const text = link.textContent || "";
  const gaps = Math.max(text.length - 1, 1);
  let lo = 0;
  let hi = Math.max((target - natural) / gaps + 4, 1);
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    link.style.letterSpacing = `${mid}px`;
    if (inkWidth() > target) hi = mid;
    else lo = mid;
  }
  link.style.letterSpacing = `${lo}px`;

  /* Sub-pixel nudge from the left edge. */
  const finalW = inkWidth();
  if (finalW > 0 && Math.abs(finalW - target) > 0.25) {
    link.style.transform = `scaleX(${target / finalW})`;
  }
}

/* Re-fit when the tall stage resizes (viewport / orientation). */
let heroFitResizeTimer = 0;
function onHeroChromeResize() {
  fitAllHeroImages();
  fitHeaderPlace();
}
window.addEventListener("resize", () => {
  window.clearTimeout(heroFitResizeTimer);
  heroFitResizeTimer = window.setTimeout(() => {
    onHeroChromeResize();
    if (dialog.open && !lightboxZoomed && !lightboxZoomLoading) {
      applyLightboxPhysDisplay();
    }
  }, 120);
});
if (typeof ResizeObserver !== "undefined" && heroViewport) {
  try {
    const heroFitObserver = new ResizeObserver(() => {
      window.clearTimeout(heroFitResizeTimer);
      heroFitResizeTimer = window.setTimeout(onHeroChromeResize, 60);
    });
    heroFitObserver.observe(heroViewport);
  } catch (_) {
    /* ResizeObserver optionnel */
  }
}

const headerBrandEl = document.querySelector(".header-brand");
if (typeof ResizeObserver !== "undefined" && headerBrandEl) {
  try {
    const brandObserver = new ResizeObserver(() => {
      window.clearTimeout(heroFitResizeTimer);
      heroFitResizeTimer = window.setTimeout(fitHeaderPlace, 40);
    });
    brandObserver.observe(headerBrandEl);
  } catch (_) {
    /* optional */
  }
}

fitHeaderPlace();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(fitHeaderPlace).catch(() => {});
}

/**
 * Full-bleed hero fills the viewport — the pointer almost always sits over
 * `.hero-stage`, so pause-on-hover permanently killed autoplay. Pause only
 * while keyboard focus is on carousel controls (prev / next / dots).
 */
function heroControlsFocused() {
  const el = document.activeElement;
  return !!(el && heroStage.contains(el) && el.matches("button"));
}

function pauseHeroAutoplay() {
  heroAutoplayPaused = true;
  stopHeroAutoplay();
}

function resumeHeroAutoplayIfIdle() {
  if (heroControlsFocused()) {
    heroAutoplayPaused = true;
    return;
  }
  heroAutoplayPaused = false;
  scheduleHeroAutoplay();
}

heroStage.addEventListener("focusin", (event) => {
  if (event.target && event.target.matches && event.target.matches("button")) {
    pauseHeroAutoplay();
  }
});
heroStage.addEventListener("focusout", (event) => {
  if (heroStage.contains(event.relatedTarget)) return;
  resumeHeroAutoplayIfIdle();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopHeroAutoplay();
  else resumeHeroAutoplayIfIdle();
});

let swipe = null;
let swipeMoved = false;
heroViewport.addEventListener("pointerdown", (event) => {
  if (!heroSynced || !slides.length) return;
  if ((event.pointerType === "mouse" && event.button !== 0) || event.target.closest("button")) return;
  swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
  swipeMoved = false;
  try {
    heroViewport.setPointerCapture(event.pointerId);
  } catch (error) {
    /* capture optionnelle (pointeurs synthétiques) */
  }
});
heroViewport.addEventListener("pointermove", (event) => {
  if (!swipe || swipe.id !== event.pointerId) return;
  if (Math.abs(event.clientX - swipe.x) > 12 || Math.abs(event.clientY - swipe.y) > 12) {
    swipeMoved = true;
  }
});
heroViewport.addEventListener("dragstart", (event) => event.preventDefault());
heroViewport.addEventListener("pointerup", (event) => {
  if (!swipe || swipe.id !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  const wasSwipe = Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy);
  swipe = null;
  if (wasSwipe && !heroStage.classList.contains("is-section-une")) {
    showHero(heroIndex + (dx < 0 ? 1 : -1));
    return;
  }
  if (!swipeMoved) openHeroLightbox();
});
heroViewport.addEventListener("pointercancel", () => {
  swipe = null;
  swipeMoved = false;
});

function openHeroLightbox() {
  const work = heroWorks[heroIndex];
  if (!work) return;
  lightboxSource = "hero";
  opener = null;
  openButton = null;
  const assets = workAssetPaths(work);
  fillDialogFromDataset({
    image: assets.display || assets.preview,
    original: assets.original,
    title: work.title || "",
    artist: work.artist || "",
    support: work.support || "",
    dimensions: work.dimensions || "",
    note: work.note || "",
    section: sectionOf(work),
    categories: categoriesOf(work).join(" "),
  }, {
    imageAlt: work.alt || work.title || "",
    positionLabel: slides.length > 1 ? `${heroIndex + 1} / ${slides.length}` : "",
    navEnabled: slides.length > 1,
  });
  dialog.showModal();
  dialog.querySelector(".lightbox-close").focus();
}

/* Hero démarré uniquement dans syncHeroFromWorks (après /api/oeuvres). */

let detailToken = 0;

function setZoomStatus(text) {
  if (!dialogZoomStatus) return;
  dialogZoomStatus.textContent = text || "";
  dialogZoomStatus.hidden = !text;
}

function clearLoupeChromeIdle() {
  if (loupeChromeTimer) {
    clearTimeout(loupeChromeTimer);
    loupeChromeTimer = null;
  }
}

function loupeChromeNodes() {
  return [dialogLoupe, dialogZoomGauge].filter(Boolean);
}

/** Affiche le chrome loupe, puis le masque après 3 s sans action. */
function pokeLoupeChrome() {
  const nodes = loupeChromeNodes();
  if (!nodes.length) return;
  clearLoupeChromeIdle();
  nodes.forEach((node) => node.classList.remove("is-idle-hidden"));
  const anyVisible = nodes.some((node) => !node.hidden);
  if (!anyVisible) return;
  loupeChromeTimer = setTimeout(() => {
    loupeChromeTimer = null;
    if (!dialog.open) return;
    loupeChromeNodes().forEach((node) => {
      if (!node.hidden) node.classList.add("is-idle-hidden");
    });
  }, LOUPE_CHROME_IDLE_MS);
}

/** maxZoom natif = min(natural/display) ; < 1 → pas de zoom utile. */
function computeNativeZoomMax() {
  const nw = dialogImage.naturalWidth;
  const nh = dialogImage.naturalHeight;
  const baseW = lightboxDefaultFit.w || dialogImage.clientWidth;
  const baseH = lightboxDefaultFit.h || dialogImage.clientHeight;
  if (!(nw > 0 && nh > 0 && baseW > 0 && baseH > 0)) return 1;
  const z = Math.min(nw / baseW, nh / baseH);
  if (!Number.isFinite(z) || z <= 0) return 1;
  return z;
}

/** Natif ∩ plafond physique (évite 300 %+ sur miniatures HD). */
function computeLoupeZoomMax() {
  const native = computeNativeZoomMax();
  const phys = loupePhysCap();
  const z = Math.min(native, phys);
  return Number.isFinite(z) && z > 0 ? z : 1;
}

function loupeZoomMaxPercent() {
  return Math.max(100, Math.floor(loupeZoomMax * 100 + 1e-9));
}

function applyLoupeZoomMax(rawMax) {
  loupeZoomMax = rawMax > 1 ? rawMax : 1;
  if (zoomLevel > loupeZoomMax) zoomLevel = loupeZoomMax;
  if (!dialogZoomRange) return;
  const maxPct = loupeZoomMaxPercent();
  dialogZoomRange.max = String(maxPct);
  dialogZoomRange.setAttribute("aria-valuemax", String(maxPct));
  dialogZoomRange.disabled = loupeZoomMax <= 1;
}

function syncZoomGauge(percent = Math.round(zoomLevel * 100)) {
  if (!dialogZoomGauge || !dialogZoomRange) return;
  const inLoupe = lightboxZoomed || lightboxZoomLoading;
  dialogZoomGauge.hidden = !inLoupe;
  const maxPct = loupeZoomMaxPercent();
  const pct = Math.min(
    maxPct,
    Math.max(Math.round(LOUPE_ZOOM_MIN * 100), Math.round(percent))
  );
  dialogZoomRange.value = String(pct);
  dialogZoomRange.setAttribute("aria-valuenow", String(pct));
  dialogZoomRange.setAttribute("aria-valuetext", `${pct} %`);
  if (dialogZoomGaugeValue) dialogZoomGaugeValue.textContent = `${pct} %`;
}

function applyZoomTransform() {
  dialogImage.style.transform = lightboxZoomed
    ? `translate(${zoomPan.x}px, ${zoomPan.y}px) scale(${zoomScale})`
    : "";
}

/** Plafond natif (jamais d’upscale). Repos : soft grille ; loupe : plein puits. */
function applyNativeSizeCap({ forLoupe = false } = {}) {
  const nw = dialogImage.naturalWidth;
  const nh = dialogImage.naturalHeight;
  if (!(nw > 0 && nh > 0)) return;
  dialogImage.style.width = "";
  dialogImage.style.height = "";
  dialogImage.style.maxWidth = `min(100%, ${nw}px)`;
  dialogImage.style.maxHeight = `min(100%, ${nh}px)`;
  applyLightboxPhysDisplay({ forLoupe });
}

function clearNativeSizeCap() {
  dialogImage.style.width = "";
  dialogImage.style.height = "";
  dialogImage.style.maxWidth = "";
  dialogImage.style.maxHeight = "";
}

/** Limite le pan pour garder l’image utile dans la zone photo. */
function clampZoomPan() {
  const photo = dialogPhoto.getBoundingClientRect();
  const fittedW = dialogImage.clientWidth;
  const fittedH = dialogImage.clientHeight;
  if (!(fittedW > 0 && fittedH > 0 && photo.width > 0 && photo.height > 0)) {
    zoomPan = { x: 0, y: 0 };
    return;
  }
  const visW = fittedW * zoomScale;
  const visH = fittedH * zoomScale;
  const maxX = Math.max(0, (visW - photo.width) / 2);
  const maxY = Math.max(0, (visH - photo.height) / 2);
  zoomPan.x = Math.max(-maxX, Math.min(maxX, zoomPan.x));
  zoomPan.y = Math.max(-maxY, Math.min(maxY, zoomPan.y));
}

function resetZoomChrome() {
  lightboxZoomed = false;
  lightboxZoomLoading = false;
  lightboxZoomToken += 1;
  lightboxDefaultFit = { w: 0, h: 0 };
  zoomPan = { x: 0, y: 0 };
  zoomScale = 1;
  zoomLevel = LOUPE_ZOOM_MIN;
  loupeZoomMax = 1;
  zoomDrag = null;
  zoomMoved = false;
  dialog.classList.remove("is-loupe");
  dialogPhoto.classList.remove("is-zoomed", "is-loading-zoom", "is-panning");
  dialogImage.classList.remove("is-zoomed");
  dialogImage.style.transform = "";
  clearNativeSizeCap();
  applyLoupeZoomMax(1);
  if (dialogLoupe) {
    dialogLoupe.setAttribute("aria-pressed", "false");
    dialogLoupe.setAttribute("aria-label", t("loupeAria"));
    const label = dialogLoupe.querySelector(".lightbox-loupe-label");
    if (label) label.textContent = t("loupe");
  }
  syncZoomGauge(100);
  setZoomStatus("");
  pokeLoupeChrome();
}

function exitZoom({ restoreWeb = true } = {}) {
  const wasZoomed = lightboxZoomed || lightboxZoomLoading;
  resetZoomChrome();
  if (restoreWeb && wasZoomed && lightboxDisplaySrc) {
    if (dialogImage.getAttribute("src") !== lightboxDisplaySrc) {
      dialogImage.src = lightboxDisplaySrc;
    }
    const reapply = () => applyNativeSizeCap();
    if (dialogImage.complete && dialogImage.naturalWidth > 0) reapply();
    else dialogImage.addEventListener("load", reapply, { once: true });
  } else if (dialogImage.naturalWidth > 0) {
    applyNativeSizeCap();
  }
}

function syncLoupeAvailability() {
  if (!dialogLoupe) return;
  const canZoom = Boolean(lightboxOriginalSrc);
  dialogLoupe.hidden = !canZoom;
  dialogPhoto.classList.toggle("has-loupe", canZoom);
  if (!lightboxZoomed && !lightboxZoomLoading) syncZoomGauge(100);
  if (canZoom) pokeLoupeChrome();
  else {
    clearLoupeChromeIdle();
    loupeChromeNodes().forEach((node) => node.classList.remove("is-idle-hidden"));
  }
}

function preloadOriginal(url) {
  return new Promise((resolve, reject) => {
    const probe = new Image();
    probe.decoding = "async";
    probe.onload = () => resolve(probe);
    probe.onerror = () => reject(new Error("original"));
    probe.src = url;
  });
}

function captureLightboxDefaultFit() {
  const w = dialogImage.clientWidth;
  const h = dialogImage.clientHeight;
  if (w > 0 && h > 0) lightboxDefaultFit = { w, h };
}

/**
 * Loupe = zoomLevel × fit lightbox (100 % → loupeZoomMax), fichier original,
 * sans jamais dépasser naturalWidth/Height (pas d’upscale).
 * loupeZoomMax = min(naturalWidth/displayWidth, naturalHeight/displayHeight).
 */
function fitZoomScale({ resetPan = false } = {}) {
  applyNativeSizeCap();
  const nw = dialogImage.naturalWidth;
  const nh = dialogImage.naturalHeight;
  const fittedW = dialogImage.clientWidth;
  const fittedH = dialogImage.clientHeight;
  const baseW = lightboxDefaultFit.w || fittedW;
  const baseH = lightboxDefaultFit.h || fittedH;
  if (!(nw > 0 && nh > 0 && fittedW > 0 && fittedH > 0 && baseW > 0 && baseH > 0)) {
    zoomScale = 1;
    if (resetPan) zoomPan = { x: 0, y: 0 };
    applyZoomTransform();
    return;
  }
  const level = Math.min(loupeZoomMax, Math.max(LOUPE_ZOOM_MIN, zoomLevel));
  const targetW = Math.min(baseW * level, nw);
  const targetH = Math.min(baseH * level, nh);
  // Scale CSS depuis le contain loupe actuel → taille visuelle cible.
  const scale = Math.min(targetW / fittedW, targetH / fittedH, nw / fittedW, nh / fittedH);
  zoomScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  if (resetPan) zoomPan = { x: 0, y: 0 };
  clampZoomPan();
  applyZoomTransform();
}

function setZoomLevelFromPercent(percent, { resetPan = false } = {}) {
  const pct = Number(percent);
  zoomLevel = Number.isFinite(pct)
    ? Math.min(loupeZoomMax, Math.max(LOUPE_ZOOM_MIN, pct / 100))
    : LOUPE_ZOOM_MIN;
  syncZoomGauge(Math.round(zoomLevel * 100));
  if (lightboxZoomed) fitZoomScale({ resetPan });
}

async function enterZoom() {
  if (!lightboxOriginalSrc || lightboxZoomed || lightboxZoomLoading) return;
  const token = ++lightboxZoomToken;
  lightboxZoomLoading = true;
  zoomLevel = LOUPE_ZOOM_MIN;
  // Lift physical shrink before measuring fit — loupe 100 % = well contain.
  applyNativeSizeCap({ forLoupe: true });
  captureLightboxDefaultFit();
  dialog.classList.add("is-loupe");
  dialogPhoto.classList.add("is-loading-zoom");
  setZoomStatus("Chargement de l’original…");
  if (dialogLoupe) {
    dialogLoupe.setAttribute("aria-pressed", "true");
    dialogLoupe.setAttribute("aria-label", t("loupeExitAria"));
    const label = dialogLoupe.querySelector(".lightbox-loupe-label");
    if (label) label.textContent = t("loupeExit");
  }
  syncZoomGauge(100);
  pokeLoupeChrome();
  try {
    await preloadOriginal(lightboxOriginalSrc);
    if (token !== lightboxZoomToken) return;
    dialogImage.src = lightboxOriginalSrc;
    const reveal = () => {
      if (token !== lightboxZoomToken) return;
      lightboxZoomLoading = false;
      lightboxZoomed = true;
      dialogPhoto.classList.remove("is-loading-zoom");
      dialogPhoto.classList.add("is-zoomed");
      dialogImage.classList.add("is-zoomed");
      // Après masquage de la fiche : layout plein puits, puis plafond natif.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (token !== lightboxZoomToken) return;
          applyNativeSizeCap({ forLoupe: true });
          captureLightboxDefaultFit();
          applyLoupeZoomMax(computeLoupeZoomMax());
          zoomLevel = LOUPE_ZOOM_MIN;
          syncZoomGauge(100);
          // Défaut 100 % = fit lightbox ; jauge jusqu’au coeff. natif (sans pixelisation).
          fitZoomScale({ resetPan: true });
        });
      });
      // Pas de résolution fichier / dpi en mode loupe.
      setZoomStatus("");
      pokeLoupeChrome();
    };
    if (dialogImage.complete && dialogImage.naturalWidth > 0) reveal();
    else {
      dialogImage.addEventListener("load", reveal, { once: true });
      dialogImage.addEventListener(
        "error",
        () => {
          if (token !== lightboxZoomToken) return;
          resetZoomChrome();
          if (lightboxDisplaySrc) dialogImage.src = lightboxDisplaySrc;
          const reapply = () => applyNativeSizeCap();
          if (dialogImage.complete && dialogImage.naturalWidth > 0) reapply();
          else dialogImage.addEventListener("load", reapply, { once: true });
          setZoomStatus("");
        },
        { once: true }
      );
    }
  } catch {
    if (token !== lightboxZoomToken) return;
    resetZoomChrome();
    if (lightboxDisplaySrc) dialogImage.src = lightboxDisplaySrc;
    const reapply = () => applyNativeSizeCap();
    if (dialogImage.complete && dialogImage.naturalWidth > 0) reapply();
    else dialogImage.addEventListener("load", reapply, { once: true });
    setZoomStatus("");
  }
}

function toggleZoom() {
  if (lightboxZoomed || lightboxZoomLoading) exitZoom();
  else enterZoom();
}

function fadeDetailIn() {
  const token = ++detailToken;
  dialogImage.classList.remove("is-entering");
  const onReady = () => {
    if (token !== detailToken) return;
    if (!lightboxZoomed) applyNativeSizeCap();
    requestAnimationFrame(() => {
      if (token !== detailToken) return;
      // Re-measure well after layout (soft sizing).
      if (!lightboxZoomed && !lightboxZoomLoading) applyLightboxPhysDisplay();
      if (prefersReduce()) {
        dialogImage.classList.remove("is-entering");
        return;
      }
      requestAnimationFrame(() => {
        if (token !== detailToken) return;
        dialogImage.classList.remove("is-entering");
      });
    });
  };
  if (!prefersReduce()) dialogImage.classList.add("is-entering");
  if (dialogImage.complete && dialogImage.naturalWidth > 0) onReady();
  else {
    dialogImage.addEventListener("load", onReady, { once: true });
    dialogImage.addEventListener("error", () => {
      if (token !== detailToken) return;
      dialogImage.classList.remove("is-entering");
    }, { once: true });
  }
}

function fillDialogFromDataset(data, { imageAlt = "", positionLabel = "", navEnabled = false } = {}) {
  exitZoom({ restoreWeb: false });
  // Callers (cards / hero) already resolve via workAssetPaths; re-normalize defensively.
  lightboxDisplaySrc = assetPath(data.image || data.preview || "");
  const rawOriginal = assetPath(data.original || "");
  lightboxOriginalSrc =
    rawOriginal && rawOriginal !== lightboxDisplaySrc ? rawOriginal : "";
  lightboxSizeProps = physicalSizeProps(data.dimensions || "");
  clearNativeSizeCap();
  applyLightboxPhysDisplay();
  dialogImage.src = lightboxDisplaySrc;
  dialogImage.alt = imageAlt;
  syncLoupeAvailability();
  dialogArtist.textContent = data.artist || "";
  dialogTitle.textContent = data.title || "";

  const supportRaw = data.support || "";
  const support = displaySupport(supportRaw);
  dialogSupport.textContent = support;
  dialogSupportBlock.hidden = !support;

  const dimensionsRaw = data.dimensions || "";
  const dimensions = displayDimensions(dimensionsRaw);
  dialogDimensions.textContent = dimensions;
  dialogDimensionsBlock.hidden = !dimensions;

  const note = data.note || "";
  dialogNote.textContent = note;
  dialogNoteBlock.hidden = !note;

  const subject = data.title
    ? t("mailSubject", { title: data.title })
    : t("mailSubjectFallback");
  dialogCta.href = `mailto:${CONTACT_MAIL}?subject=${encodeURIComponent(subject)}`;
  dialogCta.textContent = t("askWork");

  dialogPos.textContent = positionLabel;
  dialogPrev.disabled = !navEnabled;
  dialogNext.disabled = !navEnabled;
  fadeDetailIn();
}

function stepDialog(direction) {
  if (lightboxZoomed || lightboxZoomLoading) exitZoom();
  if (lightboxSource === "hero") {
    if (slides.length < 2) return;
    showHero(heroIndex + direction);
    openHeroLightbox();
    return;
  }
  const visible = cardsForSource(lightboxSource === "search" ? "search" : "grid");
  const buttons = visible.map((card) => card.querySelector(".art-open"));
  const index = buttons.indexOf(openButton);
  if (index < 0 || buttons.length < 2) return;
  const next = buttons[wrap(index + direction, buttons.length)];
  openButton = next;
  fillDialogFromDataset(next.dataset, {
    imageAlt: next.querySelector("img")?.alt || "",
    positionLabel: positionLabelForButton(next, lightboxSource),
    navEnabled: buttons.length > 1,
  });
}

dialog.querySelector(".lightbox-close").addEventListener("click", () => dialog.close());
dialogPrev.addEventListener("click", () => stepDialog(-1));
dialogNext.addEventListener("click", () => stepDialog(1));
if (dialogLoupe) {
  dialogLoupe.addEventListener("click", (event) => {
    event.stopPropagation();
    pokeLoupeChrome();
    toggleZoom();
  });
}

function onLoupeChromeActivity() {
  if (!dialog.open) return;
  const loupeReady = dialogLoupe && !dialogLoupe.hidden;
  const gaugeReady = dialogZoomGauge && !dialogZoomGauge.hidden;
  if (!loupeReady && !gaugeReady) return;
  pokeLoupeChrome();
}

function isLoupeChromeTarget(target) {
  return Boolean(target?.closest?.("button, .lightbox-zoom-gauge"));
}

/* pointermove covers mouse + pen; keep click/touch/key for discrete wake. */
dialog.addEventListener("pointermove", onLoupeChromeActivity);
dialog.addEventListener("click", onLoupeChromeActivity);
dialog.addEventListener("touchstart", onLoupeChromeActivity, { passive: true });
dialog.addEventListener("keydown", onLoupeChromeActivity);

if (dialogZoomGauge) {
  const stopGaugeBubble = (event) => {
    event.stopPropagation();
    pokeLoupeChrome();
  };
  dialogZoomGauge.addEventListener("pointerdown", stopGaugeBubble);
  dialogZoomGauge.addEventListener("click", stopGaugeBubble);
  dialogZoomGauge.addEventListener("touchstart", stopGaugeBubble, { passive: true });
}
if (dialogZoomRange) {
  dialogZoomRange.addEventListener("input", (event) => {
    setZoomLevelFromPercent(event.target.value);
    pokeLoupeChrome();
  });
  dialogZoomRange.addEventListener("change", (event) => {
    setZoomLevelFromPercent(event.target.value);
    pokeLoupeChrome();
  });
}

dialogPhoto.addEventListener("pointerdown", (event) => {
  if (!lightboxZoomed) return;
  if (isLoupeChromeTarget(event.target)) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  // Clic = quitter ; glisser = pan si loupe dépasse la zone.
  zoomDrag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    panX: zoomPan.x,
    panY: zoomPan.y,
  };
  zoomMoved = false;
  try {
    dialogPhoto.setPointerCapture(event.pointerId);
  } catch {
    /* ignore */
  }
});
dialogPhoto.addEventListener("pointermove", (event) => {
  if (!zoomDrag || zoomDrag.id !== event.pointerId) return;
  const dx = event.clientX - zoomDrag.x;
  const dy = event.clientY - zoomDrag.y;
  if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
    zoomMoved = true;
    dialogPhoto.classList.add("is-panning");
    zoomPan.x = zoomDrag.panX + dx;
    zoomPan.y = zoomDrag.panY + dy;
    clampZoomPan();
    applyZoomTransform();
  }
});
function endZoomDrag(event) {
  if (!zoomDrag || (event && zoomDrag.id !== event.pointerId)) return;
  const wasMoved = zoomMoved;
  zoomDrag = null;
  zoomMoved = false;
  dialogPhoto.classList.remove("is-panning");
  return wasMoved;
}
dialogPhoto.addEventListener("pointerup", (event) => {
  const wasMoved = endZoomDrag(event);
  if (wasMoved === false && lightboxZoomed && !isLoupeChromeTarget(event.target)) {
    exitZoom();
  }
});
dialogPhoto.addEventListener("pointercancel", (event) => {
  endZoomDrag(event);
});
dialogPhoto.addEventListener("click", (event) => {
  if (isLoupeChromeTarget(event.target)) return;
  if (lightboxZoomed || lightboxZoomLoading) return;
  if (!lightboxOriginalSrc) return;
  enterZoom();
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  exitZoom({ restoreWeb: false });
  lightboxDisplaySrc = "";
  lightboxOriginalSrc = "";
  dialogImage.removeAttribute("src");
  dialogImage.alt = "";
  dialogImage.classList.remove("is-entering");
  clearLoupeChromeIdle();
  loupeChromeNodes().forEach((node) => node.classList.remove("is-idle-hidden"));
  syncLoupeAvailability();
  lightboxSource = "grid";
  if (opener) opener.focus();
});
dialog.addEventListener("cancel", (event) => {
  if (lightboxZoomed || lightboxZoomLoading) {
    event.preventDefault();
    exitZoom();
  }
});

function dialogFocusables() {
  return [
    ...dialog.querySelectorAll(
      'button:not([hidden]):not(:disabled), input.lightbox-zoom-range:not([disabled])'
    ),
  ].filter((el) => {
    if (el.closest("[hidden]")) return false;
    return true;
  });
}

dialog.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && (lightboxZoomed || lightboxZoomLoading)) {
    event.preventDefault();
    event.stopPropagation();
    exitZoom();
    return;
  }
  const onZoomRange = event.target === dialogZoomRange;
  if (event.key === "ArrowLeft" && !onZoomRange) {
    event.preventDefault();
    stepDialog(-1);
  }
  if (event.key === "ArrowRight" && !onZoomRange) {
    event.preventDefault();
    stepDialog(1);
  }
  if (event.key !== "Tab") return;
  const items = dialogFocusables();
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !dialog.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
    event.preventDefault();
    first.focus();
  }
});

bindSiteSearch();

function bindScrollTopLinks() {
  document.querySelectorAll("[data-scroll-top]").forEach((link) => {
    if (link.dataset.scrollTopBound) return;
    link.dataset.scrollTopBound = "1";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (location.hash) {
        history.replaceState(null, "", pathWithSearch(""));
        applySearchRoute();
      }
      window.scrollTo({
        top: 0,
        behavior: prefersReduce() ? "auto" : "smooth",
      });
    });
  });
}

bindScrollTopLinks();

function bindSectionNav() {
  document.querySelectorAll(".header-nav a[data-section]").forEach((link) => {
    if (link.dataset.sectionBound) return;
    link.dataset.sectionBound = "1";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const id = link.getAttribute("data-section");
      if (id === "galerie" && currentPage > 1) {
        currentPage = 1;
        renderPage();
      }
      const target = id ? document.getElementById(id) : null;
      if (!target || target.hidden) return;
      if (searchMode) leaveSearchView({ replaceHash: true });
      else if (location.hash) history.replaceState(null, "", pathWithSearch(""));
      target.scrollIntoView({
        behavior: prefersReduce() ? "auto" : "smooth",
        block: "start",
      });
    });
  });
}

bindSectionNav();

window.addEventListener("hashchange", () => {
  applySearchRoute();
});

function enableReveal() {
  const nodes = [
    document.querySelector(".collection > .section-heading"),
    document.querySelector(".search-page > .section-heading"),
    document.querySelector(".collection-end"),
    document.querySelector(".about"),
  ].filter(Boolean);
  nodes.forEach((node) => {
    node.setAttribute("data-reveal", "");
    node.style.setProperty("--reveal-delay", "0ms");
  });
  if (prefersReduce() || !("IntersectionObserver" in window)) {
    nodes.forEach((node) => node.classList.add("is-in"));
    return;
  }
  try {
    cardObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        cardObserver.unobserve(entry.target);
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -4% 0px" });
    document.documentElement.classList.add("motion");
    nodes.forEach((node) => cardObserver.observe(node));
  } catch (error) {
    document.documentElement.classList.remove("motion");
    nodes.forEach((node) => node.classList.add("is-in"));
    cardObserver = null;
  }
}

enableReveal();

/** About photos: no src until the block nears the viewport (native lazy was still early). */
(function deferAboutPhotos() {
  const imgs = [...document.querySelectorAll("#galerie img[data-src]")];
  if (!imgs.length) return;
  const arm = (img) => {
    const url = img.dataset.src;
    if (!url || img.getAttribute("src")) return;
    img.src = url;
    delete img.dataset.src;
  };
  if (!("IntersectionObserver" in window)) {
    imgs.forEach(arm);
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        arm(entry.target);
        io.unobserve(entry.target);
      });
    },
    { rootMargin: "80px 0px", threshold: 0.01 }
  );
  imgs.forEach((img) => io.observe(img));
})();

if (window.GalerieI18n) window.GalerieI18n.init();

function refreshUiForLang() {
  if (window.GalerieI18n) window.GalerieI18n.applyStatic();
  if (works.length) {
    renderPage();
    if (searchMode) renderSearchResults(searchQuery);
    if (slides.length) showHero(heroIndex);
  }
  if (dialog.open) {
    if (lightboxSource === "hero") openHeroLightbox();
    else if (openButton) {
      fillDialogFromDataset(openButton.dataset, {
        imageAlt: openButton.querySelector("img")?.alt || "",
        positionLabel: positionLabelForButton(
          openButton,
          lightboxSource === "search" ? "search" : "grid"
        ),
        navEnabled: true,
      });
    }
  }
}

document.addEventListener("galerie:lang", refreshUiForLang);

/** Cache-first: show hero/grid immediately on return visits; refresh when network arrives. */
(function bootCatalog() {
  let paintedFromCache = false;
  const cached = readWorksCache();
  if (cached && cached.length) {
    works = cached;
    syncHeroFromWorks(works);
    applySection("peinture");
    applySearchRoute();
    paintedFromCache = true;
  }

  worksNetworkPromise
    .then((list) => {
      works = list;
      syncHeroFromWorks(works);
      applySection(activeSection || "peinture", {
        resetPage: !paintedFromCache,
      });
      applySearchRoute();
    })
    .catch(() => {
      if (paintedFromCache) return;
      works = [];
      syncHeroFromWorks([]);
      grid.classList.remove("is-loading");
      grid.removeAttribute("aria-busy");
      grid.replaceChildren();
      collectionStatus.hidden = false;
      collectionStatus.textContent = t("collectionUnavailable");
      refreshCounts();
      pagination.hidden = true;
      applySearchRoute();
    });
})();

/* ?q=… → #recherche?q=… */
(function adoptQueryParam() {
  try {
    const params = new URLSearchParams(location.search || "");
    const q = (params.get("q") || "").trim();
    if (!q && !params.has("q")) return;
    if (readSearchRoute().active) return;
    const url = new URL(location.href);
    url.searchParams.delete("q");
    history.replaceState(
      null,
      "",
      url.pathname +
        (url.searchParams.toString() ? `?${url.searchParams}` : "") +
        searchHashFor(q)
    );
  } catch (error) {
    /* ignore */
  }
})();

/* Safety net if a section hash survived the early head script. */
(function stripSectionHashes() {
  try {
    const route = readSearchRoute();
    if (route.active && route.query) return;
    if (location.hash) history.replaceState(null, "", pathWithSearch(""));
  } catch (_) {
    /* ignore */
  }
})();

applySearchRoute();

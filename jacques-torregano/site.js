const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");
if (toggle && header) {
  toggle.addEventListener("click", () => {
    const open = header.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

async function loadLibrary() {
  const response = await fetch("/api/photos", { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("library");
  return response.json();
}

function captionOf(photo) {
  return photo.caption || photo.title || "";
}

function assetUrl(path) {
  const value = String(path || "");
  if (!value || value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return `/${value}`;
}

const LAYOUTS = new Set(["port", "port3", "squa", "land", "land2"]);

function layoutFromRatio(ratio) {
  if (ratio < 0.75) return "port";
  if (ratio < 0.95) return "port3";
  if (ratio < 1.15) return "squa";
  return "land";
}

function applyLayout(figure, layout) {
  figure.classList.remove("layout-port", "layout-port3", "layout-squa", "layout-land", "layout-land2");
  figure.classList.add(`layout-${layout}`);
}

function renderGrid(target, photos) {
  if (!target) return;
  target.replaceChildren();
  if (!photos.length) {
    const empty = document.createElement("p");
    empty.className = "prose";
    empty.textContent = "Aucune photo publiée pour le moment.";
    target.append(empty);
    return;
  }
  for (const photo of photos) {
    const figure = document.createElement("figure");
    figure.className = "card";
    const chosen = LAYOUTS.has(photo.layout) ? photo.layout : "";
    applyLayout(figure, chosen || "land");
    const frame = document.createElement("div");
    frame.className = "frame";
    const img = document.createElement("img");
    img.src = assetUrl(photo.image);
    img.alt = photo.alt || photo.title || "";
    img.loading = "lazy";
    const setAuto = () => {
      if (!chosen && img.naturalWidth && img.naturalHeight) {
        applyLayout(figure, layoutFromRatio(img.naturalWidth / img.naturalHeight));
      }
    };
    img.addEventListener("load", setAuto);
    if (img.complete) setAuto();
    frame.append(img);
    const caption = document.createElement("figcaption");
    caption.textContent = captionOf(photo);
    figure.append(frame, caption);
    target.append(figure);
  }
}

function startCarousel(photos) {
  const hero = document.querySelector(".hero");
  const stage = document.querySelector(".hero-stage");
  const caption = document.querySelector(".hero-caption");
  if (!hero || !stage || !caption) return;
  stage.replaceChildren();
  if (!photos.length) {
    hero.classList.remove("is-pending");
    caption.textContent = "";
    return;
  }

  const slides = photos.map((photo, index) => {
    const figure = document.createElement("figure");
    figure.className = "hero-slide";
    figure.dataset.index = String(index);
    const img = document.createElement("img");
    img.alt = photo.alt || photo.title || "";
    img.decoding = "async";
    figure.append(img);
    stage.append(figure);
    return { photo, figure, img };
  });

  let index = 0;
  let timer = 0;
  let motion = 0;
  let ready = false;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hydrate(i) {
    const slide = slides[(i + slides.length) % slides.length];
    if (!slide.img.getAttribute("src")) slide.img.src = assetUrl(slide.photo.image);
  }

  function park(slide) {
    slide.figure.classList.remove("is-active", "is-leaving", "is-entering");
  }

  function show(next, animate) {
    const target = (next + slides.length) % slides.length;
    const outgoing = slides[index];
    const incoming = slides[target];
    const shouldAnimate = animate !== false && ready && !reduce && target !== index;
    index = target;
    caption.textContent = captionOf(incoming.photo);
    hydrate(index);
    hydrate(index + 1);
    hydrate(index - 1);
    hero.classList.remove("is-pending");

    if (!shouldAnimate) {
      slides.forEach(park);
      incoming.figure.classList.add("is-active");
      ready = true;
      return;
    }

    slides.forEach((slide) => {
      if (slide !== outgoing && slide !== incoming) park(slide);
    });
    incoming.figure.classList.remove("is-active", "is-leaving");
    incoming.figure.classList.add("is-entering");
    void incoming.figure.offsetWidth;
    outgoing.figure.classList.remove("is-active", "is-entering");
    outgoing.figure.classList.add("is-leaving");
    incoming.figure.classList.remove("is-entering");
    incoming.figure.classList.add("is-active");

    const token = ++motion;
    window.setTimeout(() => {
      if (token !== motion) return;
      if (outgoing !== incoming) outgoing.figure.classList.remove("is-leaving");
    }, 1000);
    ready = true;
  }

  function stop() {
    if (timer) window.clearInterval(timer);
    timer = 0;
  }

  function play() {
    if (reduce || slides.length < 2) return;
    stop();
    timer = window.setInterval(() => show(index + 1), 5000);
  }

  document.querySelector(".hero-hit--prev")?.addEventListener("click", () => {
    stop();
    show(index - 1);
  });
  document.querySelector(".hero-hit--next")?.addEventListener("click", () => {
    stop();
    show(index + 1);
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      stop();
      show(index + 1);
    } else if (event.key === "ArrowLeft") {
      stop();
      show(index - 1);
    }
  });

  show(0, false);
  play();
}

const page = document.body.dataset.page;
loadLibrary()
  .then((data) => {
    if (page === "home") startCarousel(data.carousel && data.carousel.length ? data.carousel : data.photos);
    if (page === "portraits") renderGrid(document.getElementById("grid"), data.portraits || []);
    if (page === "reportages") renderGrid(document.getElementById("grid"), data.reportages || []);
  })
  .catch(() => {
    const caption = document.querySelector(".hero-caption");
    if (caption) caption.textContent = "Les photos sont momentanément indisponibles.";
    const grid = document.getElementById("grid");
    if (grid) {
      grid.replaceChildren();
      const p = document.createElement("p");
      p.className = "prose";
      p.textContent = "Les photos sont momentanément indisponibles.";
      grid.append(p);
    }
  });

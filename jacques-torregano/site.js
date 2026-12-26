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
    const img = document.createElement("img");
    img.src = assetUrl(photo.image);
    img.alt = photo.alt || photo.title || "";
    img.loading = "lazy";
    const caption = document.createElement("figcaption");
    caption.textContent = captionOf(photo);
    figure.append(img, caption);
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
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hydrate(i) {
    const slide = slides[(i + slides.length) % slides.length];
    if (!slide.img.getAttribute("src")) slide.img.src = assetUrl(slide.photo.image);
  }

  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.figure.classList.toggle("is-active", i === index);
    });
    caption.textContent = captionOf(slides[index].photo);
    hydrate(index);
    hydrate(index + 1);
    hydrate(index - 1);
    hero.classList.remove("is-pending");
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

  show(0);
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

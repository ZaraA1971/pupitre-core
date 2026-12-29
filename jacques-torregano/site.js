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

const CONTACT_MAIL = "jacquestorregano@mac.com";
const EN = document.documentElement.lang.toLowerCase().startsWith("en");
const UI = EN
  ? {
      portraits: "Portraits",
      reportages: "Reportage",
      reportage: "Reportage",
      photo: "Photograph",
      missingPhoto: "Photograph not found",
      missingReportage: "Reportage not found",
      missingCountry: "Country not found",
      emptyCountry: "No reportage for this country.",
      emptyPhotos: "No photographs published yet.",
      unavailable: "The photographs are temporarily unavailable.",
      view: "View",
      viewPhoto: "View photograph",
      mailSubject: "Photograph enquiry",
      mailHello: "Hello,",
      mailInterest: "I am interested in this photograph:",
    }
  : {
      portraits: "Portraits",
      reportages: "Reportages",
      reportage: "Reportage",
      photo: "Photo",
      missingPhoto: "Photo introuvable",
      missingReportage: "Reportage introuvable",
      missingCountry: "Pays introuvable",
      emptyCountry: "Aucun reportage pour ce pays.",
      emptyPhotos: "Aucune photo publiée pour le moment.",
      unavailable: "Les photos sont momentanément indisponibles.",
      view: "Voir",
      viewPhoto: "Voir la photo",
      mailSubject: "Demande d’achat",
      mailHello: "Bonjour,",
      mailInterest: "Je souhaite demander cette photographie pour un achat :",
    };
const COUNTRY_EN = {
  Afghanistan: "Afghanistan",
  Allemagne: "Germany",
  "Arabie saoudite": "Saudi Arabia",
  Belgique: "Belgium",
  Bénin: "Benin",
  Chili: "Chile",
  Chine: "China",
  Cuba: "Cuba",
  "Côte d'Ivoire": "Côte d'Ivoire",
  France: "France",
  Guatemala: "Guatemala",
  Haïti: "Haiti",
  "Irlande du Nord": "Northern Ireland",
  Liban: "Lebanon",
  Mexique: "Mexico",
  Mozambique: "Mozambique",
  Pakistan: "Pakistan",
  Palestine: "Palestine",
  Portugal: "Portugal",
  RDA: "East Germany",
  Roumanie: "Romania",
  Russie: "Russia",
  Suisse: "Switzerland",
  Tchad: "Chad",
  Tibet: "Tibet",
  Togo: "Togo",
  Ukraine: "Ukraine",
  Vietnam: "Vietnam",
  Éthiopie: "Ethiopia",
};

function siteHref(path) {
  if (!EN || !path || !path.startsWith("/") || path.startsWith("/en/") || path === "/en") return path;
  return path === "/" ? "/en/" : `/en${path}`;
}

function countryLabel(name) {
  const value = String(name || "").trim();
  if (!EN || !value) return value;
  return COUNTRY_EN[value] || value;
}

function bindLangSwitch() {
  const link = document.getElementById("lang-switch");
  if (!link) return;
  const path = window.location.pathname.replace(/^\/en(?=\/|$)/, "") || "/";
  const target = EN ? path : path === "/" ? "/en/" : `/en${path}`;
  link.href = `${target}${window.location.search}`;
  link.textContent = EN ? "EN" : "FR";
  link.setAttribute("aria-label", EN ? "Français" : "English");
}

bindLangSwitch();

function photoIdentity(photo) {
  if (!photo) return "";
  return captionOf(photo, ["demande"]) || photo.caption || photo.title || "";
}

function photoAskHref(photo) {
  const identity = photoIdentity(photo);
  const subject = identity ? `${UI.mailSubject} — ${identity}` : UI.mailSubject;
  const body = [
    UI.mailHello,
    "",
    UI.mailInterest,
    "",
    identity,
    window.location.href,
  ].join("\n");
  return `mailto:${CONTACT_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function setPhotoAskOpen(open) {
  const root = document.getElementById("photo-ask");
  const button = root && root.querySelector(".photo-ask__icon");
  const panel = document.getElementById("photo-ask-panel");
  if (!root || !button || !panel) return;
  root.classList.toggle("is-open", open);
  button.setAttribute("aria-expanded", open ? "true" : "false");
  panel.hidden = !open;
}

function bindPhotoAsk() {
  const root = document.getElementById("photo-ask");
  const button = root && root.querySelector(".photo-ask__icon");
  const close = root && root.querySelector(".photo-ask__close");
  if (!root || !button || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  button.addEventListener("click", () => {
    setPhotoAskOpen(root.hidden ? false : !root.classList.contains("is-open"));
  });
  close?.addEventListener("click", () => setPhotoAskOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setPhotoAskOpen(false);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!root.classList.contains("is-open")) return;
    if (!root.contains(event.target)) setPhotoAskOpen(false);
  });
}

function updatePhotoAsk(photo) {
  const root = document.getElementById("photo-ask");
  const send = root && root.querySelector(".photo-ask__send");
  if (!root || !send) return;
  if (!photo) {
    root.hidden = true;
    setPhotoAskOpen(false);
    return;
  }
  bindPhotoAsk();
  send.href = photoAskHref(photo);
  root.hidden = false;
}

function captionOf(photo, omit) {
  if (!photo) return "";
  if (!omit || !omit.length) return photo.caption || photo.title || "";
  const skip = new Set(omit.map(captionKey).filter(Boolean));
  const base = String(photo.legend || photo.title || "").trim();
  const bits = [base];
  const add = (value) => {
    const token = String(value || "").trim();
    if (!token || skip.has(captionKey(token)) || captionHas(bits.join(", "), token)) return;
    bits.push(token);
  };
  add(photo.place);
  add(photo.country);
  add(photo.year);
  return bits.filter(Boolean).join(", ") || photo.caption || photo.title || "";
}

function crumbLink(href, label) {
  const link = document.createElement("a");
  link.href = href;
  link.textContent = label;
  return link;
}

function crumbSep() {
  const sep = document.createElement("span");
  sep.className = "crumb-sep";
  sep.setAttribute("aria-hidden", "true");
  sep.textContent = "/";
  return sep;
}

function crumbCurrent(label) {
  const current = document.createElement("span");
  current.setAttribute("aria-current", "page");
  current.textContent = label;
  return current;
}

function renderCrumb(target, items) {
  if (!target) return;
  target.replaceChildren();
  items.forEach((item, index) => {
    if (index) target.append(crumbSep());
    if (item.href) target.append(crumbLink(item.href, item.label));
    else target.append(crumbCurrent(item.label));
  });
  target.hidden = items.length === 0;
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

function photoHref(photo) {
  return siteHref(`/photo/?id=${encodeURIComponent(photo.id)}`);
}

function reportageHref(slug) {
  return siteHref(`/reportage/?mot=${encodeURIComponent(slug)}`);
}

function countryHref(slug) {
  return siteHref(`/reportages/?pays=${encodeURIComponent(slug)}`);
}

function reportageGroupsForCountry(data, country) {
  const key = keywordKey(country);
  if (!key) return [];
  return [...(data.reportageGroups || [])]
    .map((group) => {
      const photos = (group.photos || []).filter((photo) => keywordKey(photo.country) === key);
      if (!photos.length) return null;
      const hero = photos.find((photo) => photo.hero) || photos[0];
      return {
        keyword: group.keyword,
        slug: group.slug,
        hero,
        photos,
      };
    })
    .filter(Boolean)
    .sort((a, b) => byFrenchName(a.keyword, b.keyword));
}

function keywordKey(value) {
  return String(value || "").trim().toLowerCase();
}

function renderGrid(target, photos, append) {
  if (!target) return;
  if (!append) target.replaceChildren();
  if (!photos.length) {
    if (append) return;
    const empty = document.createElement("p");
    empty.className = "prose";
    empty.textContent = UI.emptyPhotos;
    target.append(empty);
    return;
  }
  for (const photo of photos) {
    const figure = document.createElement("figure");
    figure.className = "card";
    const chosen = LAYOUTS.has(photo.layout) ? photo.layout : "";
    applyLayout(figure, chosen || "land");
    const link = document.createElement("a");
    link.className = "card-link";
    link.href = photoHref(photo);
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
    if (window.JTMotion) window.JTMotion.fadeCaption(caption, true, true, img);
    else caption.classList.add("is-visible");
    link.append(frame, caption);
    figure.append(link);
    target.append(figure);
  }
}

function byFrenchName(a, b) {
  return String(a || "").localeCompare(String(b || ""), "fr", { sensitivity: "base" });
}

function renderReportageIndex(target, data) {
  if (!target) return;
  const params = new URLSearchParams(window.location.search);
  const pays = params.get("pays") || "";
  const country = pays ? findCountry(data.countryGroups || [], pays) : null;
  const title = document.getElementById("reportages-title");
  const crumb = document.getElementById("reportages-crumb");
  const countryTitle = document.getElementById("reportages-country");
  if (pays && !country) {
    if (title) title.hidden = true;
    if (crumb) crumb.hidden = true;
    target.replaceChildren();
    const missing = document.createElement("p");
    missing.className = "prose";
    missing.textContent = `${UI.missingCountry}.`;
    target.append(missing);
    document.title = `${UI.missingCountry} — Jacques Torregano`;
    return;
  }
  if (country) {
    if (title) title.hidden = true;
    if (crumb) crumb.hidden = false;
    if (countryTitle) countryTitle.textContent = countryLabel(country.country);
    document.title = `${countryLabel(country.country)} — Jacques Torregano`;
  } else {
    if (title) title.hidden = false;
    if (crumb) crumb.hidden = true;
    document.title = `${UI.reportages} — Jacques Torregano`;
  }
  const groups = country
    ? reportageGroupsForCountry(data, country.country)
    : [...(data.reportageGroups || [])].sort((a, b) => byFrenchName(a.keyword, b.keyword));
  const grouped = new Set();
  (data.reportageGroups || []).forEach((group) => (group.photos || []).forEach((photo) => grouped.add(photo.id)));
  const loose = country
    ? []
    : (data.reportages || [])
      .filter((photo) => !grouped.has(photo.id))
      .sort((a, b) => byFrenchName(captionOf(a) || a.title, captionOf(b) || b.title));
  target.replaceChildren();
  if (!groups.length && !loose.length) {
    const empty = document.createElement("p");
    empty.className = "prose";
    empty.textContent = country ? UI.emptyCountry : UI.emptyPhotos;
    target.append(empty);
    return;
  }
  groups.forEach((group) => {
    const photo = group.hero || (group.photos || [])[0];
    if (!photo) return;
    const figure = document.createElement("figure");
    figure.className = "card layout-land";
    const link = document.createElement("a");
    link.className = "card-link";
    link.href = reportageHref(group.slug);
    const frame = document.createElement("div");
    frame.className = "frame";
    const img = document.createElement("img");
    img.src = assetUrl(photo.image);
    img.alt = photo.alt || group.keyword || "";
    img.loading = "lazy";
    frame.append(img);
    const caption = document.createElement("figcaption");
    caption.textContent = group.keyword;
    if (window.JTMotion) window.JTMotion.fadeCaption(caption, true, true, img);
    else caption.classList.add("is-visible");
    link.append(frame, caption);
    figure.append(link);
    target.append(figure);
  });
  if (loose.length) renderGrid(target, loose, true);
}

function renderPhotoPage(photos) {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id") || "";
  const photo = photos.find((item) => item.id === id);
  const view = document.getElementById("photo-view");
  const image = document.getElementById("photo-image");
  const caption = document.getElementById("photo-caption");
  const missing = document.getElementById("photo-missing");
  const backWrap = document.getElementById("photo-back-wrap");
  if (!photo || !view || !image || !caption || !missing) {
    if (view) view.hidden = true;
    if (backWrap) backWrap.hidden = true;
    if (missing) missing.hidden = false;
    updatePhotoAsk(null);
    document.title = `${UI.missingPhoto} — Jacques Torregano`;
    return;
  }
  const ancestors = photo.series === "portrait"
    ? [UI.portraits]
    : photo.country
      ? [UI.reportages, photo.country]
      : photo.keyword
        ? [UI.reportages, photo.keyword]
        : [UI.reportages];
  if (photo.series === "portrait") {
    renderCrumb(backWrap, [{ href: siteHref("/portraits/"), label: UI.portraits }]);
  } else if (photo.country) {
    renderCrumb(backWrap, [
      { href: siteHref("/reportages/"), label: UI.reportages },
      { href: countryHref(photo.countrySlug || photo.country), label: countryLabel(photo.country) },
    ]);
  } else if (photo.reportage && photo.keyword) {
    renderCrumb(backWrap, [
      { href: siteHref("/reportages/"), label: UI.reportages },
      { href: reportageHref(photo.reportage), label: photo.keyword },
    ]);
  } else {
    renderCrumb(backWrap, [{ href: siteHref("/reportages/"), label: UI.reportages }]);
  }
  image.src = assetUrl(photo.image);
  image.alt = photo.alt || photo.title || "";
  caption.textContent = captionOf(photo, ancestors);
  updatePhotoAsk(photo);
  if (window.JTMotion) window.JTMotion.fadeCaption(caption, true, true, image);
  else caption.classList.add("is-visible");
  document.title = `${photo.title || captionOf(photo) || UI.photo} — Jacques Torregano`;
  const navHref = siteHref(photo.series === "portrait" ? "/portraits/" : "/reportages/");
  const current = document.querySelector(`.site-nav a[href="${navHref}"]`);
  if (current) current.setAttribute("aria-current", "page");
}

function findReportage(groups, mot) {
  const wanted = String(mot || "").trim();
  if (!wanted) return null;
  const key = keywordKey(wanted);
  return (groups || []).find((group) => group.slug === wanted || keywordKey(group.keyword) === key) || null;
}

function findCountry(groups, pays) {
  const wanted = String(pays || "").trim();
  if (!wanted) return null;
  const key = keywordKey(wanted);
  return (groups || []).find((group) => group.slug === wanted || keywordKey(group.country) === key) || null;
}

function renderReportagePage(data) {
  const params = new URLSearchParams(window.location.search);
  const pays = params.get("pays") || "";
  if (pays && !params.get("mot")) {
    window.location.replace(countryHref(pays));
    return;
  }
  const group = findReportage(data.reportageGroups || [], params.get("mot") || "");
  const label = group ? (group.keyword || "") : "";
  const title = document.getElementById("reportage-title");
  const viewer = document.getElementById("reportage-viewer");
  const image = document.getElementById("reportage-image");
  const caption = document.getElementById("reportage-caption");
  const grid = document.getElementById("grid");
  const missing = document.getElementById("reportage-missing");
  const photos = group ? group.photos || [] : [];
  if (!group || !photos.length || !viewer || !image || !caption || !grid) {
    if (title) title.textContent = UI.reportage;
    if (viewer) viewer.hidden = true;
    if (grid) grid.replaceChildren();
    if (missing) {
      missing.hidden = false;
      missing.textContent = `${UI.missingReportage}.`;
    }
    updatePhotoAsk(null);
    document.title = `${UI.missingReportage} — Jacques Torregano`;
    return;
  }
  if (missing) missing.hidden = true;
  title.textContent = label;
  document.title = `${label} — Jacques Torregano`;
  const countries = [...new Set(photos.map((photo) => String(photo.country || "").trim()).filter(Boolean))];
  const country = countries.length === 1 ? countries[0] : "";
  const countryRepeatsKeyword = country && keywordKey(country) === keywordKey(label);
  const crumb = title.closest(".crumb");
  if (crumb && country && !countryRepeatsKeyword) {
    const slug = photos.find((photo) => photo.countrySlug)?.countrySlug || country;
    crumb.replaceChildren(
      crumbLink(siteHref("/reportages/"), UI.reportages),
      crumbSep(),
      crumbLink(countryHref(slug), countryLabel(country)),
      crumbSep(),
      title
    );
  }
  viewer.hidden = false;
  viewer.classList.toggle("is-single", photos.length < 2);
  const ancestors = country && !countryRepeatsKeyword
    ? [UI.reportages, country, label]
    : country
      ? [UI.reportages, country]
      : [UI.reportages, label];

  let index = Math.max(0, photos.findIndex((photo) => photo.id === (group.hero && group.hero.id)));
  const show = (next, reveal) => {
    index = (next + photos.length) % photos.length;
    const photo = photos[index];
    image.alt = photo.alt || photo.title || "";
    updatePhotoAsk(photo);
    const revealCaption = () => {
      if (photos[index].id !== photo.id) return;
      caption.textContent = captionOf(photo, ancestors);
      if (window.JTMotion) window.JTMotion.fadeCaption(caption, true, true);
      else caption.classList.add("is-visible");
    };
    image.src = assetUrl(photo.image);
    if (image.complete && image.naturalWidth) revealCaption();
    else {
      image.addEventListener("load", revealCaption, { once: true });
      image.addEventListener("error", revealCaption, { once: true });
    }
    grid.replaceChildren();
    const others = photos.filter((item) => item.id !== photo.id);
    others.forEach((item) => {
      const figure = document.createElement("figure");
      figure.className = "card";
      const chosen = LAYOUTS.has(item.layout) ? item.layout : "";
      applyLayout(figure, chosen || "land");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "card-link card-pick";
      button.setAttribute("aria-label", `${UI.view} ${captionOf(item, ancestors)}`.trim());
      const frame = document.createElement("div");
      frame.className = "frame";
      const img = document.createElement("img");
      img.src = assetUrl(item.preview || item.image);
      img.alt = item.alt || item.title || "";
      img.loading = "lazy";
      const setAuto = () => {
        if (!chosen && img.naturalWidth && img.naturalHeight) {
          applyLayout(figure, layoutFromRatio(img.naturalWidth / img.naturalHeight));
        }
      };
      img.addEventListener("load", setAuto);
      if (img.complete) setAuto();
      frame.append(img);
      const figcaption = document.createElement("figcaption");
      figcaption.textContent = captionOf(item, ancestors);
      if (window.JTMotion) window.JTMotion.fadeCaption(figcaption, true, true, img);
      else figcaption.classList.add("is-visible");
      button.append(frame, figcaption);
      button.addEventListener("click", () => {
        const picked = photos.findIndex((photoItem) => photoItem.id === item.id);
        if (picked >= 0) show(picked, true);
      });
      figure.append(button);
      grid.append(figure);
    });
    if (reveal) viewer.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  viewer.querySelector(".viewer-hit--prev")?.addEventListener("click", () => show(index - 1, true));
  viewer.querySelector(".viewer-hit--next")?.addEventListener("click", () => show(index + 1, true));
  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") show(index + 1, true);
    if (event.key === "ArrowLeft") show(index - 1, true);
  });
  show(index, false);
}

function renderHomeReportages(data) {
  const nav = document.getElementById("home-reportages");
  const list = nav && nav.querySelector("ul");
  if (!nav || !list) return;
  const groups = [...(data.countryGroups || [])].sort((a, b) =>
    EN
      ? countryLabel(a.country).localeCompare(countryLabel(b.country), "en", { sensitivity: "base" })
      : byFrenchName(a.country, b.country)
  );
  const items = [];
  groups.forEach((group) => {
    if (!group.country || !group.slug) return;
    items.push({ href: countryHref(group.slug), label: countryLabel(group.country) });
  });
  list.replaceChildren();
  items.forEach((item) => {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.href = item.href;
    link.textContent = item.label;
    li.append(link);
    list.append(li);
  });
  nav.hidden = items.length === 0;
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
    img.addEventListener("click", () => {
      window.location.href = photoHref(photo);
    });
    stage.append(figure);
    return { photo, figure, img };
  });

  let index = 0;
  let timer = 0;
  let motion = 0;
  let ready = false;
  const motionApi = window.JTMotion;
  if (!motionApi) return;
  const reduce = motionApi.reducedMotion();

  function hydrate(i) {
    const slide = slides[(i + slides.length) % slides.length];
    if (!slide.img.getAttribute("src")) slide.img.src = assetUrl(slide.photo.image);
  }

  function park(slide) {
    motionApi.park(slide.figure);
  }

  const openLink = document.querySelector(".hero-hit--open");

  function syncPhotoHeight(img, attempt) {
    const tries = attempt || 0;
    const apply = () => {
      const heroBox = hero.getBoundingClientRect();
      const photoBox = img.getBoundingClientRect();
      const photoBottom = Math.round(photoBox.bottom - heroBox.top);
      if (photoBottom > 0 && photoBox.height > 0) {
        document.documentElement.style.setProperty("--hero-photo-bottom", `${photoBottom}px`);
        window.requestAnimationFrame(() => {
          const captionBottom = Math.round(caption.getBoundingClientRect().bottom - hero.getBoundingClientRect().top);
          if (captionBottom > 0) {
            document.documentElement.style.setProperty("--hero-caption-end", `${captionBottom}px`);
          }
        });
        return;
      }
      if (tries < 8) window.requestAnimationFrame(() => syncPhotoHeight(img, tries + 1));
    };
    if (img.complete && img.naturalHeight) apply();
    else img.addEventListener("load", apply, { once: true });
  }

  function show(next, animate) {
    const target = (next + slides.length) % slides.length;
    const outgoing = slides[index];
    const incoming = slides[target];
    const shouldAnimate = animate !== false && ready && !reduce && target !== index;
    index = target;
    motionApi.hideCaption(caption);
    caption.textContent = captionOf(incoming.photo);
    if (openLink) {
      openLink.href = photoHref(incoming.photo);
      openLink.setAttribute("aria-label", `${UI.viewPhoto} ${captionOf(incoming.photo)}`.trim());
    }
    hydrate(index);
    hydrate(index + 1);
    hydrate(index - 1);
    syncPhotoHeight(incoming.img);
    hero.classList.remove("is-pending");

    if (!shouldAnimate) {
      slides.forEach(park);
      motionApi.showStill(incoming.figure);
      motionApi.fadeCaption(caption, true, true, incoming.img);
      ready = true;
      return;
    }

    slides.forEach((slide) => {
      if (slide !== outgoing && slide !== incoming) park(slide);
    });
    const duration = motionApi.playSlide(outgoing.figure, incoming.figure, caption);

    const token = ++motion;
    window.setTimeout(() => {
      if (token !== motion) return;
      if (outgoing !== incoming) motionApi.endLeave(outgoing.figure);
    }, duration);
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

  window.addEventListener("resize", () => {
    const active = slides[index];
    if (active) syncPhotoHeight(active.img);
  });

  show(0, false);
  play();
}

const page = document.body.dataset.page;
loadLibrary()
  .then((data) => {
    if (page === "home") {
      startCarousel(data.carousel && data.carousel.length ? data.carousel : data.photos);
      renderHomeReportages(data);
    }
    if (page === "portraits") renderGrid(document.getElementById("grid"), data.portraits || []);
    if (page === "reportages") renderReportageIndex(document.getElementById("grid"), data);
    if (page === "reportage") renderReportagePage(data);
    if (page === "photo") renderPhotoPage(data.photos || []);
  })
  .catch(() => {
    const caption = document.querySelector(".hero-caption");
    if (caption) caption.textContent = UI.unavailable;
    const homeReportages = document.getElementById("home-reportages");
    if (homeReportages) homeReportages.hidden = true;
    const grid = document.getElementById("grid");
    if (grid) {
      grid.replaceChildren();
      const p = document.createElement("p");
      p.className = "prose";
      p.textContent = UI.unavailable;
      grid.append(p);
    }
    const missing = document.getElementById("photo-missing");
    const view = document.getElementById("photo-view");
    const backWrap = document.getElementById("photo-back-wrap");
    if (missing && view) {
      view.hidden = true;
      if (backWrap) backWrap.hidden = true;
      missing.hidden = false;
      missing.textContent = UI.unavailable;
      updatePhotoAsk(null);
    }
    const reportageMissing = document.getElementById("reportage-missing");
    const reportageViewer = document.getElementById("reportage-viewer");
    if (reportageMissing && reportageViewer) {
      reportageViewer.hidden = true;
      reportageMissing.hidden = false;
      reportageMissing.textContent = UI.unavailable;
      updatePhotoAsk(null);
    }
  });

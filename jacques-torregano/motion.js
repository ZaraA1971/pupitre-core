/* Animations du site. Les pages lisent uniquement ces fonctions. */
(function () {
  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function cssTimeMs(name, fallback) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (!raw) return fallback;
    if (raw.endsWith("ms")) return parseFloat(raw) || fallback;
    if (raw.endsWith("s")) return (parseFloat(raw) || 0) * 1000 || fallback;
    const value = parseFloat(raw);
    return Number.isFinite(value) ? value : fallback;
  }

  function park(figure) {
    figure.classList.remove("is-active", "is-leaving", "is-entering");
  }

  function showStill(figure) {
    park(figure);
    figure.classList.add("is-active");
  }

  function hideCaption(caption) {
    if (!caption) return;
    caption.classList.remove("is-visible");
  }

  function fadeCaption(caption, animate, still, image) {
    if (!caption) return;
    hideCaption(caption);
    caption.classList.toggle("is-still", Boolean(still));
    const run = () => {
      if (!animate || reducedMotion()) {
        caption.classList.add("is-visible");
        return;
      }
      void caption.offsetWidth;
      caption.classList.add("is-visible");
    };
    if (image && !image.complete) {
      image.addEventListener("load", run, { once: true });
      image.addEventListener("error", run, { once: true });
      return;
    }
    run();
  }

  function playSlide(outgoing, incoming, caption) {
    incoming.classList.remove("is-active", "is-leaving");
    incoming.classList.add("is-entering");
    void incoming.offsetWidth;
    outgoing.classList.remove("is-active", "is-entering");
    outgoing.classList.add("is-leaving");
    incoming.classList.remove("is-entering");
    incoming.classList.add("is-active");
    fadeCaption(caption, true);
    return cssTimeMs("--hero-slide-in", 1000);
  }

  function endLeave(figure) {
    figure.classList.remove("is-leaving");
  }

  window.JTMotion = {
    reducedMotion,
    cssTimeMs,
    park,
    showStill,
    hideCaption,
    fadeCaption,
    playSlide,
    endLeave,
  };
})();

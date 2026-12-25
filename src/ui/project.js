import gsap from "gsap";

/* Projects: CSS-3D curved carousel + full-screen project dialog. */
export function initProjects({ isReduced, lock: lockScroll, onStep, onOpen }) {
  const carousel = document.getElementById("carousel");
  const stage = document.getElementById("carouselStage");
  const cards = Array.from(stage.querySelectorAll(".project-card"));
  const prevBtn = document.getElementById("carPrev");
  const nextBtn = document.getElementById("carNext");
  const countEl = document.getElementById("carCount");
  const nameEl = document.getElementById("carActiveName");
  const overlay = document.getElementById("projectOverlay");
  const inner = document.getElementById("overlayInner");
  const panels = Array.from(overlay.querySelectorAll(".overlay-panel"));
  const oCounter = document.getElementById("overlayCounter");
  const oClose = document.getElementById("overlayClose");
  const oPrev = document.getElementById("overlayPrev");
  const oNext = document.getElementById("overlayNext");
  const total = cards.length;

  let index = 0;
  let dragMoved = false;
  let wheelLock = 0;

  /* Counters read left-to-right even in Arabic so "01 / 03" never flips to "03 / 01". */
  const ltr = (text) => `<bdi dir="ltr">${text}</bdi>`;

  /* ---------- Carousel ---------- */
  function layout() {
    const rtl = document.documentElement.dir === "rtl";
    const sign = rtl ? -1 : 1;
    cards.forEach((card, i) => {
      const off = i - index;
      const abs = Math.abs(off);
      card.style.transform =
        `translateX(${off * 56 * sign}%) translateZ(${-abs * 170}px) rotateY(${-off * 24 * sign}deg) scale(${1 - Math.min(0.18, abs * 0.12)})`;
      card.style.zIndex = String(10 - abs);
      card.style.opacity = abs === 0 ? "1" : abs === 1 ? "0.55" : "0.18";
      card.classList.toggle("is-active", off === 0);
      card.inert = off !== 0;
      if (off !== 0) card.setAttribute("aria-hidden", "true");
      else card.removeAttribute("aria-hidden");
    });
    countEl.innerHTML = ltr(`0${index + 1} / 0${total}`);
    if (nameEl) {
      const title = cards[index]?.querySelector(".card-title");
      if (title) nameEl.textContent = title.textContent.trim();
    }
  }

  function setIndex(i) {
    const nextIdx = ((i % total) + total) % total;
    if (nextIdx !== index && onStep) onStep(nextIdx);
    index = nextIdx;
    layout();
  }
  const next = () => setIndex(index + 1);
  const prev = () => setIndex(index - 1);

  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);

  carousel.addEventListener("keydown", (e) => {
    if (overlayOpen()) return;
    const rtl = document.documentElement.dir === "rtl";
    if (e.key === "ArrowRight") { e.preventDefault(); rtl ? prev() : next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); rtl ? next() : prev(); }
    else if (e.key === "Home") { e.preventDefault(); setIndex(0); }
    else if (e.key === "End") { e.preventDefault(); setIndex(total - 1); }
  });

  cards.forEach((card, i) => {
    card.addEventListener("click", (e) => {
      if (dragMoved) return;
      if (i !== index && !e.target.closest("button, a")) setIndex(i);
    });
  });

  /* Drag / swipe */
  let down = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.button != null && e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
    dragMoved = false;
  });
  stage.addEventListener("pointermove", (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) dragMoved = true;
  });
  const endDrag = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const rtl = document.documentElement.dir === "rtl";
      if (dx < 0) rtl ? prev() : next();
      else rtl ? next() : prev();
    }
    if (dragMoved) setTimeout(() => { dragMoved = false; }, 0);
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", () => { down = null; dragMoved = false; });

  /* Horizontal trackpad / shift-wheel */
  carousel.addEventListener("wheel", (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (Math.abs(dx) < 26) return;
    const now = performance.now();
    if (now - wheelLock < 650) return;
    wheelLock = now;
    const rtl = document.documentElement.dir === "rtl";
    if (dx < 0) rtl ? prev() : next();
    else rtl ? next() : prev();
  }, { passive: true });

  /* ---------- Project dialog ---------- */
  let oIndex = 0;
  let opener = null;
  let oOpen = false;
  let oTimeline = null;
  const overlayOpen = () => oOpen;
  const lock = lockScroll || (() => {});

  function focusables() {
    return Array.from(overlay.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null);
  }

  function showPanel(i, dir) {
    oIndex = ((i % panels.length) + panels.length) % panels.length;
    panels.forEach((p, k) => { p.hidden = k !== oIndex; });
    oCounter.innerHTML = ltr(`0${oIndex + 1} / 0${total}`);
    inner.scrollTop = 0;
    const panel = panels[oIndex];
    if (!isReduced()) {
      const rtl = document.documentElement.dir === "rtl";
      const from = 28 * dir * (rtl ? -1 : 1);
      gsap.fromTo(panel, { opacity: 0, x: from }, { opacity: 1, x: 0, duration: 0.36, ease: "power3.out", clearProps: "transform,opacity" });
    }
  }

  function openProject(i, trigger) {
    opener = trigger || document.activeElement;
    oOpen = true;
    if (onOpen) onOpen(i);
    overlay.hidden = false;
    lock(true);
    showPanel(i, 0);
    oClose.focus({ preventScroll: true });
    if (!isReduced()) {
      gsap.killTweensOf([inner, overlay]);
      oTimeline = gsap.timeline();
      oTimeline.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "power2.out" }, 0);
      oTimeline.fromTo(inner, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.42, ease: "power3.out", clearProps: "transform,opacity" }, 0.02);
    }
  }

  function closeProject() {
    if (!oOpen) return;
    oOpen = false;
    const done = () => {
      overlay.hidden = true;
      overlay.style.opacity = "";
      inner.style.opacity = "";
      gsap.set([overlay, inner], { clearProps: "opacity,transform" });
      lock(false);
      if (opener && typeof opener.focus === "function") opener.focus({ preventScroll: true });
    };
    if (isReduced()) { done(); return; }
    if (oTimeline) oTimeline.kill();
    oTimeline = gsap.timeline({ onComplete: done });
    oTimeline.to(inner, { scale: 0.96, opacity: 0, duration: 0.2, ease: "power2.in" }, 0);
    oTimeline.to(overlay, { opacity: 0, duration: 0.22, ease: "power2.in" }, 0.04);
  }

  /* The triggers live on the carousel cards, outside the dialog itself. */
  document.querySelectorAll("[data-open-project]").forEach((btn) => {
    btn.addEventListener("click", () => openProject(Number(btn.dataset.openProject), btn));
  });

  oClose.addEventListener("click", closeProject);
  oPrev.addEventListener("click", () => showPanel(oIndex - 1, -1));
  oNext.addEventListener("click", () => showPanel(oIndex + 1, 1));
  overlay.addEventListener("click", (e) => { if (e.target === overlay) closeProject(); });

  overlay.addEventListener("keydown", (e) => {
    if (!oOpen) return;
    if (e.key === "Escape") { e.preventDefault(); closeProject(); return; }
    if (e.key === "Tab") {
      const list = focusables();
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
      return;
    }
    const rtl = document.documentElement.dir === "rtl";
    if (e.key === "ArrowRight") { e.preventDefault(); showPanel(oIndex + (rtl ? -1 : 1), rtl ? -1 : 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); showPanel(oIndex + (rtl ? 1 : -1), rtl ? 1 : -1); }
  });

  layout();

  return {
    layout,
    close: closeProject,
    isOpen: overlayOpen,
  };
}

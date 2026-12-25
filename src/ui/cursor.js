/* Smooth desktop-only custom cursor ring + magnetic pull on primary controls.
   Automatically disabled on touch devices, reduced motion, and Lite mode. */

export function initCursor({ isReduced, isLite }) {
  const finePointer = window.matchMedia("(pointer: fine) and (hover: hover)").matches;
  if (!finePointer) return { refresh() {}, dispose() {} };

  const ring = document.createElement("div");
  ring.className = "cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.append(ring, dot);

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  let tx = x;
  let ty = y;
  let visible = false;
  let raf = 0;
  let active = true;

  const INTERACTIVE = "a, button, .wordmark-wrap, .schema-node, .project-card:not(.is-active)";
  const MAGNETIC = ".btn--accent, .round-btn, .hero-socials a, .lang-btn";

  function canRun() {
    return active && !isReduced() && !isLite();
  }

  function loop() {
    raf = 0;
    if (!canRun()) {
      ring.classList.remove("is-on");
      dot.classList.remove("is-on");
      return;
    }
    x += (tx - x) * 0.16;
    y += (ty - y) * 0.16;
    ring.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    dot.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    if (visible) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    if (!canRun()) return;
    tx = e.clientX;
    ty = e.clientY;
    if (!visible) {
      visible = true;
      ring.classList.add("is-on");
      dot.classList.add("is-on");
    }
    if (!raf) raf = requestAnimationFrame(loop);

    const hovered = e.target.closest(INTERACTIVE);
    ring.classList.toggle("is-hover", !!hovered);
  }

  function onLeave() {
    visible = false;
    ring.classList.remove("is-on", "is-hover", "is-down");
    dot.classList.remove("is-on");
  }

  function onDown() {
    if (!canRun()) return;
    ring.classList.add("is-down");
  }
  function onUp() {
    ring.classList.remove("is-down");
  }

  /* Magnetic pull on key circular / accent buttons. */
  const bound = new Set();
  function bindMagnetic() {
    document.querySelectorAll(MAGNETIC).forEach((el) => {
      if (bound.has(el)) return;
      bound.add(el);
      el.addEventListener("pointermove", (e) => {
        if (!canRun()) return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      }, { passive: true });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  bindMagnetic();
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerleave", onLeave);
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });

  return {
    refresh() {
      bindMagnetic();
      if (!canRun()) onLeave();
    },
    dispose() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      ring.remove();
      dot.remove();
    },
  };
}

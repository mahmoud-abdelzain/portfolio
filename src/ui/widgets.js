import gsap from "gsap";

/* ---------- Experience accordion: one row open at a time ---------- */
export function initAccordion() {
  const items = Array.from(document.querySelectorAll("#accordion .acc-item"));
  const buttons = items.map((it) => it.querySelector(".acc-btn"));
  const panels = items.map((it) => it.querySelector(".acc-panel"));

  function setItem(openIndex) {
    items.forEach((it, i) => {
      const open = i === openIndex;
      it.classList.toggle("is-open", open);
      buttons[i].setAttribute("aria-expanded", open ? "true" : "false");
      if (open) panels[i].removeAttribute("inert");
      else panels[i].setAttribute("inert", "");
    });
  }

  buttons.forEach((btn, i) => {
    btn.addEventListener("click", () => {
      const item = items[i];
      const isOpen = item.classList.contains("is-open");
      setItem(isOpen ? -1 : i);
    });
  });

  /* Initial state follows the markup: the first row is open. */
  const initial = items.findIndex((it) => it.classList.contains("is-open"));
  setItem(initial);
}

/* ---------- Copy email ---------- */
export function initCopy({ t, showToast, email }) {
  const btn = document.getElementById("copyEmail");
  const label = document.getElementById("copyLabel");
  if (!btn || !label) return { reset() {} };
  const address = email || btn.dataset.copy || "";
  let timer = 0;

  async function writeClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* try legacy below */ }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  btn.addEventListener("click", async () => {
    const ok = await writeClipboard(address);
    window.clearTimeout(timer);
    if (ok) {
      btn.classList.add("is-copied");
      label.textContent = t("contact.copied");
      showToast(t("toast.copied"));
      timer = window.setTimeout(() => {
        btn.classList.remove("is-copied");
        label.textContent = t("contact.copy");
      }, 2200);
    } else {
      showToast(t("toast.copyFail"));
    }
  });

  return {
    reset() {
      window.clearTimeout(timer);
      btn.classList.remove("is-copied");
      label.textContent = t("contact.copy");
    },
  };
}

/* ---------- Figma-style selection box: drag the wordmark, scale from handles ---------- */
export function initWordmarkInteract({ isReduced, isLite }) {
  const wrap = document.getElementById("wordmarkWrap");
  const box = document.getElementById("figmaBox");
  if (!wrap || !box) return { reset() {} };

  const state = { x: 0, y: 0, s: 1 };
  let mode = null;      // "drag" | "resize" | null
  let start = null;
  let spring = null;

  function apply() {
    wrap.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0) scale(${state.s.toFixed(4)})`;
  }
  function reset(animated) {
    wrap.classList.remove("is-dragging");
    if (spring) { spring.kill(); spring = null; }
    if (!animated || isReduced()) {
      state.x = 0; state.y = 0; state.s = 1;
      wrap.style.transform = "";
      return;
    }
    spring = gsap.to(state, {
      x: 0, y: 0, s: 1, duration: 0.95, ease: "elastic.out(1, 0.42)",
      onUpdate: apply,
      onComplete: () => { wrap.style.transform = ""; spring = null; },
    });
  }

  function allowed() {
    return !isLite() && !isReduced();
  }

  wrap.addEventListener("pointerdown", (e) => {
    if (!allowed()) return;
    if (e.button != null && e.button !== 0) return;
    const handle = e.target.closest(".figma-handle");
    if (spring) { spring.kill(); spring = null; }
    const base = wrap.getBoundingClientRect();
    // Re-base the box centre so switching from spring/scale stays continuous.
    mode = handle ? "resize" : "drag";
    start = {
      px: e.clientX, py: e.clientY,
      x: state.x, y: state.y, s: state.s,
      w: box.offsetWidth || base.width, h: box.offsetHeight || base.height,
      pointerId: e.pointerId,
      handle: handle ? handle.dataset.handle : null,
    };
    wrap.classList.add("is-dragging");
    try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    e.preventDefault();
  });

  wrap.addEventListener("pointermove", (e) => {
    if (!mode || !start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    if (mode === "drag") {
      state.x = start.x + dx;
      state.y = start.y + dy;
    } else {
      // Scale relative to the pointer travel projected on the box diagonal.
      const h = start.handle || "se";
      const sx = h.includes("e") ? 1 : h.includes("w") ? -1 : 0;
      const sy = h.includes("s") ? 1 : h.includes("n") ? -1 : 0;
      const proj = (dx * sx / Math.max(1, start.w * 0.5) + dy * sy / Math.max(1, start.h * 0.5)) / (Math.abs(sx) + Math.abs(sy) || 1);
      const nextS = Math.min(1.7, Math.max(0.55, start.s * (1 + proj)));
      state.s = nextS;
      state.x = start.x;
      state.y = start.y;
    }
    apply();
  }, { passive: true });

  function end(e) {
    if (!mode || !start || (e && e.pointerId !== start.pointerId)) return;
    mode = null; start = null;
    try { wrap.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
    reset(true);
  }
  wrap.addEventListener("pointerup", end);
  wrap.addEventListener("pointercancel", end);
  wrap.addEventListener("lostpointercapture", () => { if (mode) { mode = null; start = null; reset(true); } });

  // Double-click snaps it back immediately.
  wrap.addEventListener("dblclick", (e) => {
    if (!allowed()) return;
    e.preventDefault();
    reset(true);
  });

  return { reset: () => reset(false) };
}

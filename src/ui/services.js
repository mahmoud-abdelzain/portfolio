import gsap from "gsap";

/* Services: 4 full slides + four interactive, clearly-labelled simulated demos. */
export function initServices({ t, isReduced, onStep }) {
  const stage = document.getElementById("svcStage");
  const slides = Array.from(stage.querySelectorAll(".svc-slide"));
  const dots = Array.from(document.querySelectorAll("#svcDots .svc-dot"));
  const prevBtn = document.getElementById("svcPrev");
  const nextBtn = document.getElementById("svcNext");
  const countEl = document.getElementById("svcCount");
  const total = slides.length;
  let index = 0;

  /* ---------- Slides ---------- */
  function show(i, dir = 1) {
    const nextIndex = ((i % total) + total) % total;
    if (nextIndex === index && slides[index].classList.contains("is-active")) return;
    index = nextIndex;
    if (onStep) onStep(index);
    slides.forEach((s, k) => {
      s.hidden = k !== index;
      s.classList.toggle("is-active", k === index);
    });
    dots.forEach((d, k) => {
      d.classList.toggle("is-active", k === index);
      if (k === index) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current");
    });
    countEl.innerHTML = `<bdi dir="ltr">0${index + 1} / 0${total}</bdi>`;
    const slide = slides[index];
    if (!isReduced()) {
      const rtl = document.documentElement.dir === "rtl";
      gsap.killTweensOf(slides);
      gsap.fromTo(slide, { opacity: 0, x: 36 * dir * (rtl ? -1 : 1) }, { opacity: 1, x: 0, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" });
    }
  }
  const next = () => show(index + 1, 1);
  const prev = () => show(index - 1, -1);

  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);
  dots.forEach((d, k) => d.addEventListener("click", () => show(k, k >= index ? 1 : -1)));

  stage.addEventListener("keydown", (e) => {
    if (e.target.closest("button, a")) return;
    const rtl = document.documentElement.dir === "rtl";
    if (e.key === "ArrowRight") { e.preventDefault(); rtl ? prev() : next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); rtl ? next() : prev(); }
    else if (e.key === "Home") { e.preventDefault(); show(0, -1); }
    else if (e.key === "End") { e.preventDefault(); show(total - 1, 1); }
  });

  /* Swipe on touch / pen */
  let swipe = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    if (e.target.closest("button, a")) return;
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  stage.addEventListener("pointerup", (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const rtl = document.documentElement.dir === "rtl";
      if (dx < 0) rtl ? prev() : next();
      else rtl ? next() : prev();
    }
  });
  stage.addEventListener("pointercancel", () => { swipe = null; });

  /* ---------- Demo helpers ---------- */
  function makeRunner() {
    const timers = new Set();
    const tweens = new Set();
    return {
      clear() {
        timers.forEach((id) => clearTimeout(id));
        timers.clear();
        tweens.forEach((tw) => tw.kill());
        tweens.clear();
      },
      /* Fires immediately under reduced motion so every demo still reaches its final state. */
      step(ms, fn) {
        if (isReduced()) { fn(); return; }
        const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
        timers.add(id);
      },
      tween(obj, vars) {
        if (isReduced()) { obj.v = vars.v; if (vars.onUpdate) vars.onUpdate(); return null; }
        const tw = gsap.to(obj, { ...vars, onComplete: undefined });
        tweens.add(tw);
        return tw;
      },
    };
  }
  const fmtInt = (n) => Math.round(n).toLocaleString("en-US");

  /* ---------- Demo 1: API request flow ---------- */
  const d1 = {
    nodes: Array.from(document.querySelectorAll("#apiFlow .flow-node")),
    lines: Array.from(document.querySelectorAll("#apiFlow .flow-line")),
    btn: document.querySelector('[data-demo-run="1"]'),
    status: document.getElementById("demo1Status"),
    runner: makeRunner(),
    running: false,
    runs: 0,
    run() {
      if (this.running) return;
      this.running = true;
      this.btn.disabled = true;
      this.runner.clear();
      this.nodes.forEach((n) => n.classList.remove("is-on"));
      this.lines.forEach((l) => l.classList.remove("is-on"));
      this.status.textContent = "…";
      const ok = this.runs % 2 === 0;
      this.runs++;
      const N = this.nodes, L = this.lines, R = this.runner;
      R.step(60, () => N[0].classList.add("is-on"));
      R.step(420, () => { L[0].classList.add("is-on"); N[1].classList.add("is-on"); });
      if (ok) R.step(800, () => { L[1].classList.add("is-on"); N[2].classList.add("is-on"); });
      R.step(ok ? 1220 : 880, () => {
        this.status.textContent = t(ok ? "svc.d1.s201" : "svc.d1.s401");
        this.running = false;
        this.btn.disabled = false;
      });
    },
    reset() {
      this.runner.clear();
      this.running = false; this.runs = 0;
      this.nodes.forEach((n) => n.classList.remove("is-on"));
      this.lines.forEach((l) => l.classList.remove("is-on"));
      this.status.textContent = t("svc.d1.idle");
      this.btn.disabled = false;
    },
  };
  d1.btn.addEventListener("click", () => d1.run());

  /* ---------- Demo 2: schema graph hover ---------- */
  const d2 = {
    nodes: Array.from(document.querySelectorAll("#schemaGraph .schema-node")),
    edges: Array.from(document.querySelectorAll("#schemaGraph .schema-edge")),
    status: document.getElementById("demo2Status"),
    rels: {
      users: { nodes: ["users", "orders"], edges: ["users"], text: "users 1 — ∞ orders" },
      orders: { nodes: ["users", "orders", "items"], edges: ["users", "items"], text: "users 1 — ∞ orders 1 — ∞ order_items" },
      items: { nodes: ["orders", "items"], edges: ["items"], text: "orders 1 — ∞ order_items" },
    },
    set(key) {
      const rel = this.rels[key];
      if (!rel) return;
      this.nodes.forEach((n) => {
        const on = rel.nodes.includes(n.dataset.node);
        n.classList.toggle("is-on", on);
        n.classList.toggle("is-dim", !on);
      });
      this.edges.forEach((e) => e.classList.toggle("is-on", rel.edges.includes(e.dataset.rel)));
      this.status.innerHTML = `<bdi dir="ltr">${rel.text}</bdi>`;
    },
    reset() { this.set("users"); },
  };
  d2.nodes.forEach((n) => {
    const key = n.dataset.node;
    n.addEventListener("pointerenter", () => d2.set(key));
    n.addEventListener("pointerleave", () => d2.set("users"));
    n.addEventListener("focus", () => d2.set(key));
    n.addEventListener("blur", () => d2.set("users"));
  });

  /* ---------- Demo 3: ETL validate / transform / load ---------- */
  const d3 = {
    steps: Array.from(document.querySelectorAll("#etlFlow .etl-step")),
    rows: document.getElementById("etlRows"),
    loaded: document.getElementById("etlLoaded"),
    rejected: document.getElementById("etlRejected"),
    btn: document.querySelector('[data-demo-run="3"]'),
    status: document.getElementById("demo3Status"),
    runner: makeRunner(),
    running: false,
    run() {
      if (this.running) return;
      this.running = true;
      this.btn.disabled = true;
      this.runner.clear();
      this.steps.forEach((s) => s.classList.remove("is-on"));
      this.status.textContent = "";
      const counters = { rows: { v: 0 }, loaded: { v: 0 }, rejected: { v: 0 } };
      const paint = () => {
        this.rows.textContent = fmtInt(counters.rows.v);
        this.loaded.textContent = fmtInt(counters.loaded.v);
        this.rejected.textContent = fmtInt(counters.rejected.v);
      };
      paint();
      const R = this.runner;
      R.step(40, () => {
        this.steps[0].classList.add("is-on");
        R.tween(counters.rows, { v: 12480, duration: 0.9, ease: "power1.out", onUpdate: paint });
      });
      R.step(1000, () => {
        this.steps[1].classList.add("is-on");
        R.tween(counters.loaded, { v: 12391, duration: 0.8, ease: "power1.out", onUpdate: paint });
        R.tween(counters.rejected, { v: 89, duration: 0.35, ease: "power1.out", onUpdate: paint });
      });
      R.step(1860, () => {
        this.steps[2].classList.add("is-on");
        paint();
        this.status.textContent = t("svc.d3.done");
        this.running = false;
        this.btn.disabled = false;
      });
    },
    reset() {
      this.runner.clear();
      this.running = false;
      this.steps.forEach((s) => s.classList.remove("is-on"));
      this.rows.textContent = "0"; this.loaded.textContent = "0"; this.rejected.textContent = "0";
      this.status.textContent = "";
      this.btn.disabled = false;
    },
  };
  d3.btn.addEventListener("click", () => d3.run());

  /* ---------- Demo 4: pipeline build / test / package / deploy ---------- */
  const d4 = {
    steps: Array.from(document.querySelectorAll("#pipeFlow .pipe-step")),
    btn: document.getElementById("pipeRun"),
    status: document.getElementById("demo4Status"),
    runner: makeRunner(),
    running: false,
    reset() {
      this.runner.clear();
      this.running = false;
      this.steps.forEach((s) => {
        s.classList.remove("is-running", "is-done");
        s.querySelector(".pipe-state").textContent = t("svc.d4.idle");
      });
      this.status.textContent = "";
      this.btn.disabled = false;
      this.btn.textContent = t("svc.d4.run");
    },
    run() {
      if (this.running) return;
      this.running = true;
      this.btn.disabled = true;
      this.runner.clear();
      this.steps.forEach((s) => {
        s.classList.remove("is-running", "is-done");
        s.querySelector(".pipe-state").textContent = t("svc.d4.idle");
      });
      this.btn.textContent = t("svc.d4.again");
      this.status.textContent = t("svc.d4.running");
      const R = this.runner;
      const steps = this.steps;
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const state = step.querySelector(".pipe-state");
        const delay = i * 520;
        R.step(delay + 40, () => {
          step.classList.add("is-running");
          state.textContent = t("svc.d4.running");
        });
        R.step(delay + 430, () => {
          step.classList.remove("is-running");
          step.classList.add("is-done");
          state.textContent = "✓";
        });
      }
      R.step(steps.length * 520 + 130, () => {
        this.status.textContent = t("svc.d4.done");
        this.running = false;
        this.btn.disabled = false;
      });
    },
  };
  d4.btn.addEventListener("click", () => d4.run());

  function reset() {
    d1.reset(); d2.reset(); d3.reset(); d4.reset();
  }

  d2.reset();

  return { show, next, prev, reset };
}

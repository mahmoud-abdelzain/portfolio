import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { config } from "./config.js";
import en from "./i18n/en.js";
import ar from "./i18n/ar.js";
import { signatureSVG } from "./signature.js";
import { initProjects } from "./ui/project.js";
import { initServices } from "./ui/services.js";
import { initAccordion, initCopy, initWordmarkInteract } from "./ui/widgets.js";
import { initSfx } from "./ui/sfx.js";
import { initCursor } from "./ui/cursor.js";

gsap.registerPlugin(ScrollTrigger);

/* ==========================================================================
   STATE + SMALL HELPERS
   ========================================================================== */
const root = document.documentElement;
const DICTS = { en, ar };
const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

let lang = root.lang === "ar" ? "ar" : "en";
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || root.classList.contains("reduced");
const t = (key) => {
  const dict = DICTS[lang] || DICTS.en;
  return dict[key] != null ? dict[key] : DICTS.en[key] != null ? DICTS.en[key] : key;
};
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* [[text]] becomes an isolated LTR <bdi>; everything else is escaped. */
const fmt = (str) => escapeHtml(str).replace(/\[\[(.+?)\]\]/g, '<bdi dir="ltr">$1</bdi>');
const fmtAttr = (str) => String(str).replace(/\[\[(.+?)\]\]/g, "$1");

const anchors = {
  blobAnchor: null,
  portraitSlot: $(".portrait-slot"),
  contactSpace: $("#contactSpace"),
};
const lockState = { count: 0 };
let menuOpen = false;
let lite = false;
let forcedLite = false;
let userLiteSaved = false;
let tier = "high";
let stageTier = null;
let stage = null;
let stageLoading = false;

let lenis = null;
let heroST = null;
let aboutST = null;
const fxList = [];
let aboutProgress = 0;
let currentStation = -1;
let dissolve = null;
let servicesUi = null;
let copyUi = null;
let projectsUi = null;
let wordmarkUi = null;
let sfx = null;
let cursorUi = null;
const menuBtn = $("#menuBtn");
const mobileMenu = $("#mobileMenu");

/* ==========================================================================
   I18N
   ========================================================================== */
function setMeta(attr, name, content) {
  const el = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (el) el.setAttribute("content", content);
}

function applyI18n(next) {
  lang = next;
  const dict = DICTS[lang] || DICTS.en;
  const tr = (key) => (dict[key] != null ? dict[key] : DICTS.en[key] != null ? DICTS.en[key] : key);

  $$("[data-i18n], [data-i18n-html]").forEach((el) => {
    const key = el.dataset.i18n || el.dataset.i18nHtml;
    if (!key) return;
    const nextHtml = fmt(tr(key));
    if (el.innerHTML !== nextHtml) el.innerHTML = nextHtml;
  });
  $$("[data-i18n-attr]").forEach((el) => {
    el.dataset.i18nAttr.split(";").forEach((pair) => {
      const idx = pair.indexOf(":");
      if (idx < 0) return;
      const attr = pair.slice(0, idx).trim();
      const key = pair.slice(idx + 1).trim();
      if (attr && key) el.setAttribute(attr, fmtAttr(tr(key)));
    });
  });

  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = tr("meta.title");
  setMeta("name", "description", tr("meta.description"));
  setMeta("property", "og:title", tr("meta.title"));
  setMeta("property", "og:description", tr("meta.description"));
  setMeta("property", "og:locale", lang === "ar" ? "ar_EG" : "en_US");
  setMeta("name", "twitter:title", tr("meta.title"));
  setMeta("name", "twitter:description", tr("meta.description"));

  const footerName = $("#footerName");
  if (footerName) footerName.textContent = config.name[lang] || config.name.en;

  buildWordmark(lang);
  requestAnimationFrame(fitWordmark);
  syncStation(currentStation < 0 ? 0 : currentStation, false);
  updateSoundButtons();
  if (menuOpen) menuBtn.setAttribute("aria-label", tr("nav.menuClose"));
}

/* ==========================================================================
   CONFIG-DRIVEN LINKS + ASSETS
   ========================================================================== */
function applyConfigLinks() {
  $$("[data-config-link]").forEach((el) => {
    const key = el.dataset.configLink;
    if (key === "github" || key === "linkedin") el.href = config.links[key];
    else if (key === "email") el.href = `mailto:${config.email}`;
    else if (key === "cv") el.href = config.assets.cv;
    else if (key.startsWith("repo:")) {
      const repo = config.repos[key.slice(5)];
      if (repo) el.href = repo;
    }
  });
  const mono = $("#brandMono");
  if (mono) mono.textContent = config.monogram;
  const email = $("#contactEmail");
  if (email) {
    email.href = `mailto:${config.email}`;
    email.textContent = config.email;
  }
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());
}

let cvAvailable = true;
async function probeCv() {
  try {
    const res = await fetch(config.assets.cv, { method: "HEAD", cache: "no-store" });
    cvAvailable = res.ok;
  } catch (e) { cvAvailable = true; }
  $$('[data-config-link="cv"]').forEach((a) => {
    if (cvAvailable) return;
    a.addEventListener("click", (e) => {
      e.preventDefault();
      showToast(t("toast.cvMissing"));
    });
  });
}

function probeMedia() {
  $$(".media-slot[data-media]").forEach((slot) => {
    const img = slot.querySelector("img[data-asset]");
    if (!img) return;
    img.addEventListener("load", () => { if (img.naturalWidth > 0) slot.classList.add("has-media"); });
    img.addEventListener("error", () => slot.classList.remove("has-media"));
    img.src = img.dataset.asset;
  });
}

const toastEl = $("#toast");
let toastTimer = 0;
function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add("is-on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("is-on"), 2600);
}

/* ==========================================================================
   WORDMARK (built from config; the letter O is the blob anchor in English)
   ========================================================================== */
const wordmarkEl = $("#heroTitle");

function buildWordmark(l) {
  if (!wordmarkEl) return;
  const name = (config.name[l] || config.name.en).trim();
  let html = "";

  if (l === "ar") {
    const words = name.split(/\s+/);
    const first = words.shift() || "";
    const rest = words.join(" ");
    html += `<span class="wm-line wm-line--ar"><span class="wm-char wm-char--ar">${escapeHtml(first)}</span><span class="blob-anchor" id="blobAnchor" aria-hidden="true"></span></span>`;
    if (rest) html += `<span class="wm-line wm-line--ar2"><span class="wm-char wm-char--ar">${escapeHtml(rest)}</span></span>`;
  } else {
    const words = name.toUpperCase().split(/\s+/);
    const first = words[0] || "";
    const second = words.slice(1).join(" ");
    let blobDone = false;
    const letters = (word) => {
      let out = "";
      for (const ch of word) {
        if (ch === " ") { out += `<span class="wm-char wm-char--space" aria-hidden="true">&nbsp;</span>`; continue; }
        if (!blobDone && ch === "O") {
          blobDone = true;
          out += `<span class="wm-char wm-char--o" id="blobAnchor" aria-hidden="true">O</span>`;
        } else {
          out += `<span class="wm-char" aria-hidden="true">${escapeHtml(ch)}</span>`;
        }
      }
      return out;
    };
    let line1 = letters(first);
    if (!blobDone) line1 += `<span class="blob-anchor" id="blobAnchor" aria-hidden="true"></span>`;
    html += `<span class="wm-line wm-line--1">${line1}</span>`;
    if (second) html += `<span class="wm-line wm-line--2">${letters(second)}</span>`;
  }

  wordmarkEl.innerHTML = html;
  wordmarkEl.classList.add("is-built");
  anchors.blobAnchor = $("#blobAnchor") || wordmarkEl.querySelector(".blob-anchor");
}

/* Scale the wordmark so the longest line always fits the hero column. */
function fitWordmark() {
  if (!wordmarkEl) return;
  const stageEl = wordmarkEl.closest(".hero-stage");
  if (!stageEl) return;
  const lines = $$(".wm-line", wordmarkEl);
  if (!lines.length) return;
  wordmarkEl.style.setProperty("--wm-fit", "1");
  wordmarkEl.style.width = "max-content";
  let natural = 0;
  for (const line of lines) natural = Math.max(natural, line.getBoundingClientRect().width);
  wordmarkEl.style.width = "";
  const avail = stageEl.clientWidth;
  if (!avail || !natural) return;
  const pad = window.innerWidth > 640 ? 30 : 18;
  const fit = Math.min(1, Math.max(0.3, (avail - pad) / natural));
  wordmarkEl.style.setProperty("--wm-fit", fit.toFixed(4));
}

/* ==========================================================================
   SIGNATURES
   ========================================================================== */
function injectSignatures() {
  const svg = signatureSVG();
  const introSig = $("#introSig");
  const heroSig = $("#heroSig");
  if (introSig) introSig.innerHTML = svg;
  if (heroSig) heroSig.innerHTML = svg;
}
function prepStroke(paths) {
  paths.forEach((p) => {
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = `${len}`;
  });
}
function drawStrokes(paths, vars) {
  gsap.to(paths, { strokeDashoffset: 0, ...vars });
}

/* ==========================================================================
   SCROLL LOCK + SCROLLING
   ========================================================================== */
function applyLock() {
  const locked = lockState.count > 0;
  if (lenis) { if (locked) lenis.stop(); else lenis.start(); }
  root.style.overflow = locked ? "hidden" : "";
}
function lockScroll(on) {
  lockState.count = Math.max(0, lockState.count + (on ? 1 : -1));
  applyLock();
}
function scrollToY(y, opts = {}) {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const target = Math.max(0, Math.min(max, y));
  if (lenis) {
    lenis.scrollTo(target, {
      immediate: !!opts.immediate,
      duration: opts.duration != null ? opts.duration : 0.9,
      force: true,
    });
  } else {
    window.scrollTo(0, target);
  }
}

/* ==========================================================================
   STAGE (lazy-loaded WebGL) + TIERS
   ========================================================================== */
function readSavedLite() {
  try { return localStorage.getItem("portfolio-lite") === "1"; } catch (e) { return false; }
}
function saveLite(on) {
  try { localStorage.setItem("portfolio-lite", on ? "1" : "0"); } catch (e) { /* storage may be blocked */ }
}

function detectTier() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const w = window.innerWidth;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (coarse || mobileUA || w < 700) return cores >= 6 && mem >= 4 ? "medium" : "low";
  if (w < 1100) return cores >= 4 ? "medium" : "low";
  if (cores >= 8 && mem >= 8) return "high";
  if (cores >= 4) return "medium";
  return "low";
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_lose_context");
    if (ext) ext.loseContext();
    return true;
  } catch (e) { return false; }
}

function measureFrames(n) {
  return new Promise((resolve) => {
    let count = 0, last = 0, total = 0;
    const tick = (now) => {
      if (!last) { last = now; requestAnimationFrame(tick); return; }
      total += now - last;
      last = now;
      count++;
      if (count >= n) { resolve(total / count); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function updateLiteButtons() {
  $$("[data-lite-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", lite ? "true" : "false");
    btn.disabled = forcedLite;
  });
}

function updateSoundButtons() {
  const on = sfx ? sfx.isEnabled() : false;
  $$("[data-sound-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.classList.toggle("is-on", on);
    const label = btn.querySelector("[data-sound-label]");
    if (label) label.textContent = t(on ? "nav.soundOn" : "nav.soundOff");
  });
}

function readTokens() {
  const cs = getComputedStyle(root);
  return {
    ink: cs.getPropertyValue("--ink").trim(),
    accent: cs.getPropertyValue("--accent").trim(),
    text: cs.getPropertyValue("--text").trim(),
    muted: cs.getPropertyValue("--muted").trim(),
  };
}

function handleContextLost() {
  root.classList.add("gl-lost");
  updateScrollUI();
}
function handleContextRestored() {
  root.classList.remove("gl-lost");
  if (!stage) return;
  anchors.blobAnchor = $("#blobAnchor") || anchors.blobAnchor;
  stage.refresh();
  stage.setContactText(config.contactText[lang] || config.contactText.en, config.displayFont[lang] || config.displayFont.en);
  updateActiveScene(true);
}

function disposeStage() {
  if (!stage) return;
  try { stage.setActive(null); stage.dispose(); } catch (e) { /* already gone */ }
  stage = null;
  root.classList.remove("gl-ready");
}

async function initStage() {
  if (stage || stageLoading || lite) return;
  stageLoading = true;
  try {
    if (!stageTier) {
      stageTier = tier;
      /* Frame probe: if the very first frames are slow, step the top tier down once. */
      if (tier === "high") {
        const avg = await measureFrames(12);
        if (avg > 30) stageTier = "medium";
      }
    }
    const { createStage } = await import("./scenes/stage.js");
    if (lite || stage) return;
    anchors.blobAnchor = $("#blobAnchor") || anchors.blobAnchor;
    stage = createStage($("#webgl"), {
      tier: stageTier,
      tokens: readTokens(),
      config,
      anchors,
      onContextLost: handleContextLost,
      onContextRestored: handleContextRestored,
    });
    root.classList.add("gl-ready");
    root.classList.remove("gl-lost");
    await stage.setContactText(config.contactText[lang] || config.contactText.en, config.displayFont[lang] || config.displayFont.en);
    updateActiveScene(true);
  } catch (err) {
    console.warn("WebGL stage could not start; switching to Lite mode.", err);
    forcedLite = true;
    lite = true;
    root.classList.add("lite");
    updateLiteButtons();
    applyScrollFx();
  } finally {
    stageLoading = false;
  }
}

let stageScheduled = false;
function scheduleStage() {
  if (lite || stageScheduled) return;
  stageScheduled = true;
  /* Defer heavy WebGL + shader compilation until the visitor first interacts
     so initial load stays instant (0ms TBT) on both mobile and desktop. */
  const opts = { once: true, passive: true };
  const fire = () => {
    window.removeEventListener("pointermove", fire, opts);
    window.removeEventListener("pointerdown", fire, opts);
    window.removeEventListener("scroll", fire, opts);
    window.removeEventListener("touchstart", fire, opts);
    window.removeEventListener("keydown", fire, opts);
    if (!lite) initStage();
  };
  window.addEventListener("pointermove", fire, opts);
  window.addEventListener("pointerdown", fire, opts);
  window.addEventListener("scroll", fire, opts);
  window.addEventListener("touchstart", fire, opts);
  window.addEventListener("keydown", fire, opts);
}

async function setLite(on, persist = true) {
  if (forcedLite && !on) return;
  if (lite === on) return;
  lite = on;
  root.classList.toggle("lite", lite);
  if (persist) { userLiteSaved = lite; saveLite(lite); }
  updateLiteButtons();
  if (lite) {
    disposeStage();
    if (dissolve) { dissolve.dispose(); dissolve = null; }
    applyScrollFx();
    ScrollTrigger.refresh();
  } else {
    await initStage();
    applyScrollFx();
    ScrollTrigger.refresh();
  }
  updateScrollUI();
  if (cursorUi) cursorUi.refresh();
}

/* ==========================================================================
   HERO ENTRANCE + INTRO
   ========================================================================== */
const heroItems = $$("[data-hero-item]");
let entranceStarted = false;

function startEntrance() {
  if (entranceStarted) return;
  entranceStarted = true;
  if (!reduced && !lite && window.innerWidth >= 768) {
    gsap.to(heroItems, {
      opacity: 1, y: 0,
      duration: 0.9,
      ease: "power3.out",
      stagger: 0.08,
      clearProps: "opacity,transform",
    });
    const paths = $$("#heroSig .sig-stroke");
    if (paths.length) drawStrokes(paths, { duration: 1.1, ease: "power2.inOut", stagger: 0.25, delay: 0.35 });
  }
  scheduleStage();
}

function runIntro() {
  const introEl = $("#intro");
  const active = root.classList.contains("intro") && !reduced && !lite;
  if (!active) {
    root.classList.remove("intro");
    startEntrance();
    return;
  }
  const paths = $$("#introSig .sig-stroke");
  prepStroke(paths);
  const tl = gsap.timeline({
    onComplete: () => {
      root.classList.remove("intro");
      gsap.set(introEl, { clearProps: "opacity,display" });
      try { sessionStorage.setItem("portfolio-intro-seen", "1"); } catch (e) { /* ignore */ }
    },
  });
  tl.fromTo("#introSig", { scale: 0.94, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "power3.out" }, 0);
  tl.to(paths, { strokeDashoffset: 0, duration: 0.42, stagger: 0.1, ease: "power2.inOut" }, 0.04);
  tl.add(() => startEntrance(), 0.65);
  tl.to(introEl, { opacity: 0, duration: 0.35, ease: "power2.inOut" }, 0.72);
  tl.set(introEl, { display: "none" }, 1.07);
  /* Hard safety net: the portfolio never stays hidden behind the intro. */
  window.setTimeout(() => {
    if (root.classList.contains("intro")) {
      root.classList.remove("intro");
      gsap.set(introEl, { clearProps: "opacity,display" });
      startEntrance();
    }
  }, 2600);
}

/* ==========================================================================
   ABOUT STATIONS + JOURNEY TIMELINE
   ========================================================================== */
function stationFor(p) {
  return p < 0.36 ? 0 : p < 0.68 ? 1 : 2;
}

function syncStation(index, animate = true) {
  let idx = index;
  if (idx == null || idx < 0) idx = 0;
  const changed = idx !== currentStation;
  currentStation = idx;
  const n = idx + 1;
  const idxEl = $("#stationIndex");
  if (idxEl) idxEl.textContent = `0${n}`;
  const nameEl = $("#stationName");
  if (nameEl) nameEl.textContent = t(`about.station${n}`);
  const textEl = $("#stationText");
  if (textEl) textEl.innerHTML = fmt(t(`about.stationText${n}`));
  $$(".journey-btn").forEach((btn, k) => {
    btn.classList.toggle("is-active", k === idx);
    if (k === idx) btn.setAttribute("aria-current", "step"); else btn.removeAttribute("aria-current");
  });
  const count = $("#journeyCount");
  if (count) count.innerHTML = `<bdi dir="ltr">0${n} / 03</bdi>`;
  const card = $("#stationCard");
  if (card && animate && changed && !reduced && !lite) {
    gsap.fromTo(card, { y: 8, opacity: 0.35 }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out", overwrite: "auto", clearProps: "transform,opacity" });
  }
}

function setAboutProgress(p) {
  const clamped = Math.min(1, Math.max(0, p));
  aboutProgress = clamped;
  const jf = $("#journeyFill");
  if (jf) jf.style.setProperty("--j", (0.08 + clamped * 0.92).toFixed(3));
  syncStation(stationFor(clamped), true);
}

$$(".journey-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const idx = Number(btn.dataset.station) || 0;
    /* Fractions picked so every station lands with the ribbon and the timeline both on screen. */
    const frac = [0.16, 0.47, 0.70][idx];
    syncStation(idx, true);
    const jf = $("#journeyFill");
    if (jf) jf.style.setProperty("--j", (0.08 + frac * 0.92).toFixed(3));
    const aboutEl = $("#about");
    if (!aboutEl) return;
    let targetY;
    if (aboutST && !lite && !reduced) {
      targetY = aboutST.start + (aboutST.end - aboutST.start) * frac;
    } else {
      const top = aboutEl.getBoundingClientRect().top + window.scrollY;
      targetY = top + frac * Math.max(0, aboutEl.offsetHeight - window.innerHeight * 0.6);
    }
    scrollToY(targetY, { duration: reduced ? 0 : 1.0 });
  });
});

/* ==========================================================================
   SCROLL FX (hero pin + scrub, about scrub, sheet parallax, contact dissolve)
   ========================================================================== */
function applyHeroP(p) {
  if (stage) stage.setHeroProgress(p);
  const inner = $(".hero-inner");
  if (!inner) return;
  if (p <= 0.001) {
    inner.style.opacity = "";
    inner.style.transform = "";
  } else {
    inner.style.opacity = String(1 - Math.min(1, p * 1.25));
    inner.style.transform = `translate3d(0, ${(-p * 46).toFixed(1)}px, 0)`;
  }
}

async function playDissolve() {
  if (lite || reduced) return;
  try {
    if (!dissolve) {
      const mod = await import("./scenes/dissolve.js");
      if (lite || reduced) return;
      dissolve = mod.createDissolve($("#dissolve"), readTokens(), reduced);
    }
    dissolve.play(700);
  } catch (e) { /* the dissolve is decoration; ignore */ }
}

function killFx() {
  fxList.forEach((entry) => {
    try {
      if (entry && entry.scrollTrigger) entry.scrollTrigger.kill();
      if (entry && typeof entry.kill === "function") entry.kill();
    } catch (e) { /* ignore */ }
  });
  fxList.length = 0;
  heroST = null;
  aboutST = null;
  const inner = $(".hero-inner");
  if (inner) { inner.style.opacity = ""; inner.style.transform = ""; }
  const sheetEl = $("#expSheet");
  if (sheetEl) gsap.set(sheetEl, { clearProps: "transform" });
}

function applyScrollFx() {
  killFx();
  if (lite || reduced) {
    if (stage) { stage.setHeroProgress(0); stage.setAboutProgress(0); }
    setAboutProgress(0);
    return;
  }

  /* 1. Hero: pinned, scrubbed fade + blob sinks as the user scrolls. */
  const pinHero = window.innerWidth >= 768;
  const heroState = { p: 0 };
  const heroTween = gsap.to(heroState, {
    p: 1, ease: "none",
    onUpdate: () => applyHeroP(heroState.p),
    scrollTrigger: {
      trigger: ".hero",
      start: "top top",
      end: pinHero ? "+=72%" : "bottom top",
      pin: pinHero,
      pinSpacing: pinHero,
      scrub: 0.45,
      invalidateOnRefresh: true,
      onRefresh: () => applyHeroP(heroState.p),
    },
  });
  heroST = heroTween.scrollTrigger || null;
  fxList.push(heroTween);

  /* 2. About: camera travels the ribbon as the section scrolls. */
  const aboutState = { p: 0 };
  const aboutTween = gsap.to(aboutState, {
    p: 1, ease: "none",
    onUpdate: () => {
      if (stage) stage.setAboutProgress(aboutState.p);
      setAboutProgress(aboutState.p);
    },
    scrollTrigger: {
      trigger: "#about",
      start: "top 78%",
      end: "bottom 42%",
      scrub: 0.5,
      invalidateOnRefresh: true,
    },
  });
  aboutST = aboutTween.scrollTrigger || null;
  fxList.push(aboutTween);

  /* 3. Experience sheet rises with a parallax offset, then tucks under Contact. */
  const sheetTween = gsap.fromTo("#expSheet", { yPercent: 9 }, {
    yPercent: 0, ease: "none",
    scrollTrigger: { trigger: ".experience", start: "top bottom", end: "top 28%", scrub: true },
  });
  fxList.push(sheetTween);

  const tuckTween = gsap.to("#expSheet", {
    scale: 0.96, opacity: 0.78, ease: "none",
    scrollTrigger: { trigger: "#contact", start: "top bottom", end: "top 35%", scrub: true },
  });
  fxList.push(tuckTween);

  /* 4. Contact: one-shot grain/dither dissolve on arrival. */
  const dissolveST = ScrollTrigger.create({
    trigger: "#contact", start: "top 58%", once: true, onEnter: () => playDissolve(),
  });
  fxList.push(dissolveST);
}

/* ==========================================================================
   NAVIGATION (header, menu, scroll progress, active scene)
   ========================================================================== */
const header = $("#siteHeader");
const scrollBar = $("#scrollBar");
const navLinks = $$(".nav-desktop a");
const sectionEls = ["home", "projects", "about", "services", "experience", "contact"]
  .map((id) => document.getElementById(id))
  .filter(Boolean);

function updateScrollUI() {
  const y = window.scrollY || window.pageYOffset || 0;
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  const p = docH > 0 ? Math.min(1, Math.max(0, y / docH)) : 0;
  if (scrollBar) scrollBar.style.transform = `scaleX(${p.toFixed(4)})`;
  if (header) header.classList.toggle("is-scrolled", y > 24);

  const probe = window.innerHeight * 0.42;
  let current = "home";
  for (const s of sectionEls) {
    const r = s.getBoundingClientRect();
    if (r.top <= probe && r.bottom > probe) current = s.id;
  }
  if (docH - y < 4) {
    const contact = document.getElementById("contact");
    if (contact && contact.getBoundingClientRect().top < window.innerHeight) current = "contact";
  }
  navLinks.forEach((a) => {
    const on = a.getAttribute("href") === `#${current}`;
    a.classList.toggle("is-current", on);
    if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  });
  updateActiveScene();
}

let scrollTicking = false;
function onScroll() {
  if (scrollTicking) return;
  scrollTicking = true;
  requestAnimationFrame(() => { scrollTicking = false; updateScrollUI(); });
}

function updateActiveScene(force = false) {
  if (!stage) return;
  const h = window.innerHeight;
  const probe = h * 0.5;
  const covers = (sel) => {
    const el = $(sel);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top <= probe && r.bottom >= probe;
  };
  let active = null;
  if (covers(".hero")) active = "hero";
  else if (covers("#about")) active = "about";
  else if (covers("#contact")) active = "contact";
  else {
    const c = $("#contact");
    if (c) {
      const r = c.getBoundingClientRect();
      if (r.top < h && r.bottom > h * 0.35) active = "contact";
    }
  }
  if (force || active !== stage.getActive()) stage.setActive(active);
}

/* ---------- Mobile menu ---------- */
function focusableIn(scope) {
  return $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', scope)
    .filter((el) => el.offsetParent !== null);
}
function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  mobileMenu.hidden = false;
  menuBtn.setAttribute("aria-expanded", "true");
  menuBtn.setAttribute("aria-label", t("nav.menuClose"));
  lockScroll(true);
  if (!reduced) {
    gsap.fromTo(".mobile-nav a, .mobile-menu-foot > *", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: "power3.out", clearProps: "opacity,transform" });
  }
  const list = focusableIn(mobileMenu);
  (list[0] || menuBtn).focus({ preventScroll: true });
}
function closeMenu(returnFocus = true) {
  if (!menuOpen) return;
  menuOpen = false;
  mobileMenu.hidden = true;
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.setAttribute("aria-label", t("nav.menuOpen"));
  lockScroll(false);
  if (returnFocus) menuBtn.focus({ preventScroll: true });
}

/* ---------- Section travel (wipe transition, well under 1.2s) ---------- */
const wipeEl = $("#wipe");
let traveling = false;

function documentYFor(id) {
  if (id === "home") return 0;
  const el = document.getElementById(id);
  if (!el) return null;
  return el.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
}

function navigateTo(hash) {
  const id = String(hash || "").replace(/^#/, "");
  const y = documentYFor(id);
  if (y == null) return;
  const setHash = (targetId) => {
    try { history.replaceState(null, "", `#${targetId}`); } catch (e) { /* file:// etc. */ }
  };
  const finish = () => {
    scrollToY(y, { duration: reduced ? 0 : 0.9 });
    setHash(id);
  };
  if (reduced || lite || !wipeEl) { finish(); return; }
  if (traveling) return;
  traveling = true;
  const tl = gsap.timeline({ onComplete: () => { traveling = false; } });
  tl.set(wipeEl, { insetInlineStart: "0", insetInlineEnd: "auto", width: "0%", opacity: 1 });
  tl.to(wipeEl, { width: "100%", duration: 0.34, ease: "power2.inOut" });
  tl.add(() => {
    scrollToY(y, { immediate: true });
    setHash(id);
    ScrollTrigger.update();
    gsap.set(wipeEl, { insetInlineStart: "auto", insetInlineEnd: "0", width: "100%" });
  });
  tl.to(wipeEl, { width: "0%", duration: 0.36, ease: "power2.inOut" });
  tl.set(wipeEl, { opacity: 0, insetInlineStart: "0", insetInlineEnd: "auto", width: "0%" });
}

/* ==========================================================================
   LANGUAGE TOGGLE
   ========================================================================== */
async function onLangToggle() {
  const nextLang = lang === "en" ? "ar" : "en";
  const y = window.scrollY || window.pageYOffset || 0;
  if (menuOpen) closeMenu(false);
  if (projectsUi && projectsUi.isOpen()) projectsUi.close();
  try { localStorage.setItem("portfolio-lang", nextLang); } catch (e) { /* ignore */ }
  try {
    const url = new URL(location.href);
    if (url.searchParams.has("lang")) {
      url.searchParams.set("lang", nextLang);
      history.replaceState(null, "", url);
    }
  } catch (e) { /* ignore */ }

  applyI18n(nextLang);
  if (projectsUi) projectsUi.layout(); // the 3D offsets depend on direction, so recompute them after the swap
  if (servicesUi) servicesUi.reset();
  if (copyUi) copyUi.reset();

  /* Instant swap: keep the reader at the same scroll position. */
  void document.body.offsetHeight;
  window.scrollTo(0, y);
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  ScrollTrigger.refresh();
  if (aboutST) {
    setAboutProgress(aboutST.progress);
    if (stage) stage.setAboutProgress(aboutST.progress);
  }
  if (stage) {
    anchors.blobAnchor = $("#blobAnchor") || anchors.blobAnchor;
    stage.refresh();
    stage.setContactText(config.contactText[lang] || config.contactText.en, config.displayFont[lang] || config.displayFont.en);
    updateActiveScene(true);
  }
  updateScrollUI();
  requestAnimationFrame(fitWordmark);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { fitWordmark(); if (stage) stage.refresh(); });
  }
  if (cursorUi) cursorUi.refresh();
}

/* ==========================================================================
   REVEALS
   ========================================================================== */
function initReveals() {
  const els = $$("[data-reveal]");
  if (!els.length) return;
  if (reduced || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -7% 0px", threshold: 0.08 });
  els.forEach((el) => io.observe(el));
}

/* ==========================================================================
   BOOT
   ========================================================================== */
function boot() {
  injectSignatures();
  applyConfigLinks();
  probeMedia();
  /* Defer CV existence check until first user interaction so /assets/cv.pdf
     never appears on the PageSpeed network dependency tree. */
  const deferCv = () => {
    probeCv();
    ["pointerdown", "touchstart", "scroll", "keydown"].forEach((ev) => {
      window.removeEventListener(ev, deferCv);
    });
  };
  ["pointerdown", "touchstart", "scroll", "keydown"].forEach((ev) => {
    window.addEventListener(ev, deferCv, { once: true, passive: true });
  });

  tier = detectTier();
  const webglOk = hasWebGL();
  userLiteSaved = readSavedLite();
  forcedLite = reduced || !webglOk || tier === "low";
  lite = forcedLite ? true : userLiteSaved;
  root.classList.toggle("lite", lite);
  root.classList.remove("gl-ready");
  updateLiteButtons();

  if (!reduced) {
    /* Smooth scrolling for non-reduced users; the fallback keeps plain native scroll. */
    try {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: false });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } catch (e) { lenis = null; }
  }

  sfx = initSfx();
  cursorUi = initCursor({ isReduced: () => reduced, isLite: () => lite });
  applyI18n(lang);

  const mobileView = window.innerWidth < 768;
  if (!reduced && !lite && !mobileView) {
    gsap.set(heroItems, { opacity: 0, y: 26 });
    prepStroke($$("#heroSig .sig-stroke"));
  }

  projectsUi = initProjects({
    isReduced: () => reduced,
    lock: lockScroll,
    onStep: () => sfx.tick(),
    onOpen: () => sfx.click(),
  });
  servicesUi = initServices({
    t,
    isReduced: () => reduced,
    onStep: () => sfx.tick(),
  });
  copyUi = initCopy({ t, showToast, email: config.email });
  wordmarkUi = initWordmarkInteract({ isReduced: () => reduced, isLite: () => lite });
  initAccordion();
  initReveals();

  applyScrollFx();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      fitWordmark();
      if (menuOpen && window.innerWidth > 900) closeMenu(false);
    }, 120);
  });

  window.addEventListener("load", () => {
    requestAnimationFrame(() => {
      fitWordmark();
      ScrollTrigger.refresh();
      updateScrollUI();
    });
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      requestAnimationFrame(() => { fitWordmark(); ScrollTrigger.refresh(); });
    });
  }

  /* Events */
  const langBtn = $("#langToggle");
  if (langBtn) langBtn.addEventListener("click", () => { sfx.click(); onLangToggle(); });

  $$("[data-lite-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => { if (!forcedLite) { sfx.click(); setLite(!lite); } });
  });

  $$("[data-sound-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.toggle();
      updateSoundButtons();
    });
  });

  $$(".journey-btn, .acc-btn, [data-copy]").forEach((btn) => {
    btn.addEventListener("click", () => sfx.click());
  });

  $$("a[data-nav]").forEach((a) => {
    a.addEventListener("click", (e) => {
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("#")) return;
      e.preventDefault();
      sfx.click();
      if (menuOpen) closeMenu(false);
      navigateTo(href);
    });
  });

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener("click", () => { sfx.click(); menuOpen ? closeMenu(true) : openMenu(); });
    document.addEventListener("keydown", (e) => {
      if (!menuOpen) return;
      if (e.key === "Escape") { e.preventDefault(); closeMenu(true); return; }
      if (e.key !== "Tab") return;
      const list = focusableIn(mobileMenu).concat(menuBtn);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !list.includes(active)) { e.preventDefault(); last.focus(); }
      } else if (active === last || !list.includes(active)) {
        e.preventDefault(); first.focus();
      }
    });
  }

  /* Pointer → WebGL pointer (normalised, smoothed inside the stage). */
  window.addEventListener("pointermove", (e) => {
    if (!stage) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -((e.clientY / window.innerHeight) * 2 - 1);
    let contactHover = false;
    if (anchors.contactSpace) {
      const r = anchors.contactSpace.getBoundingClientRect();
      contactHover = e.clientX >= r.left - 24 && e.clientX <= r.right + 24 && e.clientY >= r.top - 24 && e.clientY <= r.bottom + 24;
    }
    stage.setPointer(nx, ny, contactHover);
  }, { passive: true });
  window.addEventListener("pointerleave", () => { if (stage) stage.setPointer(0, 0, false); });

  /* Update scroll UI once at start, then handle deep links. */
  updateScrollUI();
  if (location.hash && location.hash.length > 1) {
    const id = location.hash.slice(1);
    const jump = () => {
      const y = documentYFor(id);
      if (y != null) { scrollToY(y, { immediate: true }); ScrollTrigger.update(); updateScrollUI(); }
    };
    window.setTimeout(jump, 80);
    window.addEventListener("load", () => window.setTimeout(jump, 60), { once: true });
  }

  runIntro();
}

boot();

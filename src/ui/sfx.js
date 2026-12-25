/* Minimal procedural UI micro-SFX using Web Audio API (zero external audio files).
   Defaults to OFF and persists preference in localStorage. */

const KEY = "portfolio-sound";

export function initSfx() {
  let enabled = false;
  let ctx = null;

  try {
    enabled = localStorage.getItem(KEY) === "1";
  } catch (e) {
    enabled = false;
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function playTone(freq, endFreq, duration, volume, type = "sine") {
    if (!enabled) return;
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function click() {
    playTone(520, 260, 0.06, 0.035, "triangle");
  }

  function tick() {
    playTone(760, 620, 0.035, 0.018, "sine");
  }

  function chime() {
    playTone(440, 660, 0.14, 0.03, "sine");
  }

  function syncButtons() {
    document.querySelectorAll("[data-sound-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.classList.toggle("is-on", enabled);
    });
  }

  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem(KEY, enabled ? "1" : "0"); } catch (e) { /* ignore */ }
    syncButtons();
    if (enabled) chime();
    return enabled;
  }

  syncButtons();

  return {
    isEnabled: () => enabled,
    toggle,
    click,
    tick,
    chime,
    syncButtons,
  };
}

/* Grain / dither dissolve overlay (2D canvas, ~700ms). Used when arriving at Contact. */
export function createDissolve(canvas, tokens, reduced) {
  const ctx = canvas.getContext("2d");
  let raf = 0;
  let running = false;

  function hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex).trim());
    if (!m) return [10, 10, 11];
    return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  }
  const ink = hexToRgb(tokens.ink);
  const accent = hexToRgb(tokens.accent);

  function play(duration = 700) {
    if (reduced) return;
    if (running) cancelAnimationFrame(raf);
    const cell = 6;
    const w = Math.max(1, Math.ceil(window.innerWidth / cell));
    const h = Math.max(1, Math.ceil(window.innerHeight / cell));
    canvas.width = w;
    canvas.height = h;
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const block = 2;
    const start = performance.now();
    running = true;

    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const density = 1 - Math.abs(t * 2 - 1); // 0 -> 1 -> 0
      data.fill(0);
      for (let by = 0; by < h; by += block) {
        for (let bx = 0; bx < w; bx += block) {
          if (Math.random() > density * 0.96) continue;
          const isAccent = Math.random() < 0.05;
          const c = isAccent ? accent : ink;
          for (let y = by; y < Math.min(h, by + block); y++) {
            for (let x = bx; x < Math.min(w, bx + block); x++) {
              const i = (y * w + x) * 4;
              data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      if (t < 1) {
        raf = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        running = false;
      }
    };
    raf = requestAnimationFrame(frame);
  }

  function dispose() {
    if (running) cancelAnimationFrame(raf);
    running = false;
  }

  return { play, dispose };
}

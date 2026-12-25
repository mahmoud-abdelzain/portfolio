import * as THREE from "three";

const FOV = 35;
const BUST_DIST = 6;

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Procedural particle bust used while assets/portrait.jpg is missing. */
function proceduralBust(count) {
  const rnd = mulberry(11);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const head = rnd() < 0.54;
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const r = Math.cbrt(rnd());
    const s = Math.sqrt(1 - u * u);
    let x, y, z;
    if (head) {
      x = 0.3 * r * s * Math.cos(th);
      y = 0.17 + 0.4 * r * u;
      z = 0.28 * r * s * Math.sin(th);
    } else {
      x = 0.52 * r * s * Math.cos(th);
      y = -0.36 + 0.26 * r * u;
      z = 0.24 * r * s * Math.sin(th);
    }
    arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
  }
  return arr;
}

export function createAbout(tier, tokens, config) {
  const group = new THREE.Group();
  const accent = new THREE.Color(tokens.accent);
  const textColor = new THREE.Color(tokens.text);

  /* ---------- Glowing lime ribbon: TubeGeometry on a CatmullRomCurve3 ---------- */
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.7, -1.15, 0.4),
    new THREE.Vector3(-2.3, 1.3, -0.8),
    new THREE.Vector3(-0.5, -0.45, 0.6),
    new THREE.Vector3(0.9, 1.5, -0.6),
    new THREE.Vector3(2.35, -0.5, 0.4),
    new THREE.Vector3(3.7, 1.05, -0.9),
  ], false, "catmullrom", 0.5);
  const tubeGeo = new THREE.TubeGeometry(curve, 220, 0.028, 8, false);
  const tubeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: accent.clone() },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uProgress;
      void main() {
        float pulse = 0.74 + 0.26 * sin(vUv.x * 95.0 - uTime * 3.2);
        float head = smoothstep(uProgress - 0.06, uProgress, vUv.x) * 0.9;
        vec3 col = uColor * (pulse + head * 1.4) + vec3(0.22, 0.26, 0.12) * head;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const ribbon = new THREE.Mesh(tubeGeo, tubeMat);
  ribbon.frustumCulled = false;
  group.add(ribbon);

  /* Outer additive glow shell (bloom-like aura without breaking canvas alpha transparency). */
  const glowGeo = new THREE.TubeGeometry(curve, 220, 0.088, 8, false);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: accent.clone() },
      uProgress: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uProgress;
      void main() {
        float core = pow(abs(dot(vNormal, vViewDir)), 1.8);
        float pulse = 0.65 + 0.35 * sin(vUv.x * 95.0 - uTime * 3.2);
        float head = smoothstep(uProgress - 0.08, uProgress, vUv.x) * 0.7;
        float alpha = core * (0.28 * pulse + 0.25 * head);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const ribbonGlow = new THREE.Mesh(glowGeo, glowMat);
  ribbonGlow.frustumCulled = false;
  group.add(ribbonGlow);

  /* Soft radial sprite texture shared by station dots and the particle portrait. */
  const spriteCanvas = document.createElement("canvas");
  spriteCanvas.width = spriteCanvas.height = 32;
  const spCtx = spriteCanvas.getContext("2d");
  const spGrad = spCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  spGrad.addColorStop(0, "rgba(255,255,255,1)");
  spGrad.addColorStop(0.5, "rgba(255,255,255,0.65)");
  spGrad.addColorStop(1, "rgba(255,255,255,0)");
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 32, 32);
  const dotTex = new THREE.CanvasTexture(spriteCanvas);

  /* ---------- Stations: orbit rings + drifting dots ---------- */
  const stationTs = [0.14, 0.5, 0.86];
  const ringGeo = new THREE.TorusGeometry(1, 0.012, 6, 72);
  const stations = stationTs.map((t, idx) => {
    const g = new THREE.Group();
    curve.getPointAt(t, g.position);
    const rings = [];
    const radii = [0.34, 0.48, 0.64];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: accent.clone(), transparent: true, opacity: 0.3, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.scale.setScalar(radii[i]);
      ring.rotation.set(1.15 + i * 0.35, 0.3 + i * 0.5, idx * 0.7 + i * 0.4);
      g.add(ring);
      rings.push(ring);
    }
    const dotCount = tier === "low" ? 14 : 26;
    const dotPos = new Float32Array(dotCount * 3);
    const rnd = mulberry(31 + idx * 17);
    for (let i = 0; i < dotCount; i++) {
      const r = 0.42 + rnd() * 0.42;
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(rnd() * 2 - 1);
      dotPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      dotPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.75;
      dotPos[i * 3 + 2] = r * Math.cos(ph) * 0.8;
    }
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.BufferAttribute(dotPos, 3));
    const dotMat = new THREE.PointsMaterial({ color: accent.clone(), map: dotTex, size: 0.055, sizeAttenuation: true, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending });
    const dots = new THREE.Points(dotGeo, dotMat);
    g.add(dots);
    group.add(g);
    return { g, rings, dots, dotGeo, dotMat };
  });

  /* ---------- Particle portrait (procedural bust, or sampled from portrait.jpg) ---------- */
  const bust = new THREE.Group();
  const bustMat = new THREE.PointsMaterial({
    color: textColor.clone(), map: dotTex, size: 0.022, sizeAttenuation: true,
    transparent: true, opacity: 0.72, depthWrite: false,
  });
  let bustGeo = new THREE.BufferGeometry();
  const bustCount = tier === "high" ? 4200 : tier === "medium" ? 2600 : 1300;
  bustGeo.setAttribute("position", new THREE.BufferAttribute(proceduralBust(bustCount), 3));
  const bustPoints = new THREE.Points(bustGeo, bustMat);
  bustPoints.frustumCulled = false;
  bust.add(bustPoints);
  bust.visible = false;

  let portraitLoaded = false;
  function loadPortrait(url) {
    if (!url || portraitLoaded) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const W = 200, H = 250;
        const c = document.createElement("canvas");
        c.width = W; c.height = H;
        const g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(img, 0, 0, W, H);
        const data = g.getImageData(0, 0, W, H).data;
        const cornerLum = (cx, cy) => {
          const ci = (cy * W + cx) * 4;
          return (data[ci] * 0.299 + data[ci + 1] * 0.587 + data[ci + 2] * 0.114) / 255;
        };
        const darkBg = (cornerLum(2, 2) + cornerLum(W - 3, 2) + cornerLum(2, H - 3) + cornerLum(W - 3, H - 3)) / 4 < 0.35;
        const max = tier === "high" ? 42000 : tier === "medium" ? 24000 : 12000;
        const pts = [];
        for (let step = 1; step <= 3; step++) {
          pts.length = 0;
          for (let y = 0; y < H; y += step) {
            for (let x = 0; x < W; x += step) {
              const i = (y * W + x) * 4;
              const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
              const keep = darkBg ? (data[i + 3] > 60 && lum > 0.08) : (data[i + 3] > 60 && lum < 0.92);
              if (keep) pts.push(x, y, lum);
            }
          }
          if (pts.length / 3 <= max) break;
        }
        const n = Math.min(max, pts.length / 3);
        const pos = new Float32Array(n * 3);
        const col = new Float32Array(n * 3);
        const base = new THREE.Color(tokens.muted);
        const hi = new THREE.Color(tokens.text);
        const tmp = new THREE.Color();
        for (let k = 0; k < n; k++) {
          const x = pts[k * 3], y = pts[k * 3 + 1], lum = pts[k * 3 + 2];
          pos[k * 3] = (x / W - 0.5) * 1.0;
          pos[k * 3 + 1] = -(y / H - 0.5) * 1.25;
          pos[k * 3 + 2] = (lum - 0.5) * 0.12;
          if (darkBg && lum > 0.62) {
            tmp.copy(hi).lerp(accent, Math.min(0.65, (lum - 0.62) * 1.8));
          } else {
            tmp.copy(base).lerp(hi, Math.min(1, lum * 1.25));
          }
          col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
        bustPoints.geometry = geo;
        bustGeo.dispose();
        bustGeo = geo;
        bustMat.vertexColors = true;
        bustMat.color.set(0xffffff);
        bustMat.size = darkBg ? 0.022 : 0.015;
        bustMat.opacity = 0.94;
        bustMat.needsUpdate = true;
        portraitLoaded = true;
      } catch (e) { /* keep the procedural bust */ }
    };
    img.src = url;
  }

  /* ---------- Camera travel along the ribbon ---------- */
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  function applyCamera(camera, progress) {
    const t = THREE.MathUtils.clamp(0.02 + progress * 0.84, 0, 1);
    curve.getPointAt(t, camPos);
    camera.position.set(camPos.x, camPos.y + 0.35, camPos.z + 4.2);
    const t2 = Math.min(1, t + 0.14);
    curve.getPointAt(t2, camLook);
    camera.up.set(0, 1, 0);
    camera.lookAt(camLook);
  }

  /* Keep the particle portrait glued to the DOM slot in camera space. */
  function placeBust(rect, vw, vh, camera) {
    if (!rect || rect.width <= 0) return;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * BUST_DIST;
    const halfW = halfH * camera.aspect;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    bust.position.set(((cx / vw) * 2 - 1) * halfW, -((cy / vh) * 2 - 1) * halfH, -BUST_DIST);
    const worldW = (rect.width / vw) * 2 * halfW;
    bust.scale.setScalar(worldW * 0.92);
  }

  let lastActive = -1;
  function update(dt, t, pointer, progress) {
    tubeMat.uniforms.uTime.value = t;
    tubeMat.uniforms.uProgress.value = progress;
    glowMat.uniforms.uTime.value = t;
    glowMat.uniforms.uProgress.value = progress;
    const eased = THREE.MathUtils.smoothstep(progress, 0.0, 0.86);
    const total = tubeGeo.index.count;
    const drawCount = Math.max(6, Math.floor(total * Math.max(0.02, eased)));
    tubeGeo.setDrawRange(0, drawCount);
    glowGeo.setDrawRange(0, drawCount);

    const activeIndex = progress < 0.36 ? 0 : progress < 0.68 ? 1 : 2;
    lastActive = activeIndex;
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      const on = i === activeIndex;
      const target = on ? 1.06 + Math.sin(t * 1.7) * 0.035 : 0.88;
      const cur = s.g.scale.x;
      s.g.scale.setScalar(cur + (target - cur) * Math.min(1, dt * 4));
      for (let r = 0; r < s.rings.length; r++) {
        const ring = s.rings[r];
        ring.rotation.z += dt * (0.16 + r * 0.1) * (r % 2 ? -1 : 1);
        ring.rotation.y += dt * 0.08;
        ring.material.opacity = (on ? 0.5 : 0.2) * (0.78 + 0.22 * Math.sin(t * 2 + i + r));
      }
      s.dots.rotation.y += dt * (on ? 0.22 : 0.08);
      s.dots.rotation.x = Math.sin(t * 0.3 + i) * 0.2;
      s.dotMat.opacity = on ? 0.9 : 0.4;
    }

    bust.rotation.y = pointer.x * 0.38 + Math.sin(t * 0.3) * 0.12;
    bust.rotation.x = -pointer.y * 0.16;
  }

  function setVisible(v) {
    group.visible = v;
    bust.visible = v;
  }

  function dispose() {
    tubeGeo.dispose(); tubeMat.dispose(); glowGeo.dispose(); glowMat.dispose(); ringGeo.dispose();
    for (const s of stations) {
      for (const r of s.rings) r.material.dispose();
      s.dotGeo.dispose(); s.dotMat.dispose();
    }
    bustGeo.dispose(); bustMat.dispose(); dotTex.dispose();
  }

  return { group, bust, loadPortrait, applyCamera, placeBust, update, setVisible, dispose, getActive: () => lastActive };
}

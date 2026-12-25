import * as THREE from "three";

const FOV = 35;
const CAM_Z = 10;
const CW = 1600;
const CH = 560;

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createContact(tier, tokens) {
  const group = new THREE.Group();
  group.visible = false;
  const targetCount = tier === "high" ? 34000 : tier === "medium" ? 20000 : 11000;

  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector3(999, 999, 0) },
    uRadius: { value: 0.9 },
    uSwirl: { value: 0 },
    uSize: { value: 2.2 },
    uColor: { value: new THREE.Color(tokens.muted) },
    uAccent: { value: new THREE.Color(tokens.accent) },
    uOpacity: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */`
      attribute vec3 aRand;
      uniform float uTime;
      uniform vec3 uMouse;
      uniform float uRadius;
      uniform float uSwirl;
      uniform float uSize;
      varying float vGlow;
      void main() {
        vec3 p = position;
        float d = distance(p.xy, uMouse.xy);
        float infl = smoothstep(uRadius, 0.0, d) * uSwirl;
        vec2 rel = p.xy - uMouse.xy;
        vec2 dir = normalize(rel + vec2(1e-4));
        float ang = infl * 1.7;
        float ca = cos(ang), sa = sin(ang);
        vec2 rot = vec2(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca) + uMouse.xy;
        vec2 swirled = rot + dir * (0.22 + 0.5 * infl) + vec2(-dir.y, dir.x) * (0.55 * infl);
        p.xy = mix(p.xy, swirled, infl);
        p.xy += vec2(sin(uTime * 0.6 + aRand.x * 6.283), cos(uTime * 0.5 + aRand.y * 6.283)) * 0.011;
        p.z += aRand.z * infl * 0.9;
        vGlow = infl;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (1.0 + infl * 1.15) * (10.0 / max(1.0, -mv.z));
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uOpacity;
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.08, d);
        vec3 baseCol = mix(uColor, uAccent, clamp(vGlow * 1.15, 0.0, 1.0));
        vec3 col = baseCol * (0.95 + vGlow * 0.85);
        gl_FragColor = vec4(col, a * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = CW; sampleCanvas.height = CH;
  const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });

  let geometry = null;
  let points = null;
  let raw = null;          // canvas-space offsets from the text centre
  let count = 0;
  let scale = 0.001;
  let viewW = 6.3, viewH = 6.3;
  let opacity = 0;
  let swirl = 0;
  let active = false;
  let built = false;

  function sample(text, font) {
    sctx.clearRect(0, 0, CW, CH);
    let size = 330;
    sctx.font = `${font.weight} ${size}px ${font.family}`;
    const width = sctx.measureText(text).width || 1;
    if (width > CW * 0.9) {
      size = Math.floor(size * (CW * 0.9) / width);
      sctx.font = `${font.weight} ${size}px ${font.family}`;
    }
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillStyle = "#ffffff";
    sctx.fillText(text, CW / 2, CH / 2 + size * 0.04);
    const data = sctx.getImageData(0, 0, CW, CH).data;
    const cand = [];
    for (let y = 0; y < CH; y += 2) {
      for (let x = 0; x < CW; x += 2) {
        if (data[(y * CW + x) * 4 + 3] > 128) cand.push(x, y);
      }
    }
    const total = cand.length / 2;
    const n = Math.min(targetCount, total);
    const rnd = mulberry(97);
    const pos = new Float32Array(n * 3);
    const rndAttr = new Float32Array(n * 3);
    raw = new Float32Array(n * 3);
    const stride = total / n;
    for (let i = 0; i < n; i++) {
      const j = Math.min(total - 1, Math.floor(i * stride + rnd() * stride));
      const x = cand[j * 2] - CW / 2;
      const y = -(cand[j * 2 + 1] - CH / 2);
      raw[i * 3] = x; raw[i * 3 + 1] = y; raw[i * 3 + 2] = (rnd() - 0.5) * 0.03;
      rndAttr[i * 3] = rnd(); rndAttr[i * 3 + 1] = rnd(); rndAttr[i * 3 + 2] = rnd();
    }
    count = n;
    if (geometry) geometry.dispose();
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aRand", new THREE.BufferAttribute(rndAttr, 3));
    if (points) {
      points.geometry = geometry;
    } else {
      points = new THREE.Points(geometry, material);
      points.frustumCulled = false;
      group.add(points);
    }
    built = true;
  }

  /* Recompute world scale + positions for the reserved DOM space. */
  function applyAnchor(rect, vw, vh) {
    if (!built || !rect || rect.width <= 0) return;
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
    viewW = viewH * (vw / vh);
    const worldW = (rect.width / vw) * viewW;
    const worldH = (rect.height / vh) * viewH;
    scale = Math.min(worldW / CW, worldH / CH) * 0.98;
    const pos = geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      pos[i * 3] = raw[i * 3] * scale;
      pos[i * 3 + 1] = raw[i * 3 + 1] * scale;
      pos[i * 3 + 2] = raw[i * 3 + 2];
    }
    geometry.attributes.position.needsUpdate = true;
    const dpr = Math.min(window.devicePixelRatio || 1, tier === "high" ? 1.75 : tier === "medium" ? 1.25 : 1);
    uniforms.uSize.value = (tier === "high" ? 1.75 : 2.0) * dpr * THREE.MathUtils.clamp(rect.width / 900, 0.72, 1.1);
    uniforms.uRadius.value = Math.max(0.32, CW * scale * 0.085);
    const desired = THREE.MathUtils.clamp(Math.round(rect.width * rect.height * 0.42), 6000, targetCount);
    geometry.setDrawRange(0, Math.min(count, desired));
    place(rect, vw, vh);
  }

  /* Cheap per-frame placement: keeps the text glued to its DOM space while scrolling. */
  function place(rect, vw, vh) {
    if (!rect || rect.width <= 0) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    group.position.x = ((cx / vw) * 2 - 1) * viewW / 2;
    group.position.y = -((cy / vh) * 2 - 1) * viewH / 2;
  }

  function update(dt, t, pointerLocal, pointerActive) {
    uniforms.uTime.value = t;
    active = pointerActive;
    swirl += ((active ? 1 : 0) - swirl) * Math.min(1, dt * 3.2);
    uniforms.uSwirl.value = swirl;
    if (pointerLocal) {
      uniforms.uMouse.value.x += (pointerLocal.x - uniforms.uMouse.value.x) * Math.min(1, dt * 10);
      uniforms.uMouse.value.y += (pointerLocal.y - uniforms.uMouse.value.y) * Math.min(1, dt * 10);
    }
    const target = group.visible ? 0.94 : 0;
    opacity += (target - opacity) * Math.min(1, dt * 4.5);
    uniforms.uOpacity.value = opacity;
  }

  function setActive(on) {
    group.visible = on;
    if (!on) { opacity = 0; swirl = 0; uniforms.uOpacity.value = 0; }
  }

  async function setText(text, font) {
    try {
      if (document.fonts && document.fonts.load) {
        await document.fonts.load(`${font.weight} 330px ${font.family}`, text);
      }
    } catch (e) { /* fall back to whatever font is ready */ }
    sample(text, font);
  }

  function dispose() {
    if (geometry) geometry.dispose();
    material.dispose();
  }

  return { group, setText, applyAnchor, place, update, setActive, dispose, isBuilt: () => built };
}

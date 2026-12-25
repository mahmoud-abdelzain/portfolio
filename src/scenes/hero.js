import * as THREE from "three";

const FOV = 35;
const CAM_Z = 10;
const TILE_FRACTIONS = [
  [0.085, 0.2], [0.915, 0.17], [0.94, 0.44], [0.06, 0.5],
  [0.07, 0.8], [0.93, 0.76], [0.2, 0.92], [0.8, 0.92],
];

/* Abstract backend glyphs drawn procedurally on 2D canvases (no brand logos). */
function drawGlyph(kind, accent) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = accent;
  g.fillStyle = accent;
  g.lineWidth = 11;
  g.lineCap = "round";
  g.lineJoin = "round";

  if (kind === "db") {
    g.beginPath(); g.ellipse(128, 72, 62, 24, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(66, 72); g.lineTo(66, 128); g.ellipse(128, 128, 62, 24, 0, Math.PI, 0, true); g.stroke();
    g.beginPath(); g.moveTo(66, 128); g.lineTo(66, 184); g.ellipse(128, 184, 62, 24, 0, Math.PI, 0, true); g.stroke();
    g.beginPath(); g.moveTo(190, 72); g.lineTo(190, 184); g.stroke();
  } else if (kind === "server") {
    for (let i = 0; i < 3; i++) {
      const y = 52 + i * 56;
      g.strokeRect(52, y, 152, 40);
      g.beginPath(); g.arc(76, y + 20, 6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(104, y + 20); g.lineTo(180, y + 20); g.stroke();
    }
  } else if (kind === "braces") {
    g.font = '700 120px ui-monospace, "Cascadia Code", Consolas, monospace';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("{ }", 128, 134);
  } else if (kind === "terminal") {
    g.font = '700 112px ui-monospace, "Cascadia Code", Consolas, monospace';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(">_", 128, 134);
  } else if (kind === "container") {
    g.beginPath();
    g.moveTo(128, 44); g.lineTo(196, 82); g.lineTo(196, 166); g.lineTo(128, 204);
    g.lineTo(60, 166); g.lineTo(60, 82); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(60, 82); g.lineTo(128, 120); g.lineTo(196, 82); g.stroke();
    g.beginPath(); g.moveTo(128, 120); g.lineTo(128, 204); g.stroke();
  } else if (kind === "queue") {
    for (let i = 0; i < 3; i++) {
      const x = 54 + i * 52;
      g.beginPath(); g.moveTo(x, 84); g.lineTo(x + 36, 128); g.lineTo(x, 172); g.stroke();
    }
  } else if (kind === "lock") {
    g.strokeRect(70, 116, 116, 92);
    g.beginPath(); g.arc(128, 116, 40, Math.PI, 0); g.stroke();
    g.beginPath(); g.arc(128, 158, 12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(128, 168); g.lineTo(128, 188); g.stroke();
  } else if (kind === "git") {
    g.beginPath(); g.arc(88, 70, 17, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(88, 186, 17, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(172, 120, 17, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(88, 88); g.lineTo(88, 168); g.stroke();
    g.beginPath(); g.moveTo(88, 120); g.quadraticCurveTo(88, 120, 154, 120); g.stroke();
  }
  return c;
}

export function createHero(tier, tokens, config) {
  const group = new THREE.Group();
  const accent = tokens.accent;
  const textColor = tokens.text;

  /* ---------- Liquid-metal blob (GPU vertex wobble, replaces the letter O in English) ---------- */
  const detail = tier === "high" ? 4 : tier === "medium" ? 3 : 2;
  const blobGeo = new THREE.IcosahedronGeometry(1, detail);
  const blobUniforms = { uTime: { value: 0 }, uAmp: { value: 0.115 } };
  const blobMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(textColor),
    metalness: 1,
    roughness: 0.14,
    envMapIntensity: 1.75,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    transparent: true,
    opacity: 1,
  });
  blobMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = blobUniforms.uTime;
    shader.uniforms.uAmp = blobUniforms.uAmp;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */`
        #include <common>
        uniform float uTime;
        uniform float uAmp;
        float blobWobble(vec3 p, float t) {
          return (
            sin(p.x * 1.6 + t * 0.9) * sin(p.y * 1.9 - t * 0.7) * sin(p.z * 1.4 + t * 0.5) +
            0.5 * sin((p.x + p.y) * 2.3 + t * 1.3) * sin((p.y - p.z) * 2.1 - t * 0.6) +
            0.35 * sin((p.z + p.x) * 2.9 - t * 1.1)
          );
        }
        vec3 displaceBlob(vec3 p, float t) {
          return p * (1.0 + uAmp * blobWobble(p, t));
        }
        `
      )
      .replace(
        "#include <beginnormal_vertex>",
        /* glsl */`
        #include <beginnormal_vertex>
        vec3 bDir = normalize(position);
        vec3 bRef = abs(bDir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 bT1 = normalize(cross(bRef, bDir));
        vec3 bT2 = normalize(cross(bDir, bT1));
        float bEps = 0.025;
        vec3 bp0 = displaceBlob(position, uTime);
        vec3 bp1 = displaceBlob(normalize(position + bT1 * bEps), uTime);
        vec3 bp2 = displaceBlob(normalize(position + bT2 * bEps), uTime);
        objectNormal = normalize(cross(bp1 - bp0, bp2 - bp0));
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */`
        #include <begin_vertex>
        transformed = displaceBlob(position, uTime);
        `
      );
  };
  const blob = new THREE.Mesh(blobGeo, blobMat);
  blob.position.z = 0.2;
  group.add(blob);

  /* Subtle Fresnel halo around the liquid-metal blob for sharper dark-bg separation. */
  const haloGeo = new THREE.SphereGeometry(1.18, 28, 20);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(accent) },
      uOpacity: { value: 0.42 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: /* glsl */`
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(clamp(1.0 + dot(vNormal, vViewDir), 0.0, 1.0), 3.0);
        gl_FragColor = vec4(uColor, rim * uOpacity);
      }
    `,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.z = 0.15;
  group.add(halo);

  /* Dynamic lime rim light that follows the cursor for live metallic highlights. */
  const cursorLight = new THREE.PointLight(new THREE.Color(accent), 3.2, 18, 1.4);
  cursorLight.position.set(1.5, 1.0, 3.8);
  group.add(cursorLight);

  /* Ambient floating micro-dust particles for depth. */
  const dustCount = tier === "high" ? 150 : tier === "medium" ? 85 : 42;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    dustPos[i * 3] = (Math.sin(i * 12.9898 + a) * 0.5 + 0.0) * 11.0;
    dustPos[i * 3 + 1] = (Math.cos(i * 78.233 - a) * 0.5 + 0.0) * 6.5;
    dustPos[i * 3 + 2] = -5.5 + (i / dustCount) * 6.5;
    dustSeed[i] = i * 0.73;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dotCanvas = document.createElement("canvas");
  dotCanvas.width = dotCanvas.height = 32;
  const dctx = dotCanvas.getContext("2d");
  const grad = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  dctx.fillStyle = grad;
  dctx.fillRect(0, 0, 32, 32);
  const dustTex = new THREE.CanvasTexture(dotCanvas);
  const dustMat = new THREE.PointsMaterial({
    color: new THREE.Color(accent),
    map: dustTex,
    size: 0.095,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  /* ---------- Wireframe sphere with dots, follows the cursor slowly ---------- */
  const sphereGroup = new THREE.Group();
  const sphereGeo = new THREE.IcosahedronGeometry(1, tier === "high" ? 3 : 2);
  const wireGeo = new THREE.WireframeGeometry(sphereGeo);
  const wireMat = new THREE.LineBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.16, depthWrite: false });
  const wire = new THREE.LineSegments(wireGeo, wireMat);
  const dotMat = new THREE.PointsMaterial({ color: new THREE.Color(accent), size: 0.055, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false });
  const dots = new THREE.Points(sphereGeo, dotMat);
  sphereGroup.add(wire, dots);
  sphereGroup.position.z = -3.6;
  group.add(sphereGroup);

  /* ---------- Glassy tech tiles ---------- */
  const tileCount = tier === "high" ? 8 : tier === "medium" ? 6 : 4;
  const tileGeo = new THREE.BoxGeometry(1, 1, 0.1);
  const glyphGeo = new THREE.PlaneGeometry(0.66, 0.66);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(textColor),
    metalness: 0.3,
    roughness: 0.12,
    transparent: true,
    opacity: 0.26,
    envMapIntensity: 1.4,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    depthWrite: false,
  });
  const tiles = [];
  for (let i = 0; i < tileCount; i++) {
    const glyphCanvas = drawGlyph(config.heroGlyphs[i % config.heroGlyphs.length], accent);
    const tex = new THREE.CanvasTexture(glyphCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const glyphMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false });
    const tile = new THREE.Group();
    const box = new THREE.Mesh(tileGeo, glassMat);
    const glyph = new THREE.Mesh(glyphGeo, glyphMat);
    glyph.position.z = 0.056;
    tile.add(box, glyph);
    const [fx, fy] = TILE_FRACTIONS[i];
    tile.userData = { fx, fy, phase: i * 1.37 + 0.4, zoff: -0.9 + (i % 3) * 0.45, baseX: 0, baseY: 0, baseScale: 0.5, glyphMat, tex };
    group.add(tile);
    tiles.push(tile);
  }

  let viewW = 6.3, viewH = 6.3, vw = 1280, vh = 800;

  function layout(w, h, rtl) {
    vw = w; vh = h;
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
    viewW = viewH * (w / h);
    const ppw = viewH / h;
    const sizePx = THREE.MathUtils.clamp(Math.min(w, h) * 0.105, 36, 88);
    for (const tile of tiles) {
      const u = tile.userData;
      const fx = rtl ? 1 - u.fx : u.fx;
      const px = THREE.MathUtils.clamp(fx * w, sizePx * 0.62, w - sizePx * 0.62);
      const py = THREE.MathUtils.clamp(u.fy * h, sizePx * 0.62, h - sizePx * 0.62);
      u.baseX = (px / w * 2 - 1) * viewW / 2;
      u.baseY = -((py / h * 2 - 1) * viewH / 2);
      u.baseScale = sizePx * ppw;
    }
    // Sphere sits behind the wordmark, on the opposite side of the signature.
    const sx = rtl ? 0.3 : 0.72;
    const sy = 0.3;
    sphereGroup.position.x = (sx * 2 - 1) * viewW / 2;
    sphereGroup.position.y = -((sy * 2 - 1) * viewH / 2);
    sphereGroup.scale.setScalar(Math.min(viewW, viewH) * 0.36);
  }

  function update(dt, t, pointer, progress, blobRect) {
    /* Blob: align to the DOM anchor every frame so drag, resize and RTL stay in sync. */
    if (blobRect && blobRect.width > 0) {
      const ppw = viewH / vh;
      const cx = blobRect.left + blobRect.width / 2;
      const cy = blobRect.top + blobRect.height / 2;
      blob.position.x = (cx / vw * 2 - 1) * viewW / 2;
      blob.position.y = -((cy / vh * 2 - 1) * viewH / 2);
      const k = 1 - 0.55 * progress;
      const sx = blobRect.width * ppw * 0.56 * k;
      const sy = blobRect.height * ppw * 0.46 * k;
      blob.scale.set(sx, sy, (sx + sy) * 0.5);
      halo.position.set(blob.position.x, blob.position.y, 0.15 - progress * 3.2);
      halo.scale.set(sx * 1.15, sy * 1.15, ((sx + sy) * 0.5) * 1.15);
    }
    blob.position.z = 0.2 - progress * 3.2;
    blob.rotation.y = t * 0.24;
    blob.rotation.x = Math.sin(t * 0.3) * 0.18;
    const blobFade = 1 - THREE.MathUtils.smoothstep(progress, 0.55, 1);
    blobMat.opacity = blobFade;
    haloMat.uniforms.uOpacity.value = 0.38 * blobFade * (0.9 + 0.1 * Math.sin(t * 1.8));
    halo.visible = blobFade > 0.02;

    /* Cursor rim light + ambient dust parallax. */
    cursorLight.position.x = pointer.x * viewW * 0.45;
    cursorLight.position.y = pointer.y * viewH * 0.45;
    dust.position.x = -pointer.x * 0.35 + Math.sin(t * 0.18) * 0.14;
    dust.position.y = -pointer.y * 0.25 + Math.cos(t * 0.14) * 0.12;
    dust.rotation.z = t * 0.015;
    dustMat.opacity = 0.34 * blobFade;

    /* GPU vertex shader updates blob wobble & normals with a single uniform write. */
    blobUniforms.uTime.value = t;

    /* Sphere: slow drift + cursor reaction. */
    const targetRotY = t * 0.05 + pointer.x * 0.55;
    const targetRotX = pointer.y * 0.32;
    sphereGroup.rotation.y += (targetRotY - sphereGroup.rotation.y) * Math.min(1, dt * 1.6);
    sphereGroup.rotation.x += (targetRotX - sphereGroup.rotation.x) * Math.min(1, dt * 1.6);
    sphereGroup.position.z = -3.6 + Math.sin(t * 0.25) * 0.25;
    const sphereFade = 1 - THREE.MathUtils.smoothstep(progress, 0.2, 0.85);
    wireMat.opacity = 0.16 * sphereFade;
    dotMat.opacity = 0.7 * sphereFade;
    sphereGroup.visible = sphereFade > 0.01;

    /* Tiles: drift on separate phases with a small cursor parallax. */
    const tileFade = 1 - THREE.MathUtils.smoothstep(progress, 0.25, 0.9);
    glassMat.opacity = 0.26 * tileFade;
    for (const tile of tiles) {
      const u = tile.userData;
      tile.position.x = u.baseX + Math.sin(t * 0.45 + u.phase) * 0.17 + pointer.x * 0.12;
      tile.position.y = u.baseY + Math.cos(t * 0.38 + u.phase * 1.3) * 0.14 + pointer.y * 0.08;
      tile.position.z = u.zoff + Math.sin(t * 0.3 + u.phase) * 0.32;
      tile.rotation.x = Math.sin(t * 0.35 + u.phase) * 0.34;
      tile.rotation.y = Math.cos(t * 0.28 + u.phase) * 0.46;
      tile.rotation.z = Math.sin(t * 0.22 + u.phase) * 0.12;
      tile.scale.setScalar(u.baseScale * (1 - progress * 0.55));
      u.glyphMat.opacity = 0.95 * tileFade;
      tile.visible = tileFade > 0.01;
    }
  }

  function dispose() {
    blobGeo.dispose(); blobMat.dispose();
    haloGeo.dispose(); haloMat.dispose();
    dustGeo.dispose(); dustMat.dispose(); dustTex.dispose();
    sphereGeo.dispose(); wireGeo.dispose(); wireMat.dispose(); dotMat.dispose();
    tileGeo.dispose(); glyphGeo.dispose(); glassMat.dispose();
    for (const tile of tiles) { tile.userData.glyphMat.dispose(); tile.userData.tex.dispose(); }
  }

  return { group, layout, update, dispose };
}

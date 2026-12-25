import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createHero } from "./hero.js";
import { createAbout } from "./about.js";
import { createContact } from "./contact.js";

const FOV = 35;
const CAM_Z = 10;

/* One renderer, one scene, one camera, one persistent canvas for every 3D scene. */
export function createStage(canvas, opts) {
  const { tier, tokens, config, anchors, onContextLost, onContextRestored } = opts;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier !== "low",
    alpha: true,
    powerPreference: "high-performance",
  });
  const dprCap = tier === "high" ? 1.75 : tier === "medium" ? 1.25 : 1;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.set(0, 0, CAM_Z);
  scene.add(camera);

  /* Procedural environment for the liquid-metal reflections. */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const hero = createHero(tier, tokens, config);
  const about = createAbout(tier, tokens, config);
  const contact = createContact(tier, tokens);
  scene.add(hero.group, about.group, contact.group);
  /* The particle portrait rides in camera space so it stays glued to its DOM slot while the camera travels. */
  camera.add(about.bust);
  about.loadPortrait(config.assets.portrait);

  const sizes = { w: window.innerWidth, h: window.innerHeight };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, contact: false };
  let active = null;
  let heroP = 0;
  let aboutP = 0;
  let time = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let lost = false;
  let rtl = document.documentElement.dir === "rtl";

  function viewSize() {
    const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
    return { viewH, viewW: viewH * (sizes.w / sizes.h) };
  }

  function resetCamera() {
    camera.position.set(0, 0, CAM_Z);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }

  function resize() {
    sizes.w = window.innerWidth;
    sizes.h = window.innerHeight;
    renderer.setSize(sizes.w, sizes.h, false);
    camera.aspect = sizes.w / sizes.h;
    camera.updateProjectionMatrix();
    hero.layout(sizes.w, sizes.h, rtl);
    if (contact.isBuilt()) contact.applyAnchor(anchors.contactSpace.getBoundingClientRect(), sizes.w, sizes.h);
  }

  function refresh() {
    rtl = document.documentElement.dir === "rtl";
    resize();
  }

  function frame(now) {
    raf = 0;
    if (!running || lost) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    time += dt;
    const k = Math.min(1, dt * 5);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;

    if (active === "hero") {
      resetCamera();
      hero.update(dt, time, pointer, heroP, anchors.blobAnchor.getBoundingClientRect());
    } else if (active === "about") {
      about.update(dt, time, pointer, aboutP);
      about.applyCamera(camera, aboutP);
      about.placeBust(anchors.portraitSlot.getBoundingClientRect(), sizes.w, sizes.h, camera);
    } else if (active === "contact") {
      resetCamera();
      const rect = anchors.contactSpace.getBoundingClientRect();
      contact.place(rect, sizes.w, sizes.h);
      const { viewW, viewH } = viewSize();
      const local = {
        x: pointer.x * viewW / 2 - contact.group.position.x,
        y: pointer.y * viewH / 2 - contact.group.position.y,
      };
      contact.update(dt, time, local, pointer.contact);
    }
    renderer.render(scene, camera);
  }

  function start() {
    if (running || lost) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function setActive(name) {
    active = name || null;
    hero.group.visible = active === "hero";
    about.setVisible(active === "about");
    contact.setActive(active === "contact");
    if (active === "contact") {
      contact.applyAnchor(anchors.contactSpace.getBoundingClientRect(), sizes.w, sizes.h);
    }
    if (active === "hero" || active === "contact") resetCamera();
    if (active) {
      start();
    } else {
      /* Clear the canvas once so no half-faded frame from the last scene lingers behind DOM sections. */
      stop();
      renderer.render(scene, camera);
    }
  }

  function setPointer(nx, ny, contactActive) {
    pointer.tx = nx;
    pointer.ty = ny;
    pointer.contact = !!contactActive;
  }

  function onResize() { resize(); }
  function onVisibility() {
    if (document.hidden) stop();
    else if (active) start();
  }
  function onLost(e) {
    e.preventDefault();
    lost = true;
    stop();
    if (onContextLost) onContextLost();
  }
  function onRestored() {
    lost = false;
    if (onContextRestored) onContextRestored();
    resize();
    if (active) start();
  }

  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost, false);
  canvas.addEventListener("webglcontextrestored", onRestored, false);

  resize();

  function dispose() {
    stop();
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    hero.dispose(); about.dispose(); contact.dispose();
    envRT.dispose();
    renderer.dispose();
  }

  return {
    setActive,
    setPointer,
    setHeroProgress: (p) => { heroP = p; },
    setAboutProgress: (p) => { aboutP = p; },
    setContactText: async (text, font) => {
      await contact.setText(text, font);
      contact.applyAnchor(anchors.contactSpace.getBoundingClientRect(), sizes.w, sizes.h);
    },
    refresh,
    dispose,
    getActive: () => active,
  };
}

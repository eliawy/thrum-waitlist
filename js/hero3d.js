// THRUM hero: the 3D machine, rendered straight onto the white page.
// Turns with the scroll, and visitors can drag it. Falls back to a still image if WebGL fails.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const wrap = document.getElementById('hero3d');
const canvas = wrap && wrap.querySelector('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cfg = (window.THRUM_CONFIG && window.THRUM_CONFIG.machine) || {};
const modelUrl = cfg.model !== undefined ? cfg.model : (wrap && wrap.dataset.model);

function fail() { wrap.classList.add('no-3d'); }

if (wrap) {
  const img = wrap.querySelector('.hero3d-fallback');
  if (cfg.image) img.src = cfg.image;
  if (cfg.imageAlt) img.alt = cfg.imageAlt;
}
if (canvas) {
  if (!modelUrl) fail();
  else { try { start(); } catch (e) { fail(); } }
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.setClearColor(0xffffff, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environmentIntensity = 0.7;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 100);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 1.2); rim.position.set(-4, 3, -4); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.1));

  const pivot = new THREE.Group(); scene.add(pivot);
  let fitHeight = 1;

  new GLTFLoader().load(modelUrl, (gltf) => {
    const root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m && (m.transparent || m.transmission > 0 || /glass/i.test(m.name + o.name))) {
        m.transparent = true; m.depthWrite = false; m.opacity = Math.min(m.opacity ?? 1, 0.35);
        m.envMapIntensity = 2;
      }
    });
    // Centre the model on its base and scale it to a fixed height.
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box.min.y, -c.z);
    const s = 1 / size.y; pivot.scale.setScalar(s);
    fitHeight = 1;
    pivot.add(root);
    resize();
    wrap.classList.add('ready');
  }, undefined, fail);

  // Rotation: scroll sets the base angle, dragging adds to it, idle adds a slow drift.
  let drag = 0, dragV = 0, dragging = false, lastX = 0, idle = 0, scrollA = 0, shownA = 0.6;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); wrap.classList.add('dragged'); });
  canvas.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; dragV = dx * 0.008; drag += dragV; });
  const up = () => { dragging = false; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function onScroll() {
    const r = wrap.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    scrollA = p * Math.PI * 1.4;
  }
  addEventListener('scroll', onScroll, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole machine in frame at any width.
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    let dist = (fitHeight * 0.62) / Math.tan(vFov / 2);
    if (camera.aspect < 0.75) dist *= 0.82 / camera.aspect;
    camera.position.set(0, fitHeight * 0.62, dist);
    camera.lookAt(0, fitHeight * 0.47, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  onScroll();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(wrap);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!dragging) { drag += dragV; dragV *= 0.92; if (!reduced) idle += dt * 0.12; }
    const target = 0.6 + scrollA + drag + idle;
    shownA += (target - shownA) * (reduced ? 1 : 0.08);
    pivot.rotation.y = shownA;
    renderer.render(scene, camera);
  });
}

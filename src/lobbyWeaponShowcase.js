/**
 * Lobby loadout 3D weapon preview — catalogue GLB (or procedural fallback).
 */
import * as THREE from 'three';
import { createWeaponVisual } from './weaponVisual.js';

/**
 * @param {HTMLCanvasElement} canvas
 */
export function createLobbyWeaponShowcase(canvas) {
  if (!canvas) {
    return {
      setWeapon() {},
      start() {},
      stop() {},
      resize() {},
      getLoadState: () => 'idle',
    };
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
  camera.position.set(0.35, 0.12, 1.55);
  camera.lookAt(0, 0.02, 0);

  scene.add(new THREE.AmbientLight(0xd8e4f0, 0.85));
  scene.add(new THREE.HemisphereLight(0xfff0dd, 0x1a2030, 0.75));
  const key = new THREE.DirectionalLight(0xfff5e8, 2.4);
  key.position.set(2.2, 3.2, 2.8);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9ec4ff, 1.15);
  fill.position.set(-2.4, 1.6, -1.2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(0.2, 2.5, -3);
  scene.add(rim);

  let weapon = null;
  let loadToken = 0;
  let loadState = 'idle';
  let yaw = 0.85;
  let running = false;
  let raf = 0;
  let autoSpin = true;
  const clock = new THREE.Clock();

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function clearWeapon() {
    if (!weapon) return;
    scene.remove(weapon);
    weapon = null;
  }

  function frameWeapon(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    root.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const dist = (maxDim / 0.78) * 0.5 / Math.tan(vFov * 0.5);
    camera.position.set(dist * 0.22, size.y * 0.08, dist);
    camera.near = Math.max(0.02, dist / 50);
    camera.far = dist * 12;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  /**
   * @param {string} weaponId
   */
  async function setWeapon(weaponId) {
    const token = ++loadToken;
    const id = weaponId || 'carbine';
    loadState = 'loading';
    try {
      const visual = await createWeaponVisual(id, { preferGltf: true });
      if (token !== loadToken) return;
      clearWeapon();
      weapon = visual.group;
      scene.add(weapon);
      frameWeapon(weapon);
      loadState = visual.loadState === 'ready' ? 'ready' : 'fallback';
    } catch (err) {
      console.warn('[lobbyWeaponShowcase] load failed:', err);
      if (token !== loadToken) return;
      clearWeapon();
      loadState = 'fallback';
    }
  }

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    if (autoSpin) yaw += dt * 0.55;
    if (weapon) weapon.rotation.y = yaw;
    renderer.render(scene, camera);
  }

  function start() {
    if (running) return;
    running = true;
    clock.start();
    resize();
    tick();
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);

  return {
    setWeapon,
    start,
    stop,
    resize,
    setAutoSpin(on) { autoSpin = !!on; },
    getLoadState: () => loadState,
  };
}

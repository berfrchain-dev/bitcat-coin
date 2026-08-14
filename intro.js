import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const overlay = document.getElementById('introOverlay');
const canvas = document.getElementById('introCanvas');
const caption = document.getElementById('introCaption');
const skipBtn = document.getElementById('introSkip');

function hideOverlay() {
  if (overlay) overlay.classList.add('is-hidden');
}

function shouldPlay() {
  if (!overlay || !canvas) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (sessionStorage.getItem('bitcatIntroSeen')) return false;
  try {
    const test = document.createElement('canvas');
    if (!window.WebGLRenderingContext || !(test.getContext('webgl') || test.getContext('experimental-webgl'))) return false;
  } catch (e) {
    return false;
  }
  return true;
}

if (!shouldPlay()) {
  hideOverlay();
} else {
  sessionStorage.setItem('bitcatIntroSeen', '1');
  const start = () => {
    try {
      runIntro();
    } catch (e) {
      hideOverlay();
    }
  };
  if (window.__bitcatPreloaded) start();
  else document.addEventListener('bitcat:preloaded', start, { once: true });
}

function runIntro() {
  const CYAN = 0x35e5f3;
  const CYAN_DEEP = 0x00c4ee;
  const T_EXPLODE = 2.3;
  const T_FADE_START = 3.0;
  const T_END = 3.9;

  const width = window.innerWidth;
  const height = window.innerHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0a);

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
  camera.position.set(0, 0.6, 6);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  scene.add(new THREE.AmbientLight(0x224455, 1.2));
  const key = new THREE.PointLight(CYAN, 3, 20);
  key.position.set(3, 3, 4);
  scene.add(key);
  const rim = new THREE.PointLight(CYAN_DEEP, 2, 20);
  rim.position.set(-3, -2, -3);
  scene.add(rim);

  function makeFaceTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const fc = c.getContext('2d');
    fc.fillStyle = '#0d1718';
    fc.fillRect(0, 0, 512, 512);
    fc.strokeStyle = 'rgba(53,229,243,0.5)';
    fc.lineWidth = 6;
    fc.strokeRect(20, 20, 472, 472);
    fc.textAlign = 'center';
    fc.fillStyle = '#35e5f3';
    fc.font = '700 36px "Space Mono", monospace';
    fc.fillText('BLOCK', 256, 216);
    fc.font = '700 60px "Space Mono", monospace';
    fc.fillText('322,917', 256, 292);
    fc.font = '400 20px "Space Mono", monospace';
    fc.fillStyle = 'rgba(53,229,243,0.7)';
    fc.fillText('28.09.2014', 256, 338);
    return new THREE.CanvasTexture(c);
  }

  const blockMat = new THREE.MeshStandardMaterial({ color: 0x0d1718, emissive: 0x0f3a42, emissiveIntensity: 0.6, roughness: 0.45, metalness: 0.3 });
  const faceMat = new THREE.MeshStandardMaterial({ map: makeFaceTexture(), emissive: 0x1e879d, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.2 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), [blockMat, blockMat, blockMat, blockMat, faceMat, faceMat]);
  block.position.y = 0.4;
  scene.add(block);

  block.add(new THREE.LineSegments(
    new THREE.EdgesGeometry(block.geometry),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85 })
  ));

  const RAIN_COUNT = 240;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainSpeed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 16;
    rainPos[i * 3 + 1] = Math.random() * 14 - 6;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 10 - 2;
    rainSpeed[i] = 0.03 + Math.random() * 0.06;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: CYAN, size: 0.05, transparent: true, opacity: 0.7, sizeAttenuation: true }));
  scene.add(rain);

  const FRAG_COUNT = 36;
  const fragGroup = new THREE.Group();
  fragGroup.visible = false;
  const fragments = [];
  for (let i = 0; i < FRAG_COUNT; i++) {
    const size = 0.12 + Math.random() * 0.22;
    const mat = new THREE.MeshStandardMaterial({ color: 0x0d1718, emissive: CYAN, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.4, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
    const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4);
    fragments.push({ mesh, dir, spin });
    fragGroup.add(mesh);
  }
  scene.add(fragGroup);

  const useBloom = width > 640;
  let composer = null;
  if (useBloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.9, 0.5, 0.72));
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  let exploded = false;
  let done = false;
  let rafId = null;

  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    hideOverlay();
    setTimeout(() => {
      renderer.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }, 800);
  }
  if (skipBtn) skipBtn.addEventListener('click', finish, { once: true });

  function tick() {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    const pos = rainGeo.attributes.position;
    for (let i = 0; i < RAIN_COUNT; i++) {
      pos.array[i * 3 + 1] -= rainSpeed[i];
      if (pos.array[i * 3 + 1] < -7) pos.array[i * 3 + 1] = 7;
    }
    pos.needsUpdate = true;

    if (!exploded) {
      block.rotation.y += dt * 0.6;
      block.rotation.x = Math.sin(t * 0.5) * 0.15;
      const shake = t > 1.6 ? (t - 1.6) * 0.05 : 0;
      block.position.x = (Math.random() - 0.5) * shake;
      block.position.y = 0.4 + (Math.random() - 0.5) * shake;
      block.scale.setScalar(1 + Math.min(t / T_EXPLODE, 1) * 0.15);

      if (t >= T_EXPLODE) {
        exploded = true;
        block.visible = false;
        fragGroup.visible = true;
        fragGroup.position.set(0, block.position.y, 0);
        if (caption) caption.textContent = 'BLOCK CONFIRMED';
      }
    } else {
      fragments.forEach(({ mesh, dir, spin }) => {
        mesh.position.addScaledVector(dir, dt * 5);
        mesh.rotation.x += spin.x * dt;
        mesh.rotation.y += spin.y * dt;
        mesh.material.opacity = Math.max(0, 1 - (t - T_EXPLODE) / 1.4);
      });
    }

    camera.position.z = 6 - Math.min(t / T_EXPLODE, 1) * 1.2;
    camera.lookAt(0, 0.4, 0);

    if (t >= T_FADE_START) hideOverlay();
    if (t >= T_END) {
      finish();
      return;
    }

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  tick();
}

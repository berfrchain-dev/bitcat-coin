/**
 * $BITCAT intro: block 322,917 is mined, explodes, and the camera rides an
 * ASCII warp tunnel into the site.
 *
 * Plays once per browser session (sessionStorage key `bitcatIntroSeen`; add
 * `?replayIntro` to the URL to clear it). Skipped under reduced motion, without
 * WebGL, or when three.js failed to load. Any runtime error hides the overlay so
 * the page is never blocked. On mobile the intro ends on a cat video gate that
 * waits for ENTER instead of fading out. Timeline: docs/ARCHITECTURE.md#intro-introjs.
 *
 * Depends on the global THREE (three.min.js, loaded with defer before this file)
 * and on script.js signalling `bitcat:preloaded`.
 */

const overlay = document.getElementById('introOverlay');
const canvas = document.getElementById('introCanvas');
const caption = document.getElementById('introCaption');
const skipBtn = document.getElementById('introSkip');
// Mobile has no skip path — ENTER on the cat gate is the only way through.
// Removed outright (not just CSS-hidden) so it can never end up visible,
// focusable, or tappable on mobile under any circumstance.
if (skipBtn && window.matchMedia('(max-width: 900px)').matches) {
  skipBtn.remove();
}

function hideOverlay() {
  if (overlay) overlay.classList.add('is-hidden');
}

// Self-contained ASCII "warp tunnel" renderer — a radial tunnel of gradient
// characters that races toward the camera, used as the transition between
// the block explosion and the site reveal. Renders to a small fixed grid
// (independent of screen resolution) and lets CSS stretch it to fill the
// overlay, so the cost per frame stays bounded on any display.
function createAsciiTunnel(tunnelCanvas) {
  const ctx = tunnelCanvas.getContext('2d');
  const CHARS = " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  const PALETTE = ['#000a1a', '#001f33', '#003a4d', '#00587a', '#0077a3', '#00a3cc', '#35c9e8', '#66ddf2', '#a3ecf7', '#ffffff'];
  const COLS = 84;
  const ROWS = 36;
  const CELL_W = 12;
  const CELL_H = 18;

  tunnelCanvas.width = COLS * CELL_W;
  tunnelCanvas.height = ROWS * CELL_H;
  ctx.font = `${CELL_H - 2}px "Space Mono", monospace`;
  ctx.textBaseline = 'top';

  const cx0 = COLS / 2;
  const cy0 = ROWS / 2;
  const buffer = new Array(COLS * ROWS).fill(' ');
  const color = new Array(COLS * ROWS).fill(0);

  const PARTICLE_COUNT = 90;
  const PCHARS = '.+*o';
  const px = new Float32Array(PARTICLE_COUNT);
  const py = new Float32Array(PARTICLE_COUNT);
  const pz = new Float32Array(PARTICLE_COUNT);
  const pchar = new Array(PARTICLE_COUNT);
  function seedParticle(i) {
    const ang = Math.random() * Math.PI * 2;
    const r = 0.3 + 0.7 * Math.random();
    px[i] = Math.cos(ang) * r;
    py[i] = Math.sin(ang) * r;
    pz[i] = Math.random();
    pchar[i] = PCHARS[(Math.random() * PCHARS.length) | 0];
  }
  for (let i = 0; i < PARTICLE_COUNT; i++) seedParticle(i);

  let zOffset = 0;
  let rotationAngle = 0;
  let warpAccel = 0;
  let time = 0;

  // speed keeps climbing for the whole ride (capped) so the last stretch feels
  // like true warp speed rather than a flat cruise — reinforces "hurtling forward".
  function step(dt, speed) {
    time += dt;
    warpAccel = Math.min(warpAccel + 1.15 * dt, 4.5);
    const warpMul = 1 + warpAccel * warpAccel;
    const e = 0.1 * speed * warpMul;
    zOffset += e * dt * 10;
    rotationAngle += (0.1 + 0.05 * (warpAccel / 4.5)) * dt;
    const particleSpeed = (0.18 + 0.22 * (warpAccel / 4.5)) * speed;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pz[i] -= particleSpeed * dt;
      if (pz[i] <= 0.02) {
        seedParticle(i);
        pz[i] = 0.97;
      }
    }
  }

  // progress: 0→1 across the whole tunnel phase, used to taper trail length
  // in and flash out at the very end (the "breaking through" beat).
  function render(progress) {
    const tunnelSize = 0.55;
    const perspE = 0.75;
    const depthN = 7;

    // gentle organic wobble of the vanishing point — a perfectly still center
    // reads as mechanical; a slight drift reads as actually travelling through something.
    const cx = cx0 + Math.sin(time * 1.7) * 0.9;
    const cy = cy0 + Math.cos(time * 2.3) * 0.6;

    for (let i = 0; i < ROWS; i++) {
      for (let s = 0; s < COLS; s++) {
        const idx = i * COLS + s;
        const l = (s - cx) / (0.5 * COLS);
        const f = ((i - cy) / (0.5 * ROWS)) * 0.5;
        const c = Math.sqrt(l * l + f * f);
        if (c < 0.02) {
          buffer[idx] = ' ';
          color[idx] = 0;
          continue;
        }
        const p = Math.atan2(f, l) + rotationAngle;
        const u = tunnelSize / c;
        const h = Math.pow(u, perspE);
        if (h < 0.05 || h > 8) {
          buffer[idx] = ' ';
          color[idx] = 0;
          continue;
        }
        const b = (1 / h) * depthN + zOffset;
        const g = b % 1;
        const ringW = 0.12 + 0.08 * h;
        const isRing = g < ringW || g > 1 - ringW;
        const spokes = 10;
        const w = (((p / (Math.PI * 2) + 1) % 1) * spokes) % 1;
        const isSpoke = w < 0.08 || w > 0.92;

        let intensity = Math.floor(7 * Math.pow(Math.max(0, Math.min(1, h)), 1 / perspE)) + 1;
        if (isRing) intensity = Math.min(9, intensity + 2);
        if (isSpoke && !isRing) intensity = Math.min(9, intensity + 1);

        let ch;
        if (isRing && isSpoke) ch = '+';
        else if (isRing) ch = '-';
        else if (isSpoke) ch = '|';
        else ch = CHARS[Math.max(0, Math.min(CHARS.length - 1, Math.floor((intensity * (CHARS.length - 1)) / 9)))];

        buffer[idx] = ch;
        color[idx] = Math.max(0, Math.min(9, intensity));
      }
    }

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const z = pz[i];
      if (z <= 0.1 || z >= 0.9) continue;
      const scale = 0.8 * (1 - z) + 0.1;
      const sx = Math.floor(cx + px[i] * scale * COLS * 0.5);
      const sy = Math.floor(cy + py[i] * scale * ROWS * 0.5 * 0.5);
      if (sx >= 0 && sx < COLS && sy >= 0 && sy < ROWS) {
        const idx = sy * COLS + sx;
        buffer[idx] = pchar[i];
        color[idx] = Math.min(9, Math.floor(5 * (1 - z)) + 4);
      }
    }

    // trail persistence instead of a hard clear: the faster the warp, the longer
    // the streak each character leaves behind it — real motion blur, cheaply.
    const warpNorm = Math.min(1, warpAccel / 4.5);
    const clearAlpha = 0.5 - 0.28 * warpNorm;
    ctx.fillStyle = `rgba(0,10,18,${clearAlpha})`;
    ctx.fillRect(0, 0, tunnelCanvas.width, tunnelCanvas.height);
    for (let i = 0; i < ROWS; i++) {
      for (let s = 0; s < COLS; s++) {
        const idx = i * COLS + s;
        const ch = buffer[idx];
        if (ch === ' ') continue;
        ctx.fillStyle = PALETTE[color[idx]];
        ctx.fillText(ch, s * CELL_W, i * CELL_H);
      }
    }

    // the final "breaking through" flash, right before the site takes over.
    if (progress > 0.82) {
      const ft = Math.min(1, (progress - 0.82) / 0.18);
      const alpha = ft * ft * 0.92;
      ctx.fillStyle = `rgba(200,246,255,${alpha})`;
      ctx.fillRect(0, 0, tunnelCanvas.width, tunnelCanvas.height);
    }
  }

  return { step, render };
}

function shouldPlay() {
  if (!overlay || !canvas) return false;
  if (typeof THREE === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (location.search.includes('replayIntro') || location.hash.includes('replayIntro')) {
    sessionStorage.removeItem('bitcatIntroSeen');
  }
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
  const T_TUNNEL_DURATION = 2.5;
  const T_TUNNEL_END = T_EXPLODE + T_TUNNEL_DURATION;
  const T_FADE_START = T_TUNNEL_END;
  const T_END = T_TUNNEL_END + 0.9;

  const tunnelCanvas = document.getElementById('tunnelCanvas');
  const tunnel = tunnelCanvas ? createAsciiTunnel(tunnelCanvas) : null;
  const introGate = document.getElementById('introGate');
  const introEnter = document.getElementById('introEnter');
  const isMobileIntro = window.matchMedia('(max-width: 900px)').matches && !!introGate;
  let tunnelStarted = false;
  let captionSwapped = false;
  let gateShown = false;

  const width = window.innerWidth;
  const height = window.innerHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0a);

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
  camera.position.set(0, 0.6, 6);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  scene.add(new THREE.AmbientLight(0x1a2a30, 0.8));
  const key = new THREE.PointLight(CYAN, 2.2, 20);
  key.position.set(3, 3, 4);
  scene.add(key);
  const rim = new THREE.PointLight(CYAN_DEEP, 1.6, 20);
  rim.position.set(-3, -2, -3);
  scene.add(rim);

  // Blurred copy of a canvas, used to fake a bloom/glow halo without a full
  // post-processing pipeline: an additive-blended plane sitting just in front
  // of the real face, so bright pixels bleed light into the dark space around them.
  function makeGlowTexture(sourceCanvas, blur) {
    const c = document.createElement('canvas');
    c.width = sourceCanvas.width;
    c.height = sourceCanvas.height;
    const gc = c.getContext('2d');
    gc.filter = `blur(${blur}px)`;
    gc.drawImage(sourceCanvas, 0, 0);
    return { texture: new THREE.CanvasTexture(c), ctx: gc, canvas: c };
  }

  // Draws just the bright content (no background fill) so the glow source has
  // a properly transparent backdrop — without this, additive-blending a fully
  // opaque canvas washes the *entire* face out instead of haloing the glyphs.
  // The border is optional: the glow source skips it, since blurring a stroked
  // rect that sits only 20px from the canvas edge bloomed into a hard-edged
  // square poking out past the block's silhouette — the text/logo should glow,
  // not the frame around them.
  function drawFaceContent(ctx, includeBorder) {
    if (includeBorder) {
      ctx.strokeStyle = 'rgba(53,229,243,0.5)';
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, 472, 472);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#35e5f3';
    ctx.font = '700 36px "Space Mono", monospace';
    ctx.fillText('BLOCK', 256, 216);
    ctx.font = '700 60px "Space Mono", monospace';
    ctx.fillText('322,917', 256, 292);
    ctx.font = '400 20px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(53,229,243,0.7)';
    ctx.fillText('28.09.2014', 256, 338);
  }

  function makeFaceTextures() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const fc = c.getContext('2d');
    fc.fillStyle = '#0d1718';
    fc.fillRect(0, 0, 512, 512);
    drawFaceContent(fc, true);
    const texture = new THREE.CanvasTexture(c);

    const glowSrc = document.createElement('canvas');
    glowSrc.width = 512;
    glowSrc.height = 512;
    drawFaceContent(glowSrc.getContext('2d'), false);
    const glow = makeGlowTexture(glowSrc, 16);

    return { texture, glowTexture: glow.texture };
  }

  function makeLogoTextures() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const lc = c.getContext('2d');
    lc.fillStyle = '#0d1718';
    lc.fillRect(0, 0, 512, 512);
    const texture = new THREE.CanvasTexture(c);

    const glowSrc = document.createElement('canvas');
    glowSrc.width = 512;
    glowSrc.height = 512;
    const glowSrcCtx = glowSrc.getContext('2d');
    const glow = makeGlowTexture(glowSrc, 16);

    const img = new Image();
    img.onload = () => {
      const size = 512 * 0.72;
      const offset = (512 - size) / 2;
      lc.fillStyle = '#0d1718';
      lc.fillRect(0, 0, 512, 512);
      lc.drawImage(img, offset, offset, size, size);
      texture.needsUpdate = true;

      // catlogo.png already has a transparent backdrop, so drawing just the
      // cat (no fill) here keeps the glow source properly see-through.
      glowSrcCtx.clearRect(0, 0, 512, 512);
      glowSrcCtx.drawImage(img, offset, offset, size, size);
      glow.ctx.clearRect(0, 0, 512, 512);
      glow.ctx.filter = 'blur(16px)';
      glow.ctx.drawImage(glowSrc, 0, 0);
      glow.texture.needsUpdate = true;
    };
    img.src = 'assets/catlogo.png';
    return { texture, glowTexture: glow.texture };
  }

  // A thin additive-blended copy of a face, parented to the block so it spins
  // with it — the cheap way to sell "this is glowing" without full bloom.
  function makeGlowPlane(texture, size, position, rotationY) {
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 1,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    mesh.position.set(position.x, position.y, position.z);
    mesh.rotation.y = rotationY;
    return mesh;
  }

  const blockMat = new THREE.MeshStandardMaterial({ color: 0x0d1718, emissive: 0x145a66, emissiveIntensity: 0.65, roughness: 0.45, metalness: 0.3 });
  const face = makeFaceTextures();
  const faceMat = new THREE.MeshStandardMaterial({ map: face.texture, emissiveMap: face.texture, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.35, metalness: 0.2 });
  const logo = makeLogoTextures();
  const logoMat = new THREE.MeshStandardMaterial({ map: logo.texture, emissiveMap: logo.texture, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.35, metalness: 0.2 });
  // Face order for BoxGeometry materials is [+X, -X, +Y, -Y, +Z, -Z]. With the block's
  // positive Y-axis spin, it's the -X face that swings into camera view, so that's where the logo goes.
  const block = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), [blockMat, logoMat, blockMat, blockMat, faceMat, faceMat]);
  block.position.y = 0.4;
  scene.add(block);

  block.add(new THREE.LineSegments(
    new THREE.EdgesGeometry(block.geometry),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85 })
  ));

  const GLOW_SIZE = 2.5;
  block.add(makeGlowPlane(logo.glowTexture, GLOW_SIZE, { x: -1.02, y: 0, z: 0 }, -Math.PI / 2));
  block.add(makeGlowPlane(face.glowTexture, GLOW_SIZE, { x: 0, y: 0, z: 1.02 }, 0));
  block.add(makeGlowPlane(face.glowTexture, GLOW_SIZE, { x: 0, y: 0, z: -1.02 }, Math.PI));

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
    const mat = new THREE.MeshStandardMaterial({ color: 0x0d1718, emissive: CYAN, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
    const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4);
    fragments.push({ mesh, dir, spin });
    fragGroup.add(mesh);
  }
  scene.add(fragGroup);

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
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
    if (introGate) introGate.querySelectorAll('video').forEach((v) => v.pause());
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
  if (skipBtn && skipBtn.isConnected) skipBtn.addEventListener('click', finish, { once: true });
  if (introEnter) introEnter.addEventListener('click', finish, { once: true });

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
        if (tunnel && tunnelCanvas) {
          tunnelStarted = true;
          tunnelCanvas.classList.add('is-visible');
        }
      }
    } else {
      fragments.forEach(({ mesh, dir, spin }) => {
        mesh.position.addScaledVector(dir, dt * 5);
        mesh.rotation.x += spin.x * dt;
        mesh.rotation.y += spin.y * dt;
        mesh.material.opacity = Math.max(0, 1 - (t - T_EXPLODE) / 1.4);
      });
      if (tunnelStarted) {
        const progress = Math.min(1, (t - T_EXPLODE) / T_TUNNEL_DURATION);
        if (!captionSwapped && progress > 0.18 && caption) {
          caption.textContent = 'TRAVELING THROUGH THE CHAIN';
          captionSwapped = true;
        }
        tunnel.step(dt, 7);
        tunnel.render(progress);
      }
    }

    camera.position.z = 6 - Math.min(t / T_EXPLODE, 1) * 1.2;
    camera.lookAt(0, 0.4, 0);

    if (isMobileIntro) {
      // Mobile swaps the auto-reveal for a deliberate stop: show the cat, wait
      // for a tap on ENTER. Once the gate is up there's nothing left to animate
      // behind it, so the render loop stops entirely instead of idling.
      if (t >= T_FADE_START) {
        gateShown = true;
        // Cross-fade instead of leaving the tunnel's last frame (its brightest
        // moment — the arrival flash) frozen and bleeding through the gate
        // while it's still mid fade-in.
        if (tunnelCanvas) tunnelCanvas.classList.remove('is-visible');
        introGate.classList.add('is-visible');
        cancelAnimationFrame(rafId);
        return;
      }
    } else {
      if (t >= T_FADE_START) hideOverlay();
      if (t >= T_END) {
        finish();
        return;
      }
    }

    renderer.render(scene, camera);
  }
  tick();
}

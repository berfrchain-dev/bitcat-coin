/**
 * $BITCAT landing page behavior.
 *
 * Classic script loaded at the end of <body>, so it runs before the deferred
 * intro.js. Every block looks up its own elements and does nothing when they
 * are missing. Overview of each block: docs/ARCHITECTURE.md#front-end-modules.
 */

/* ---------- Matrix rain background ---------- */

// Full-viewport canvas redrawn about 18 times per second (one frame every 55 ms)
// rather than at the display rate, which keeps it cheap. Under reduced motion a
// single static frame is drawn instead.
(function matrixRain() {
  const canvas = document.getElementById('matrixRain');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const chars = '01₿$ABCDEFGHIJKLMNOPQRSTUVWXYZ!<>/\\+-*'.split('');
  const fontSize = 16;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let columns = 0;
  let drops = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    columns = Math.floor(canvas.width / fontSize);
    drops = new Array(columns).fill(0).map(() => Math.random() * -100);
  }
  resize();
  window.addEventListener('resize', resize);

  function drawFrame() {
    ctx.fillStyle = 'rgba(10, 10, 10, 0.13)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${fontSize}px "Space Mono", monospace`;

    for (let i = 0; i < columns; i++) {
      if (i % 2 === 0 && Math.random() > 0.5) continue; // thin out density
      const char = chars[Math.floor(Math.random() * chars.length)];
      const x = i * fontSize;
      const y = drops[i] * fontSize;

      ctx.fillStyle = 'rgba(53, 229, 243, 0.7)';
      ctx.fillText(char, x, y);

      if (y > canvas.height && Math.random() > 0.975) {
        drops[i] = 0;
      } else {
        drops[i]++;
      }
    }
  }

  if (prefersReduced) {
    ctx.fillStyle = 'rgba(10, 10, 10, 1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${fontSize}px "Space Mono", monospace`;
    ctx.fillStyle = 'rgba(53, 229, 243, 0.35)';
    for (let i = 0; i < columns; i++) {
      if (Math.random() > 0.7) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(char, i * fontSize, Math.random() * canvas.height);
      }
    }
    return;
  }

  let lastFrame = 0;
  function loop(ts) {
    if (!document.hidden) {
      if (ts - lastFrame > 55) {
        drawFrame();
        lastFrame = ts;
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

/* ---------- Intro handshake ---------- */

// intro.js waits for this signal before starting. The flag covers the case where
// intro.js runs after the event already fired; the event covers the reverse.
window.__bitcatPreloaded = true;
document.dispatchEvent(new CustomEvent('bitcat:preloaded'));

/* ---------- Mobile navigation ---------- */

const burger = document.getElementById('navBurger');
const nav = document.querySelector('.nav');
if (burger && nav) {
  burger.addEventListener('click', () => nav.classList.toggle('nav--open'));
  document.querySelectorAll('.nav__links a').forEach(link =>
    link.addEventListener('click', () => nav.classList.remove('nav--open'))
  );
}

/* ---------- Copy buttons ---------- */

/**
 * Copies an element's text to the clipboard and confirms on the button.
 * The Clipboard API needs a secure context (HTTPS or localhost).
 *
 * @param {string} btnId Button id.
 * @param {string} valueId Id of the element whose text is copied.
 */
function wireCopyButton(btnId, valueId) {
  const btn = document.getElementById(btnId);
  const value = document.getElementById(valueId);
  if (!btn || !value) return;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value.textContent.trim());
      const original = btn.textContent;
      btn.textContent = 'copied!';
      setTimeout(() => (btn.textContent = original), 1500);
    } catch (err) {
      btn.textContent = 'oops';
    }
  });
}
wireCopyButton('copyBtn', 'caValue');
wireCopyButton('txCopyBtn', 'txValue');

/* ---------- Live rewards ---------- */

// Polls the same-origin proxy (api/rewards.js). The response contract is
// documented in docs/ARCHITECTURE.md#response-contract.
const REWARDS_POLL_MS = 30000;
const rewardsCard = document.getElementById('rewardsCard');
const liveHolderCount = document.getElementById('liveHolderCount');
// The "N holders" line in the buy section starts hidden and appears only with a
// real count, so the page never shows a made-up number.
const liveHolderLine = liveHolderCount ? liveHolderCount.closest('.community__live') : null;
if (rewardsCard || liveHolderCount) {
  const elDistributedUsd = document.getElementById('rwDistributedUsd');
  const elDistributedTokens = document.getElementById('rwDistributedTokens');
  const elPendingUsd = document.getElementById('rwPendingUsd');
  const elBarFill = document.getElementById('rwBarFill');
  const elBarLabel = document.getElementById('rwBarLabel');
  const elPayoutCount = document.getElementById('rwPayoutCount');
  const elHolderCount = document.getElementById('rwHolderCount');
  const elLastPayout = document.getElementById('rwLastPayout');

  const usd = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
  const num = (n) => new Intl.NumberFormat('en-US').format(Math.round(n));

  /**
   * Formats a reward-asset amount. Whole amounts get up to 4 decimals; small
   * WBTC amounts keep up to 8 (satoshi precision) without trailing zeros.
   */
  function fmtToken(n) {
    if (!n) return '0';
    if (n >= 1) return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(n);
    return n.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
  }

  /** Formats an ISO 8601 timestamp as a short relative time, e.g. "5m ago". */
  function timeAgo(iso) {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  }

  /**
   * Fetches the rewards and fills the card. `cache: 'no-store'` keeps the
   * browser from serving a stale copy between polls. The card's data-state
   * (loading, ready, prelaunch, error) drives its styling.
   */
  let pollTimer = null;
  async function loadRewards() {
    try {
      const res = await fetch('/api/rewards', { cache: 'no-store' });
      if (!res.ok) throw new Error('bad response');
      const data = await res.json();

      // Before launch the proxy answers { live: false }: show the notice, stop polling.
      if (data.live === false) {
        if (rewardsCard) rewardsCard.dataset.state = 'prelaunch';
        clearInterval(pollTimer);
        return;
      }
      const symbol = data.quoteSymbol || 'WBTC';

      if (rewardsCard) {
        elDistributedUsd.textContent = usd(data.distributedUsd);
        elDistributedTokens.textContent = `${fmtToken(data.distributedTokens)} ${symbol}`;
        elPendingUsd.textContent = usd(data.pendingUsd);
        elPayoutCount.textContent = num(data.payoutCount);
        elHolderCount.textContent = num(data.holderCount);
        elLastPayout.textContent = timeAgo(data.lastPayoutAt);

        const pct = Math.min(100, Math.round((data.pendingUsd / data.minDistributionUsd) * 100));
        elBarFill.style.width = `${pct}%`;
        elBarLabel.textContent = `${usd(data.pendingUsd)} of ${usd(data.minDistributionUsd)} threshold`;

        rewardsCard.dataset.state = 'ready';
      }
      if (liveHolderLine) {
        liveHolderCount.textContent = num(data.holderCount);
        liveHolderLine.hidden = false;
      }
    } catch (err) {
      if (rewardsCard) rewardsCard.dataset.state = 'error';
    }
  }

  // loadRewards() yields at its first await, so pollTimer is set before any response arrives.
  loadRewards();
  pollTimer = setInterval(loadRewards, REWARDS_POLL_MS);
}

/* ---------- Sticky mobile CTA ---------- */

const stickyCta = document.getElementById('stickyCta');
if (stickyCta) {
  const heroEl = document.querySelector('.hero');
  const footerEl = document.querySelector('.footer');
  const toggleSticky = () => {
    const heroBottom = heroEl ? heroEl.getBoundingClientRect().bottom : 0;
    // Hides again once the footer starts entering view, so the fixed button
    // doesn't sit on top of the footer's own content underneath it.
    const footerTop = footerEl ? footerEl.getBoundingClientRect().top : Infinity;
    stickyCta.classList.toggle('is-visible', heroBottom < 0 && footerTop > window.innerHeight);
  };
  window.addEventListener('scroll', toggleSticky, { passive: true });
  toggleSticky();
}

/* ---------- Ambient ASCII cat typist ---------- */

// Types ASCII cats from assets/ascii/ into empty space inside non-hero sections,
// at most three at a time, then blinks them out. Placement is rejection sampling:
// random candidates are tested against every visible content element, other cats
// and section boundaries. Skipped under reduced motion.
(function catTypist() {
  const layer = document.getElementById('catTypist');
  if (!layer) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const NUM_WORKERS = 3; // hard cap: at most 3 cats spawned on screen at once
  const CAT_GAP = 260; // min px gap kept between two cats so they read as spread out, never clustered
  const CONTENT_PAD = 26; // min px clearance kept from any real text/content element, not just non-overlap
  // Any real text element, image/video, or card-like container ("card" appears
  // in every card class on the site: proof-card, how__card, rewards__card,
  // gallery__card, community__card) — ambient cats must clear the whole card,
  // not just the text lines inside it, so they never land on card backgrounds
  // or on images like the community section's banner artwork.
  const TEXT_SELECTOR = 'p, h1, h2, h3, h4, span, a, li, pre, cite, figcaption, button, strong, em, label, blockquote, img, video, [class*="card"]';
  const NAV_GUARD = 76; // px from top always reserved for the sticky nav bar

  const activeIndices = new Set();
  let cats = null;
  let textEls = null; // cached list of every element that can render real content on the page
  let safeSections = null; // cached list of content sections cats are allowed inside (hero excluded)

  const files = Array.from({ length: 14 }, (_, i) => `assets/ascii/cat${i + 1}.txt`);

  Promise.all([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    Promise.all(files.map((f) => fetch(f).then((r) => (r.ok ? r.text() : '')).catch(() => ''))),
  ]).then(([, texts]) => {
    cats = texts
      .map((t, i) => ({ text: t.replace(/\s+$/, ''), index: i }))
      .filter((c) => c.text)
      .map((c) => Object.assign(c, measure(c.text)));
    if (!cats.length) return;
    const workers = Math.min(NUM_WORKERS, cats.length);
    for (let w = 0; w < workers; w++) {
      setTimeout(() => workerLoop(), w * 900 + Math.random() * 600);
    }
  });

  // Renders text off-screen with the exact slot styling to get its real pixel footprint.
  function measure(text) {
    const probe = document.createElement('pre');
    probe.className = 'cat-slot is-visible';
    probe.style.position = 'fixed';
    probe.style.left = '-9999px';
    probe.style.top = '0';
    probe.style.visibility = 'hidden';
    probe.textContent = text;
    document.body.appendChild(probe);
    const rect = probe.getBoundingClientRect();
    document.body.removeChild(probe);
    return { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
  }

  function pickCat() {
    const available = cats.filter((c) => !activeIndices.has(c.index));
    if (!available.length) return null;
    return available[Math.floor(Math.random() * available.length)];
  }

  function rectsOverlap(x, y, w, h, r, pad) {
    return !(x + w + pad < r.left || r.right + pad < x || y + h + pad < r.top || r.bottom + pad < y);
  }

  function isInBounds(x, y, w, h) {
    return x >= 4 && y >= NAV_GUARD && x + w <= window.innerWidth - 4 && y + h <= window.innerHeight - 16;
  }

  // Exact rectangle-vs-rectangle test against every real content element currently
  // in view — corner/point sampling used to leave gaps a cat could slip through.
  function collidesWithContent(x, y, w, h) {
    if (!textEls) textEls = Array.from(document.querySelectorAll(TEXT_SELECTOR)).filter((el) => !el.closest('.cat-typist'));
    for (let i = 0; i < textEls.length; i++) {
      const r = textEls[i].getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.bottom < 0 || r.top > window.innerHeight) continue; // not currently in view
      if (rectsOverlap(x, y, w, h, r, CONTENT_PAD)) return true;
    }
    return false;
  }

  // Never let a new cat spawn on top of (or touching) one that's already typing/showing.
  function collidesWithActiveCat(x, y, w, h) {
    const others = layer.querySelectorAll('.cat-slot');
    for (const el of others) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (rectsOverlap(x, y, w, h, r, CAT_GAP)) return true;
    }
    return false;
  }

  // Cats may only spawn fully inside a single non-hero page section — this
  // rules out the hero entirely and rules out ever straddling the seam
  // between two sections (each has its own background tone; landing across
  // one reads as a visible glitch on both mobile and desktop).
  function getSafeSections() {
    if (!safeSections) {
      safeSections = Array.from(document.querySelectorAll('main > section')).filter((s) => !s.classList.contains('hero'));
    }
    return safeSections;
  }

  function isWithinOneSafeSection(y, h) {
    const sections = getSafeSections();
    for (let i = 0; i < sections.length; i++) {
      const r = sections[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      if (y >= r.top && y + h <= r.bottom) return true;
    }
    return false;
  }

  // Candidates are sampled across the *entire* visible page, not just the side
  // gutters, so cats can land in any real empty gap — between sections, inside
  // wide cards, anywhere — instead of always clustering along the two edges.
  function findSpot(cat) {
    const maxX = Math.max(4, window.innerWidth - 4 - cat.width);
    const maxY = Math.max(NAV_GUARD, window.innerHeight - 16 - cat.height);
    for (let attempt = 0; attempt < 70; attempt++) {
      const x = 4 + Math.random() * (maxX - 4);
      const y = NAV_GUARD + Math.random() * (maxY - NAV_GUARD);
      if (!isInBounds(x, y, cat.width, cat.height)) continue;
      if (!isWithinOneSafeSection(y, cat.height)) continue;
      if (collidesWithContent(x, y, cat.width, cat.height)) continue;
      if (collidesWithActiveCat(x, y, cat.width, cat.height)) continue;
      return { left: x + window.scrollX, top: y + window.scrollY };
    }
    return null;
  }

  function typeText(el, text, onDone) {
    el.textContent = '';
    el.classList.add('is-visible');
    const chars = Array.from(text);
    let i = 0;
    function step() {
      if (i < chars.length) {
        el.textContent += chars[i];
        i++;
        setTimeout(step, 10 + Math.random() * 8);
      } else {
        onDone();
      }
    }
    step();
  }

  function workerLoop() {
    function cycle() {
      const cat = pickCat();
      if (!cat) { setTimeout(cycle, 1500); return; }
      const spot = findSpot(cat);
      if (!spot) { setTimeout(cycle, 2200 + Math.random() * 1600); return; }

      activeIndices.add(cat.index);
      const el = document.createElement('pre');
      el.className = 'cat-slot';
      el.style.left = `${spot.left}px`;
      el.style.top = `${spot.top}px`;
      layer.appendChild(el);

      typeText(el, cat.text, () => {
        setTimeout(() => {
          el.classList.add('is-blink');
          setTimeout(() => {
            el.classList.remove('is-visible', 'is-blink');
            setTimeout(() => {
              layer.removeChild(el);
              activeIndices.delete(cat.index);
              setTimeout(cycle, 3500 + Math.random() * 4500);
            }, 500);
          }, 750);
        }, 500);
      });
    }
    cycle();
  }
})();

/* ---------- Scroll reveal ---------- */

// Fades each .reveal section in once. Without IntersectionObserver, or under
// reduced motion, everything is shown immediately.
const revealEls = document.querySelectorAll('.reveal');
if (revealEls.length) {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('reveal--visible'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal--visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => io.observe(el));
  }
}

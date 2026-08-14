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

const preloader = document.getElementById('preloader');
const preloaderFill = document.getElementById('preloaderFill');
if (preloader && preloaderFill) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      preloaderFill.style.width = '100%';
    });
  });
  setTimeout(() => {
    preloader.classList.add('is-hidden');
    document.body.classList.remove('is-loading');
    window.__bitcatPreloaded = true;
    document.dispatchEvent(new CustomEvent('bitcat:preloaded'));
  }, 1600);
} else {
  document.body.classList.remove('is-loading');
  window.__bitcatPreloaded = true;
  document.dispatchEvent(new CustomEvent('bitcat:preloaded'));
}

const burger = document.getElementById('navBurger');
const nav = document.querySelector('.nav');
if (burger && nav) {
  burger.addEventListener('click', () => nav.classList.toggle('nav--open'));
  document.querySelectorAll('.nav__links a').forEach(link =>
    link.addEventListener('click', () => nav.classList.remove('nav--open'))
  );
}

const copyBtn = document.getElementById('copyBtn');
const caValue = document.getElementById('caValue');
if (copyBtn && caValue) {
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(caValue.textContent.trim());
      const original = copyBtn.textContent;
      copyBtn.textContent = 'copied!';
      setTimeout(() => (copyBtn.textContent = original), 1500);
    } catch (err) {
      copyBtn.textContent = 'oops';
    }
  });
}

function wireCarousel(trackId, prevId, nextId) {
  const track = document.getElementById(trackId);
  const prevBtn = document.getElementById(prevId);
  const nextBtn = document.getElementById(nextId);
  if (!track || !prevBtn || !nextBtn) return;
  const scrollByCard = (dir) => {
    const card = track.firstElementChild;
    const step = card ? card.offsetWidth + 20 : 300;
    track.scrollBy({ left: dir * step, behavior: 'smooth' });
  };
  prevBtn.addEventListener('click', () => scrollByCard(-1));
  nextBtn.addEventListener('click', () => scrollByCard(1));
}
wireCarousel('tlTrack', 'tlPrev', 'tlNext');

const rewardsCard = document.getElementById('rewardsCard');
const liveHolderCount = document.getElementById('liveHolderCount');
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

  function fmtToken(n) {
    if (!n) return '0';
    if (n >= 1) return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(n);
    return n.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
  }

  function timeAgo(iso) {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  }

  async function loadRewards() {
    try {
      const res = await fetch('/api/rewards', { cache: 'no-store' });
      if (!res.ok) throw new Error('bad response');
      const data = await res.json();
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
      if (liveHolderCount) {
        liveHolderCount.textContent = num(data.holderCount);
      }
    } catch (err) {
      if (rewardsCard) rewardsCard.dataset.state = 'error';
      if (liveHolderCount) liveHolderCount.textContent = '90+';
    }
  }

  loadRewards();
  setInterval(loadRewards, 30000);
}

const stickyCta = document.getElementById('stickyCta');
if (stickyCta) {
  const heroEl = document.querySelector('.hero');
  const toggleSticky = () => {
    const heroBottom = heroEl ? heroEl.getBoundingClientRect().bottom : 0;
    stickyCta.classList.toggle('is-visible', heroBottom < 0);
  };
  window.addEventListener('scroll', toggleSticky, { passive: true });
  toggleSticky();
}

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

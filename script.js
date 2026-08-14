function typewriteLine(lineEl, speed, onDone) {
  const segments = Array.from(lineEl.childNodes).map((node) => ({
    text: node.textContent,
    hl: node.nodeType === 1 && node.classList.contains('hl'),
  }));
  lineEl.textContent = '';
  lineEl.classList.add('is-typing');

  let segIndex = 0;
  let charIndex = 0;
  let hlSpan = null;

  function step() {
    if (segIndex >= segments.length) {
      lineEl.classList.remove('is-typing');
      if (onDone) onDone();
      return;
    }
    const seg = segments[segIndex];
    if (charIndex === 0 && seg.hl) {
      hlSpan = document.createElement('span');
      hlSpan.className = 'hl';
      lineEl.appendChild(hlSpan);
    }
    const char = seg.text[charIndex];
    if (seg.hl) {
      hlSpan.textContent += char;
    } else {
      lineEl.appendChild(document.createTextNode(char));
    }
    charIndex++;
    if (charIndex >= seg.text.length) {
      segIndex++;
      charIndex = 0;
      hlSpan = null;
    }
    setTimeout(step, speed);
  }
  step();
}

function typewriteMantra() {
  const lines = document.querySelectorAll('.hero__mantra-line');
  if (!lines.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  function next() {
    if (i >= lines.length) return;
    typewriteLine(lines[i], 22, () => {
      i++;
      setTimeout(next, 260);
    });
  }
  next();
}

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
    typewriteMantra();
  }, 1600);
} else {
  document.body.classList.remove('is-loading');
  typewriteMantra();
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

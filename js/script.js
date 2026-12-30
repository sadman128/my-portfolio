'use strict';

// ============================================================
// SHARED SECURITY & CACHE HELPERS
// ============================================================
function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url, fallback = '') {
  try {
    const u = new URL(String(url), window.location.origin);
    return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : fallback;
  } catch {
    return fallback;
  }
}

function readCache(key, maxAgeMs) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw);
    if (!ts || Date.now() - ts > maxAgeMs) return null;
    return data;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch { /* ignore quota errors */ }
}

window.PortfolioUtils = { esc, safeUrl, readCache, writeCache };

// ============================================================
// THEME TOGGLE
// ============================================================
const htmlEl = document.documentElement;
const themeBtn = document.getElementById('theme-toggle');
const metaTheme = document.querySelector('meta[name="theme-color"]');

function syncMetaTheme() {
  if (!metaTheme) return;
  metaTheme.setAttribute('content', htmlEl.getAttribute('data-theme') === 'light' ? '#fafafa' : '#09090b');
}
syncMetaTheme();

if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const next = htmlEl.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    htmlEl.setAttribute('data-theme', next);
    localStorage.setItem('portfolio-theme', next);
    syncMetaTheme();
  });
}

// ============================================================
// HEADER SCROLL + MOBILE MENU + SCROLL SPY
// ============================================================
const header = document.getElementById('site-header');
const menuToggle = document.getElementById('menu-toggle');
const mobileMenu = document.getElementById('mobile-menu');
const navLinks = [...document.querySelectorAll('.nav-links .nav-link')];
const sections = navLinks
  .map(a => document.querySelector(a.getAttribute('href')))
  .filter(Boolean);

function updateHeaderState() {
  if (header) header.classList.toggle('scrolled', window.scrollY > 12);
}
window.addEventListener('scroll', updateHeaderState, { passive: true });
updateHeaderState();

if (menuToggle && mobileMenu) {
  menuToggle.addEventListener('click', () => {
    const open = mobileMenu.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });
  mobileMenu.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      mobileMenu.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

if (sections.length) {
  const spy = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const id = '#' + entry.target.id;
      navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === id));
      if (mobileMenu) {
        mobileMenu.querySelectorAll('a[href^="#"]').forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === id);
        });
      }
    });
  }, { rootMargin: '-30% 0px -55% 0px' });
  sections.forEach(sec => spy.observe(sec));
}

// ============================================================
// POINTER SPOTLIGHT & SCROLL REVEAL
// ============================================================
document.querySelectorAll('.spotlight').forEach(card => {
  card.addEventListener('pointermove', (e) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    card.style.setProperty('--my', `${e.clientY - rect.top}px`);
  });
});

const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
  revealEls.forEach(el => revealObs.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('in'));
}

// ============================================================
// CASE STUDY DRAWER
// ============================================================
const CASE_STUDIES = {
  dialyra: {
    eyebrow: '01 / Case Study · Telephony Platform',
    title: 'Dialyra — Multi-Tenant Telephony Middleware',
    lead: 'A multi-service platform bridging e-commerce storefronts with an AI voice engine for automated order verification calls, real-time monitoring, and tenant-isolated administration.',
    tags: ['Next.js', 'Express.js', 'MySQL', 'FastAPI', 'PHP Connector', 'Tailwind CSS', 'RBAC'],
    links: [
      { label: 'Live Site ↗', url: 'https://dialyra.it.com/', live: true },
      { label: 'Frontend Repo ↗', url: 'https://github.com/sadman128/dialyra-management-front' },
      { label: 'Backend Repo ↗', url: 'https://github.com/sadman128/dialyra-management-back' },
      { label: 'PHP Connector ↗', url: 'https://github.com/sadman128/dialyra-connector' },
      { label: 'Voice Bridge ↗', url: 'https://github.com/sadman128/live-voice-bridge' }
    ],
    previewImg: './dialyra-home.jpg',
    previewAlt: 'Dialyra homepage screenshot',
    problem: 'E-commerce merchants relying on manual cash-on-delivery confirmation calls struggle with missed confirmations, fake orders, and poor visibility across concurrent agents. Dialyra automates the full call lifecycle while keeping each merchant isolated as its own tenant.',
    archSvg: `<svg viewBox="0 0 600 185" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto">
      <defs><marker id="dArr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#60a5fa"/></marker></defs>
      <rect x="8" y="20" width="120" height="54" rx="8" fill="#111521" stroke="rgba(255,255,255,0.16)"/>
      <text x="68" y="43" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">Storefront Order</text>
      <text x="68" y="60" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="JetBrains Mono,monospace">dialyra-connector</text>
      <path d="M128 47 L158 47" stroke="#60a5fa" stroke-width="1.5" marker-end="url(#dArr)"/>
      <rect x="162" y="20" width="132" height="54" rx="8" fill="#141e35" stroke="#3b82f6"/>
      <text x="228" y="43" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">Express API + Auth</text>
      <text x="228" y="60" text-anchor="middle" fill="#93c5fd" font-size="9" font-family="JetBrains Mono,monospace">MySQL · Multi-Tenant</text>
      <path d="M294 47 L324 47" stroke="#60a5fa" stroke-width="1.5" marker-end="url(#dArr)"/>
      <rect x="328" y="20" width="120" height="54" rx="8" fill="#111521" stroke="rgba(255,255,255,0.16)"/>
      <text x="388" y="43" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">FIFO Dispatcher</text>
      <text x="388" y="60" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="JetBrains Mono,monospace">SIP Cap · Retry</text>
      <path d="M448 47 L478 47" stroke="#60a5fa" stroke-width="1.5" marker-end="url(#dArr)"/>
      <rect x="482" y="20" width="110" height="54" rx="8" fill="#0f2419" stroke="#22c55e"/>
      <text x="537" y="43" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">AI Voice Bridge</text>
      <text x="537" y="60" text-anchor="middle" fill="#86efac" font-size="9" font-family="JetBrains Mono,monospace">Python · FastAPI</text>
      <path d="M537 74 L537 132 L228 132 L228 79" stroke="rgba(96,165,250,0.5)" stroke-width="1.4" stroke-dasharray="4 4" marker-end="url(#dArr)"/>
      <rect x="282" y="118" width="204" height="28" rx="6" fill="#0c1018" stroke="rgba(255,255,255,0.12)"/>
      <text x="384" y="136" text-anchor="middle" fill="#93c5fd" font-size="9" font-family="JetBrains Mono,monospace">call result → order status sync</text>
      <rect x="18" y="112" width="176" height="52" rx="8" fill="#111521" stroke="rgba(255,255,255,0.16)"/>
      <text x="106" y="134" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">Next.js Admin Console</text>
      <text x="106" y="150" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="JetBrains Mono,monospace">Visual IVR · RBAC · Monitoring</text>
    </svg>`,
    decisions: [
      'Designed a FIFO call queue with sequential dispatching, SIP trunk capacity monitoring, scheduled windows, and configurable retry handling so bursts never overwhelm telephony lines.',
      'Built a visual IVR flow builder and product-level call routing allowing merchants to customize confirmation prompts without touching code.',
      'Split the architecture into dedicated services (Next.js console, Express API, PHP storefront connector, Python FastAPI voice bridge) with strict tenant RBAC and synchronized order states.'
    ],
    outcome: 'Deployed console at dialyra.it.com connected to separate backend, storefront connector, and voice-bridge repositories.'
  },
  fraudscore: {
    eyebrow: '02 / Case Study · Full-Stack Fintech',
    title: 'Fraud Score Web Application',
    lead: 'Full-stack transaction risk scoring platform combining a secured Spring Boot backend, a Python scoring service, and a responsive React risk dashboard.',
    tags: ['Java', 'Spring Boot', 'Spring Security', 'JWT', 'React', 'Tailwind CSS', 'Python', 'MongoDB'],
    links: [
      { label: 'Web App Repo ↗', url: 'https://github.com/sadman128/fraudscore-web-app', primary: true },
      { label: 'Spring Backend ↗', url: 'https://github.com/sadman128/fraudscore-back' },
      { label: 'AI Pipeline ↗', url: 'https://github.com/sadman128/fraudscore-ai' }
    ],
    problem: 'Manual review of suspicious transactions does not scale when risk signals live across multiple attributes. Reviewers need fast risk scores paired with clear visual context.',
    archSvg: `<svg viewBox="0 0 600 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto">
      <defs><marker id="fArr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#60a5fa"/></marker></defs>
      <rect x="14" y="30" width="128" height="58" rx="8" fill="#111521" stroke="rgba(255,255,255,0.16)"/>
      <text x="78" y="55" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">React Dashboard</text>
      <text x="78" y="72" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="JetBrains Mono,monospace">Tailwind · Auth UI</text>
      <path d="M142 59 L174 59" stroke="#60a5fa" stroke-width="1.5" marker-end="url(#fArr)"/>
      <rect x="178" y="30" width="144" height="58" rx="8" fill="#141e35" stroke="#3b82f6"/>
      <text x="250" y="55" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">Spring Boot API</text>
      <text x="250" y="72" text-anchor="middle" fill="#93c5fd" font-size="9" font-family="JetBrains Mono,monospace">Security · JWT · REST</text>
      <path d="M322 59 L354 59" stroke="#60a5fa" stroke-width="1.5" marker-end="url(#fArr)"/>
      <rect x="358" y="30" width="114" height="58" rx="8" fill="#0f2419" stroke="#22c55e"/>
      <text x="415" y="55" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">Scoring Engine</text>
      <text x="415" y="72" text-anchor="middle" fill="#86efac" font-size="9" font-family="JetBrains Mono,monospace">Python · ML</text>
      <path d="M472 59 L496 59" stroke="#60a5fa" stroke-width="1.5" marker-end="url(#fArr)"/>
      <rect x="500" y="30" width="88" height="58" rx="8" fill="#111521" stroke="rgba(255,255,255,0.16)"/>
      <text x="544" y="55" text-anchor="middle" fill="#f4f4f5" font-size="11" font-weight="600" font-family="Inter,sans-serif">MongoDB</text>
      <text x="544" y="72" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="JetBrains Mono,monospace">Risk Logs</text>
    </svg>`,
    decisions: [
      'Protected all scoring and review endpoints with stateless JWT authentication via Spring Security.',
      'Decoupled ML scoring into a Python service so risk logic can iterate independently of the Java API.',
      'Streamlined backend data-processing pipelines to keep risk lookups snappy across large transaction batches.'
    ],
    outcome: 'Clean three-repo separation (frontend, Spring Boot backend, Python AI pipeline) delivering real-time risk scores and analyst-friendly visualizations.'
  },
  aether: {
    eyebrow: '03 / Case Study · Production E-Commerce',
    title: 'AETHER Archive — E-Commerce Platform',
    lead: 'Live production storefront and admin operations suite for a clothing brand, covering catalog browsing, cart/checkout, inventory control, coupons, and sales analytics.',
    tags: ['React', 'TypeScript', 'Node.js', 'Express', 'MySQL', 'Tailwind CSS'],
    links: [
      { label: 'Visit aether.com.bd ↗', url: 'https://aether.com.bd/', live: true },
      { label: 'GitHub Repo ↗', url: 'https://github.com/sadman128/aether-archive' }
    ],
    problem: 'Needed a fast, mobile-first storefront with strong visual presentation plus a practical back-office where non-technical operators can manage SKUs, stock, discounts, and order fulfillment.',
    archSvg: null,
    decisions: [
      'Built customer storefront flows in React + TypeScript with responsive product filtering, persistent cart, and streamlined checkout.',
      'Backed catalog, coupon rules, inventory tracking, and order state transitions with normalized MySQL schemas via Express REST APIs.',
      'Delivered an admin dashboard featuring full product CRUD, low-stock visibility, coupon management, and sales analytics charts.'
    ],
    outcome: 'Deployed and running live at aether.com.bd for real customer traffic and daily store operations.'
  },
  gamestat: {
    eyebrow: '04 / Case Study · Cloud Automation',
    title: 'Game Stat Discord Bot',
    lead: 'Automated Discord bot hosted on AWS EC2 with PM2 process supervision to track server playtime and fetch real-time player statistics from third-party gaming APIs.',
    tags: ['Python', 'discord.py', 'SQLite', 'AWS EC2', 'PM2'],
    links: [
      { label: 'GitHub Repo ↗', url: 'https://github.com/sadman128/game-stat-bot', primary: true }
    ],
    problem: 'Gaming communities wanted automated playtime leaderboards and instant player stat lookups directly inside Discord without manually checking external trackers.',
    archSvg: null,
    decisions: [
      'Persisted server playtime metrics reliably in lightweight SQLite storage with minimal operational overhead.',
      'Integrated third-party gaming APIs with resilient error handling so transient upstream failures never crash the bot.',
      'Deployed on AWS EC2 under PM2 for continuous uptime and automatic process recovery after unexpected exits.'
    ],
    outcome: 'Runs continuously on AWS EC2 with PM2 auto-restart for community playtime tracking.'
  }
};

const drawer = document.getElementById('case-drawer');
const backdrop = document.getElementById('drawer-backdrop');
const drawerEyebrow = document.getElementById('drawer-eyebrow');
const drawerBody = document.getElementById('drawer-body');
const drawerClose = document.getElementById('drawer-close');
let lastTrigger = null;

function openCaseStudy(key, triggerEl) {
  const cs = CASE_STUDIES[key];
  if (!cs || !drawer || !drawerBody) return;
  lastTrigger = triggerEl || document.activeElement;

  drawerEyebrow.textContent = cs.eyebrow;
  const linksHtml = cs.links.map(l => {
    const cls = l.live ? 'work-link live' : l.primary ? 'work-link primary' : 'work-link';
    const dot = l.live ? '<span class="live-dot" aria-hidden="true"></span>' : '';
    return `<a href="${safeUrl(l.url)}" target="_blank" rel="noopener" class="${cls}" style="margin-left:0">${dot}${esc(l.label)}</a>`;
  }).join('');
  const tagsHtml = cs.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('');
  const decisionsHtml = cs.decisions.map(d => `<li>${esc(d)}</li>`).join('');

  drawerBody.innerHTML = `
    <div>
      <h3 class="drawer-title" id="drawer-title">${esc(cs.title)}</h3>
      <p class="drawer-lead">${esc(cs.lead)}</p>
      <div class="tag-row">${tagsHtml}</div>
      <div class="drawer-links">${linksHtml}</div>
    </div>
    ${cs.previewImg ? `<div class="drawer-block"><h4>Live Preview</h4><div class="drawer-shot"><img src="${safeUrl(cs.previewImg)}" alt="${esc(cs.previewAlt || cs.title)}"></div></div>` : ''}
    <div class="drawer-block">
      <h4>The Problem</h4>
      <p>${esc(cs.problem)}</p>
    </div>
    ${cs.archSvg ? `<div class="drawer-block"><h4>System Architecture</h4><div class="drawer-arch">${cs.archSvg}</div></div>` : ''}
    <div class="drawer-block">
      <h4>Key Engineering Decisions</h4>
      <ul class="drawer-list">${decisionsHtml}</ul>
    </div>
    <div class="drawer-block">
      <h4>Outcome</h4>
      <p>${esc(cs.outcome)}</p>
    </div>
  `;

  drawer.classList.add('open');
  backdrop.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('drawer-open');
  drawerBody.scrollTop = 0;
  if (drawerClose) drawerClose.focus();
}

function closeCaseStudy() {
  if (!drawer || !drawer.classList.contains('open')) return;
  drawer.classList.remove('open');
  backdrop.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('drawer-open');
  if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
}

document.querySelectorAll('[data-open-case]').forEach(el => {
  el.addEventListener('click', () => openCaseStudy(el.dataset.openCase, el));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openCaseStudy(el.dataset.openCase, el);
    }
  });
});

if (drawerClose) drawerClose.addEventListener('click', closeCaseStudy);
if (backdrop) backdrop.addEventListener('click', closeCaseStudy);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeCaseStudy();
    if (mobileMenu && mobileMenu.classList.contains('open')) {
      mobileMenu.classList.remove('open');
      if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    }
  }
});

// ============================================================
// ARCHIVE FILTER PILLS
// ============================================================
const filterBtns = document.querySelectorAll('[data-filter-btn]');

function applyArchiveFilter(value) {
  const filter = value.toLowerCase().trim();
  const items = document.querySelectorAll('#project-list [data-filter-item]');
  let visible = 0;
  items.forEach(item => {
    let show = false;
    if (filter === 'all') {
      show = item.dataset.locked === 'true' || parseInt(item.dataset.stars || '0', 10) >= 1;
    } else {
      show = (item.dataset.category || '').toLowerCase() === filter;
    }
    item.classList.toggle('active', show);
    if (show) visible++;
  });
  const emptyEl = document.getElementById('portfolio-empty');
  if (emptyEl) emptyEl.style.display = items.length && visible === 0 ? 'block' : 'none';
}
window.applyArchiveFilter = applyArchiveFilter;

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    applyArchiveFilter(btn.dataset.filterBtn);
  });
});

// ============================================================
// CONTACT FORM — posts to serverless /api/contact (no secrets in browser!)
// ============================================================
const contactForm = document.getElementById('contact-form');
const contactSubmit = document.getElementById('contact-submit');
const formStatus = document.getElementById('form-status');

function showFormStatus(msg, type) {
  if (!formStatus) return;
  formStatus.textContent = msg;
  formStatus.className = `form-status ${type}`;
  formStatus.style.display = 'block';
}

if (contactForm) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = contactForm.fullname.value.trim();
    const email = contactForm.email.value.trim();
    const message = contactForm.message.value.trim();
    const website = contactForm.website.value.trim();

    if (!name || !email || !message) {
      showFormStatus('Please fill in all fields.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormStatus('Please enter a valid email address.', 'error');
      contactForm.email.focus();
      return;
    }

    const span = contactSubmit?.querySelector('span');
    const orig = span?.textContent || 'Send Message';
    if (contactSubmit) contactSubmit.disabled = true;
    if (span) span.textContent = 'Sending…';

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message, website })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send message right now.');
      showFormStatus('Message sent! I will get back to you soon.', 'success');
      contactForm.reset();
    } catch {
      showFormStatus('Message delivery is unavailable right now — please use the Mail button or DM on Discord.', 'error');
    } finally {
      if (contactSubmit) contactSubmit.disabled = false;
      if (span) span.textContent = orig;
    }
  });
}

// Year stamp
const yr = document.getElementById('year');
if (yr) yr.textContent = String(new Date().getFullYear());

// Dynamic view counter (Abacus) — session-deduped so refreshes don't spam /hit
// ponytail: third-party public counter with display offset of 100;
// upgrade path: move to Upstash Redis behind /api/views for owned analytics.
(function initViewCounter() {
  const el = document.getElementById('view-count');
  if (!el) return;
  const BASE_OFFSET = 100;
  const key = 'sadman128-portfolio/views';
  const counted = sessionStorage.getItem('pv_counted') === '1';
  const endpoint = `https://abacus.jasoncameron.dev/${counted ? 'get' : 'hit'}/${key}`;

  fetch(endpoint, { signal: AbortSignal.timeout(4000) })
    .then(r => r.ok ? r.json() : null)
    .then(d => {
      if (!d || typeof d.value !== 'number') return;
      if (!counted) sessionStorage.setItem('pv_counted', '1');
      el.textContent = `${(BASE_OFFSET + d.value).toLocaleString()} views`;
      el.hidden = false;
    })
    .catch(() => {});
})();

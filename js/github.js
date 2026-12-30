'use strict';

const GH_USERNAME = (typeof CONFIG !== 'undefined' && CONFIG.GITHUB_USERNAME) ? CONFIG.GITHUB_USERNAME : 'sadman128';
const GH_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const LANG_COLORS = {
  JavaScript:'#f7df1e', TypeScript:'#3178c6', Java:'#b07219',
  Python:'#3572A5', HTML:'#e34c26', CSS:'#563d7c', Shell:'#89e051',
  Kotlin:'#A97BFF', 'C++':'#f34b7d', C:'#555555', Go:'#00ADD8',
  Rust:'#dea584', PHP:'#777bb4', Ruby:'#701516', Swift:'#F05138',
  Lua:'#3b82f6', Dockerfile:'#384d54', default:'#8b949e'
};
const getLangColor = lang => LANG_COLORS[lang] || LANG_COLORS.default;

const CURATED_DESCS = {
  'dialyra-management-front':  'Next.js & TypeScript console for Dialyra: visual IVR builder, RBAC, monitoring, and call logs.',
  'dialyra-management-back':   'Express.js multi-tenant telephony API with FIFO call queue, SIP capacity control, and MySQL sync.',
  'dialyra-connector':         'PHP storefront connector linking e-commerce orders to Dialyra automated verification calls.',
  'live-voice-bridge':         'Python voice bridge connecting live telephony streams to AI order-verification agents.',
  'fraudscore-web-app':        'Real-time fraud scoring web app built with React.js and Tailwind CSS for transaction risk review.',
  'fraudscore-back':           'Spring Boot backend with JWT authentication and REST APIs for fraud pattern scoring.',
  'fraudscore-ai':             'Machine learning pipeline in Python for transaction risk scoring and anomaly detection.',
  'aether-archive':            'Full-stack production e-commerce platform (aether.com.bd) with storefront and admin analytics.',
  'game-stat-bot':             'Automated Discord stats bot deployed on AWS EC2 with PM2 for 24/7 uptime and auto recovery.',
  'notepad-gg':                'Modern Electron desktop text editor featuring dual-column reading mode for long documents.',
  'library-management-system': 'Java library management system with cataloging, circulation tracking, and member administration.',
  'Task-Manager':              'Task and project tracking system built with Spring Boot, REST APIs, and database persistence.',
  'echochat-sqa':              'Software quality assurance test suite and automation repository for EchoChat.',
  'qb_cargodelivery':          'Cargo delivery and logistics gameplay script built in Lua for FiveM / QBCore.',
  'final-ar-glass':            'Augmented reality web app for virtual glasses fitting using real-time computer vision.',
  'digital-appointment-system':'Patient appointment scheduling and healthcare management system.',
  'stable-diffusion-training': 'Jupyter notebooks and training pipeline for fine-tuning Stable Diffusion models.',
  'leetcode-solve':            'Data structures and algorithmic solutions in Python for competitive programming.',
  'unix-learner-website':      'Interactive cheat-sheet guide for Unix command-line utilities and shell scripting.'
};

const FALLBACK_STATS = { repos: 35, stars: 18 };
const FALLBACK_REPOS = [
  { name: 'dialyra-management-front', stargazerCount: 0, createdAt: '2026-11-01', description: '', url: 'https://github.com/sadman128/dialyra-management-front', forkCount: 0, language: 'TypeScript' },
  { name: 'dialyra-management-back', stargazerCount: 0, createdAt: '2026-11-01', description: '', url: 'https://github.com/sadman128/dialyra-management-back', forkCount: 0, language: 'JavaScript' },
  { name: 'dialyra-connector', stargazerCount: 0, createdAt: '2026-11-01', description: '', url: 'https://github.com/sadman128/dialyra-connector', forkCount: 0, language: 'PHP' },
  { name: 'live-voice-bridge', stargazerCount: 0, createdAt: '2026-11-01', description: '', url: 'https://github.com/sadman128/live-voice-bridge', forkCount: 0, language: 'Python' },
  { name: 'fraudscore-web-app', stargazerCount: 0, createdAt: '2026-06-01', description: '', url: 'https://github.com/sadman128/fraudscore-web-app', forkCount: 0, language: 'JavaScript' },
  { name: 'fraudscore-back', stargazerCount: 0, createdAt: '2026-06-01', description: '', url: 'https://github.com/sadman128/fraudscore-back', forkCount: 0, language: 'Java' },
  { name: 'fraudscore-ai', stargazerCount: 0, createdAt: '2026-06-01', description: '', url: 'https://github.com/sadman128/fraudscore-ai', forkCount: 0, language: 'Python' },
  { name: 'aether-archive', stargazerCount: 0, createdAt: '2026-05-01', description: '', url: 'https://github.com/sadman128/aether-archive', forkCount: 0, language: 'TypeScript' },
  { name: 'game-stat-bot', stargazerCount: 0, createdAt: '2025-10-01', description: '', url: 'https://github.com/sadman128/game-stat-bot', forkCount: 0, language: 'Python' },
  { name: 'notepad-gg', stargazerCount: 0, createdAt: '2026-05-01', description: '', url: 'https://github.com/sadman128/notepad-gg', forkCount: 0, language: 'JavaScript' }
];

// Public APIs only — zero token exposed on client.
// ponytail: unauthenticated GitHub REST is 60 req/hr/IP (mitigated with 6h cache + stale fallback)
// and contributions are public-only; upgrade path: proxy GraphQL via Vercel serverless endpoint.
async function fetchRepos() {
  const cacheKey = `gh_repos_v2_${GH_USERNAME}`;
  const cached = readCache(cacheKey, GH_CACHE_TTL);
  if (cached) return { repos: cached, live: true };

  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(GH_USERNAME)}/repos?per_page=100&type=owner&sort=created`);
  if (!res.ok) throw new Error(`GitHub repos ${res.status}`);
  const repos = (await res.json())
    .filter(r => !r.fork)
    .map(r => ({
      name: r.name,
      stargazerCount: r.stargazers_count || 0,
      createdAt: r.created_at,
      description: r.description || '',
      url: r.html_url,
      homepage: r.homepage || '',
      forkCount: r.forks_count || 0,
      language: r.language || null
    }));
  writeCache(cacheKey, repos);
  try { localStorage.setItem(`gh_repos_stale_${GH_USERNAME}`, JSON.stringify(repos)); } catch {}
  return { repos, live: true };
}

async function fetchContributions() {
  const cacheKey = `gh_contribs_v2_${GH_USERNAME}`;
  const cached = readCache(cacheKey, GH_CACHE_TTL);
  if (cached) return cached;

  const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(GH_USERNAME)}?y=last`);
  if (!res.ok) throw new Error(`Contributions ${res.status}`);
  const data = await res.json();
  const cal = {
    totalContributions: data.total?.lastYear || 0,
    days: (data.contributions || []).map(d => ({ date: d.date, count: d.count || 0 }))
  };
  writeCache(cacheKey, cal);
  return cal;
}

// Local YYYY-MM-DD (fixes UTC midnight drift in UTC+6!)
function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function renderHeatmap(cal) {
  const container = document.getElementById('contribution-graph');
  if (!container) return;

  const today = new Date();
  const todayStr = localDateStr(today);
  const sunday = new Date(today);
  sunday.setDate(today.getDate() - today.getDay());
  const start = new Date(sunday);
  start.setDate(sunday.getDate() - 52 * 7);

  const counts = new Map();
  (cal.days || []).forEach(d => counts.set(d.date, d.count));

  const weeks = [];
  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      const str = localDateStr(dt);
      const n = str > todayStr ? 0 : (counts.get(str) || 0);
      const lvl = n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 8 ? 3 : 4;
      week.push({ date: str, count: n, level: lvl, future: str > todayStr });
    }
    weeks.push(week);
  }

  const monthLabels = [];
  let lastM = -1;
  weeks.forEach((wk, wi) => {
    const m = new Date(wk[0].date + 'T00:00:00').getMonth();
    if (m !== lastM) {
      const prev = monthLabels[monthLabels.length - 1];
      if (!prev || wi - prev.wi >= 2) monthLabels.push({ wi, name: MONTH_NAMES[m], x: 34 + wi * 15 });
      lastM = m;
    }
  });

  const W = 34 + 53 * 15 + 6;
  let svg = `<svg class="gh-contrib-svg" viewBox="0 0 ${W} 132" role="img" aria-label="GitHub contribution heatmap for the last year">`;
  monthLabels.forEach(ml => { svg += `<text x="${ml.x}" y="12" class="gh-svg-month">${ml.name}</text>`; });
  svg += `<text x="26" y="48" class="gh-svg-wday" text-anchor="end">Mon</text>
          <text x="26" y="78" class="gh-svg-wday" text-anchor="end">Wed</text>
          <text x="26" y="108" class="gh-svg-wday" text-anchor="end">Fri</text>`;

  weeks.forEach((wk, wi) => wk.forEach((day, di) => {
    if (day.future) return;
    const prettyDate = new Date(day.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const label = day.count === 0 ? `No contributions on ${prettyDate}` : `${day.count} contribution${day.count !== 1 ? 's' : ''} on ${prettyDate}`;
    svg += `<rect x="${34 + wi * 15}" y="${22 + di * 15}" width="12" height="12" rx="2.5" class="gh-svg-cell" data-level="${day.level}"><title>${esc(label)}</title></rect>`;
  }));
  svg += '</svg>';
  container.innerHTML = svg;

  // Streak computed strictly in local time (matches heatmap cells)
  let streak = 0;
  const chk = new Date(today);
  let cs = localDateStr(chk);
  if (!counts.get(cs)) {
    chk.setDate(chk.getDate() - 1);
    cs = localDateStr(chk);
  }
  while (counts.get(cs)) {
    streak++;
    chk.setDate(chk.getDate() - 1);
    cs = localDateStr(chk);
  }

  const el = id => document.getElementById(id);
  if (el('gh-commits')) el('gh-commits').textContent = cal.totalContributions.toLocaleString();
  if (el('gh-streak')) el('gh-streak').textContent = String(streak);
}

function category(repo) {
  const lang = (repo.language || '').toLowerCase();
  const name = repo.name.toLowerCase();
  if (lang === 'java' || name.includes('-back') && name.includes('fraud') || name.includes('library') || name.includes('task-manager')) return 'java';
  if (lang === 'javascript' || lang === 'typescript' || name.includes('aether') || name.includes('notepad') || name.includes('-web-app') || name.includes('dialyra-management')) return 'javascript';
  if (lang === 'python' || lang === 'jupyter notebook' || name.includes('fraudscore-ai') || name.includes('game-stat') || name.includes('leetcode') || name.includes('voice-bridge')) return 'python';
  return 'others';
}

function renderProjects(repos, isFallback = false) {
  const list = document.getElementById('project-list');
  if (!list) return;

  const LOCKED = [
    'dialyra-management-front',
    'dialyra-management-back',
    'fraudscore-web-app',
    'aether-archive',
    'game-stat-bot',
    'notepad-gg'
  ];
  const byName = Object.fromEntries(repos.map(r => [r.name, r]));
  const locked = LOCKED.map(n => byName[n]).filter(Boolean);
  const usedSet = new Set(locked.map(r => r.name));
  const rest = repos
    .filter(r => !usedSet.has(r.name))
    .sort((a, b) => (b.stargazerCount - a.stargazerCount) || (new Date(b.createdAt) - new Date(a.createdAt)));
  const ordered = [...locked, ...rest];

  const totalStars = isFallback
    ? FALLBACK_STATS.stars
    : repos.reduce((sum, r) => sum + r.stargazerCount, 0);
  const totalRepos = isFallback ? FALLBACK_STATS.repos : repos.length;

  list.innerHTML = ordered.map(repo => {
    const isLocked = usedSet.has(repo.name);
    const cat = category(repo);
    const lang = repo.language || (cat === 'javascript' ? 'JavaScript' : cat === 'java' ? 'Java' : cat === 'python' ? 'Python' : '');
    const color = getLangColor(lang);
    const desc = CURATED_DESCS[repo.name] || (repo.description && repo.description.length > 10 ? repo.description : (lang ? `${lang} repository by Sadman Hossain Sajid.` : 'Project repository by Sadman Hossain Sajid.'));
    const href = safeUrl(repo.url, `https://github.com/${GH_USERNAME}`);
    const isVisible = isLocked || repo.stargazerCount >= 1;

    return `
      <a href="${href}" target="_blank" rel="noopener" class="repo-card${isVisible ? ' active' : ''}" data-filter-item data-category="${cat}" data-stars="${repo.stargazerCount}" data-locked="${isLocked}">
        <div class="repo-top">
          <span class="repo-name">${esc(repo.name)}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text-3)"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
        </div>
        <p class="repo-desc">${esc(desc)}</p>
        <div class="repo-meta">
          ${lang ? `<span class="repo-lang"><span class="lang-dot" style="background:${color}"></span>${esc(lang)}</span>` : ''}
          ${repo.stargazerCount > 0 ? `<span class="repo-stat">★ ${repo.stargazerCount}</span>` : ''}
          ${repo.forkCount > 0 ? `<span class="repo-stat">⑂ ${repo.forkCount}</span>` : ''}
        </div>
      </a>`;
  }).join('');

  if (typeof window.applyArchiveFilter === 'function') window.applyArchiveFilter('all');

  const el = id => document.getElementById(id);
  if (el('gh-repos')) el('gh-repos').textContent = String(totalRepos);
  if (el('gh-stars')) el('gh-stars').textContent = String(totalStars);
  if (el('hero-repos')) el('hero-repos').textContent = String(totalRepos);
  if (el('hero-stars')) el('hero-stars').textContent = String(totalStars);
}

fetchRepos()
  .then(({ repos }) => renderProjects(repos, false))
  .catch(() => {
    try {
      const stale = JSON.parse(localStorage.getItem(`gh_repos_stale_${GH_USERNAME}`) || 'null');
      if (Array.isArray(stale) && stale.length) return renderProjects(stale, false);
    } catch {}
    renderProjects(FALLBACK_REPOS, true);
  });

fetchContributions()
  .then(renderHeatmap)
  .catch(() => {
    const g = document.getElementById('contribution-graph');
    if (g) {
      g.innerHTML = `<div class="fallback-msg"><span>Contribution graph temporarily unavailable.</span><a href="https://github.com/${encodeURIComponent(GH_USERNAME)}" target="_blank" rel="noopener" class="panel-link">View on GitHub ↗</a></div>`;
    }
  });

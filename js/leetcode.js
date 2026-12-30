'use strict';

const LC_USERNAME = (typeof CONFIG !== 'undefined' && CONFIG.LEETCODE_USERNAME) ? CONFIG.LEETCODE_USERNAME : 'sadman_hossain_sajid';
const LC_CACHE_TTL = 6 * 60 * 60 * 1000;

async function fetchLeetCodeStats() {
  const cacheKey = `lc_stats_v2_${LC_USERNAME}`;
  const cached = readCache(cacheKey, LC_CACHE_TTL);
  if (cached) return cached;

  const endpoints = [
    `https://alfa-leetcode-api.onrender.com/userProfile/${encodeURIComponent(LC_USERNAME)}`,
    `https://leetcode-api-faisalshohag.vercel.app/${encodeURIComponent(LC_USERNAME)}`,
    `https://leetcode-badge.vercel.app/api/users/${encodeURIComponent(LC_USERNAME)}`
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (!res.ok) continue;
      const d = await res.json();
      if (d && (d.totalSolved !== undefined || d.solved !== undefined)) {
        writeCache(cacheKey, d);
        return d;
      }
    } catch { /* try next mirror */ }
  }
  return null;
}

function renderLeetCodeCard(d) {
  const card = document.getElementById('leetcode-card');
  if (!card) return;

  const totalSolved    = Number(d.totalSolved    ?? d.solved ?? 0);
  const totalQuestions = Number(d.totalQuestions ?? d.total  ?? 0);
  const easySolved     = Number(d.easySolved     ?? 0);
  const totalEasy      = Number(d.totalEasy      ?? 0);
  const mediumSolved   = Number(d.mediumSolved   ?? 0);
  const totalMedium    = Number(d.totalMedium    ?? 0);
  const hardSolved     = Number(d.hardSolved     ?? 0);
  const totalHard      = Number(d.totalHard      ?? 0);

  const pct = (a, b) => b > 0 ? Math.min(100, (a / b) * 100).toFixed(1) : '0.0';

  const box = (cls, label, solved, total) => `
    <div class="lc-card ${cls}">
      <div class="lc-card-top"><span>${label}</span><span>${pct(solved, total)}%</span></div>
      <div class="lc-num">${solved}<small>/ ${total || '—'}</small></div>
      <div class="lc-bar"><i style="width:${pct(solved, total)}%"></i></div>
    </div>`;

  card.innerHTML = `<div class="lc-grid">
    ${box('', 'Total Solved', totalSolved, totalQuestions)}
    ${box('easy', 'Easy', easySolved, totalEasy)}
    ${box('med', 'Medium', mediumSolved, totalMedium)}
    ${box('hard', 'Hard', hardSolved, totalHard)}
  </div>`;
}

async function initLeetCode() {
  const stats = await fetchLeetCodeStats();
  if (stats) {
    renderLeetCodeCard(stats);
  } else {
    const card = document.getElementById('leetcode-card');
    if (card) {
      card.innerHTML = `<div class="fallback-msg"><span>Live LeetCode mirror is sleeping right now.</span><a href="https://leetcode.com/u/${encodeURIComponent(LC_USERNAME)}/" target="_blank" rel="noopener" class="panel-link">Open LeetCode profile ↗</a></div>`;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLeetCode);
} else {
  initLeetCode();
}

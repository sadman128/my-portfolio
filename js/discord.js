'use strict';
/**
 * discord.js — Pulls maximum live profile fidelity from Discord (dcdn + Lanyard):
 * - Animated/static Nitro banner image or banner_color
 * - Nitro theme_colors 2-color gradient border & surface tint
 * - Avatar + animated avatar decoration preset
 * - Display name, username, pronouns, optional clan pill (null-safe)
 * - Official badges (icon hash + simple_icon_url SVG)
 * - Custom status, About Me (real bio), Member Since (snowflake)
 * - Connected accounts (GitHub, Facebook, Steam, etc. with verified icon)
 * - Live Current Activity / Spotify with live elapsed timer
 * All dynamic strings are strictly escaped via esc() / safeUrl().
 */

const DISCORD_USER_ID = (typeof CONFIG !== 'undefined' && CONFIG.DISCORD_USER_ID) ? CONFIG.DISCORD_USER_ID : '634826720293290004';
const LANYARD_WS = 'wss://api.lanyard.rest/socket';
const LANYARD_REST = `https://api.lanyard.rest/v1/users/${encodeURIComponent(DISCORD_USER_ID)}`;
const DCDN_PROFILE_REST = `https://dcdn.dstn.to/profile/${encodeURIComponent(DISCORD_USER_ID)}`;

const BADGE_ORDER = [
  'premium', 'hypesquad_house_1', 'hypesquad_house_2', 'hypesquad_house_3',
  'legacy_username', 'quest_completed', 'orb_profile_badge',
  'account_age', 'game_variety', 'game_time', 'streaming', 'april_fools_2026'
];

const DEFAULT_PROFILE = {
  username: 'kenji.xx',
  global_name: 'KENJI',
  pronouns: 'y = mx + c',
  member_since: 'Oct 19, 2019',
  avatar: 'da10dfec1da6e3ba152b96a8a9106ac4',
  status: 'idle',
  badges: []
};

let ws = null;
let heartbeatInterval = null;
let activityTimer = null;
let cachedDcdnData = null;
let lastLanyardData = null;

function intToHex(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return '#' + (n & 0xffffff).toString(16).padStart(6, '0');
}

function formatElapsed(startMs) {
  if (!startMs) return '';
  const sec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = v => String(v).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)} elapsed` : `${pad(m)}:${pad(s)} elapsed`;
}

function parseCustomStatus(activities) {
  if (!Array.isArray(activities)) return null;
  const custom = activities.find(a => a.type === 4 || a.name === 'Custom Status');
  if (!custom) return null;
  let text = '';
  if (custom.emoji && custom.emoji.name) text += custom.emoji.name + ' ';
  if (custom.state) text += custom.state;
  return text.trim() || null;
}

function parseMainActivity(activities, spotify) {
  if (spotify && spotify.song) {
    return {
      type: 'Listening to Spotify',
      name: spotify.song,
      details: spotify.artist ? `by ${spotify.artist}` : '',
      state: spotify.album ? `on ${spotify.album}` : '',
      image: spotify.album_art_url ? safeUrl(spotify.album_art_url) : null,
      startMs: spotify.timestamps?.start || null
    };
  }
  if (!Array.isArray(activities)) return null;
  const act = activities.find(a => a.type !== 4 && a.name !== 'Custom Status');
  if (!act) return null;

  let typeLabel = 'Playing';
  if (act.type === 1) typeLabel = 'Streaming';
  else if (act.type === 2) typeLabel = 'Listening to';
  else if (act.type === 3) typeLabel = 'Watching';
  else if (act.type === 5) typeLabel = 'Competing in';

  let imgUrl = null;
  if (act.assets && act.assets.large_image) {
    if (act.assets.large_image.startsWith('mp:external/')) {
      imgUrl = safeUrl('https://media.discordapp.net/' + act.assets.large_image.replace('mp:', ''));
    } else if (act.application_id) {
      imgUrl = safeUrl(`https://cdn.discordapp.com/app-assets/${encodeURIComponent(act.application_id)}/${encodeURIComponent(act.assets.large_image)}.png`);
    }
  }

  return {
    type: typeLabel,
    name: act.name,
    details: act.details || '',
    state: act.state || '',
    image: imgUrl,
    startMs: act.timestamps?.start || null
  };
}

function renderStatusBadge(status) {
  if (status === 'idle') {
    return `<span class="discord-avatar-status idle" title="Idle"><svg viewBox="0 0 16 16" width="12" height="12"><path fill="#f0b232" d="M11.5 9.8A5.5 5.5 0 0 1 4.2 2.5a6.5 6.5 0 1 0 7.3 7.3z"/></svg></span>`;
  }
  if (status === 'online') return `<span class="discord-avatar-status online" title="Online"></span>`;
  if (status === 'dnd') return `<span class="discord-avatar-status dnd" title="Do Not Disturb"><span class="dnd-bar"></span></span>`;
  return `<span class="discord-avatar-status offline" title="Offline"></span>`;
}

function formatDiscordBio(text) {
  if (!text) return '';
  return esc(text)
    .replace(/(https?:\/\/[^\s&<>"']+)/g, m => `<a href="${safeUrl(m)}" target="_blank" rel="noopener" class="discord-bio-link">${m}</a>`)
    .replace(/\n/g, '<br>');
}

function connectionIcon(type) {
  if (type === 'github') return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.13v3.16c0 .31.21.67.8.55A11.5 11.5 0 0 0 12 .5Z"/></svg>`;
  if (type === 'facebook') return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z"/></svg>`;
  if (type === 'steam') return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-9.95 9.05l5.35 2.21a2.84 2.84 0 0 1 1.6-.49l2.4-3.48V9.24a3.8 3.8 0 1 1 3.8 3.8h-.09l-3.42 2.44v.12a2.85 2.85 0 0 1-5.65.56l-3.82-1.58A10 10 0 1 0 12 2Zm-3.15 15.17 1.38.57a2.14 2.14 0 0 0 3.92-.82 2.13 2.13 0 0 0-2.8-2.02l1.43.59a1.57 1.57 0 1 1-1.2 2.9l-2.73-1.22ZM15.2 6.7a2.54 2.54 0 1 0 0 5.08 2.54 2.54 0 0 0 0-5.08Zm0 4.44a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8Z"/></svg>`;
  return `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
}

function connectionUrl(c) {
  if (c.type === 'github') return safeUrl(`https://github.com/${encodeURIComponent(c.name)}`);
  if (c.type === 'steam' && c.id) return safeUrl(`https://steamcommunity.com/profiles/${encodeURIComponent(c.id)}`);
  if (c.type === 'facebook') return safeUrl('https://www.facebook.com/sadmanhossain1282/');
  return '';
}

function renderDiscordProfile() {
  const card = document.getElementById('discord-card');
  if (!card) return;

  const dUser = cachedDcdnData?.user || {};
  const dProfile = cachedDcdnData?.user_profile || {};
  const lUser = lastLanyardData?.discord_user || {};

  // Real Nitro theme gradient colors (when present)
  const themeColors = dProfile.theme_colors;
  if (Array.isArray(themeColors) && themeColors.length === 2) {
    const c1 = intToHex(themeColors[0]);
    const c2 = intToHex(themeColors[1]);
    if (c1 && c2) {
      card.style.setProperty('--dc-theme-1', c1);
      card.style.setProperty('--dc-theme-2', c2);
      card.classList.add('has-theme');
    }
  } else {
    card.classList.remove('has-theme');
  }

  // Real animated/static banner image or color
  const bannerHash = dUser.banner || dProfile.banner || null;
  const bannerUrl = bannerHash
    ? safeUrl(`https://cdn.discordapp.com/banners/${encodeURIComponent(DISCORD_USER_ID)}/${encodeURIComponent(bannerHash)}.${bannerHash.startsWith('a_') ? 'gif' : 'png'}?size=600`)
    : '';
  const bannerBg = dUser.banner_color || intToHex(dProfile.accent_color) || '#5865f2';
  const bannerStyle = bannerUrl
    ? `background: ${esc(bannerBg)} url('${bannerUrl}') center/cover no-repeat;`
    : `background: ${esc(bannerBg)};`;

  // Avatar + real Discord avatar decoration overlay
  const avatarHash = lUser.avatar || dUser.avatar || DEFAULT_PROFILE.avatar;
  const avatarUrl = avatarHash
    ? safeUrl(`https://cdn.discordapp.com/avatars/${encodeURIComponent(DISCORD_USER_ID)}/${encodeURIComponent(avatarHash)}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}?size=256`, './dp-avatar.jpg')
    : './dp-avatar.jpg';
  const decoAsset = lUser.avatar_decoration_data?.asset || dUser.avatar_decoration_data?.asset || null;
  const decoUrl = decoAsset
    ? safeUrl(`https://cdn.discordapp.com/avatar-decoration-presets/${encodeURIComponent(decoAsset)}.png?size=160&passthrough=true`)
    : '';

  const aboutMe = (dProfile.bio || dUser.bio || lastLanyardData?.kv?.about_me || lastLanyardData?.kv?.bio || '').trim();
  const status = lastLanyardData?.discord_status || DEFAULT_PROFILE.status;
  const customStatus = parseCustomStatus(lastLanyardData?.activities);
  const activity = parseMainActivity(lastLanyardData?.activities, lastLanyardData?.spotify);

  const displayName = dUser.global_name || lUser.display_name || DEFAULT_PROFILE.global_name;
  const username = dUser.username || lUser.username || DEFAULT_PROFILE.username;
  const pronouns = dProfile.pronouns || DEFAULT_PROFILE.pronouns;

  // Clan pill — only show if live profile actually has a clan
  const clan = dUser.clan || dUser.primary_guild || null;
  const clanTag = clan?.tag || '';
  const clanBadgeUrl = (clan?.badge && clan?.identity_guild_id)
    ? safeUrl(`https://cdn.discordapp.com/clan-badges/${encodeURIComponent(clan.identity_guild_id)}/${encodeURIComponent(clan.badge)}.png?size=32`)
    : '';

  // All real Discord badges
  const rawBadges = Array.isArray(cachedDcdnData?.badges) ? cachedDcdnData.badges : DEFAULT_PROFILE.badges;
  const badgesHtml = [...rawBadges]
    .sort((a, b) => {
      const ia = BADGE_ORDER.indexOf(a.id);
      const ib = BADGE_ORDER.indexOf(b.id);
      return (ia !== -1 ? ia : 99) - (ib !== -1 ? ib : 99);
    })
    .map(b => {
      const url = b.icon
        ? safeUrl(`https://cdn.discordapp.com/badge-icons/${encodeURIComponent(b.icon)}.png`)
        : safeUrl(b.simple_icon_url || '');
      if (!url) return '';
      const title = b.description || b.id || 'Badge';
      return `<div class="discord-badge-item" title="${esc(title)}"><img src="${url}" alt="${esc(title)}" loading="lazy"></div>`;
    }).join('');

  // Connected accounts (verified GitHub, Facebook, Steam, etc.)
  const connections = Array.isArray(cachedDcdnData?.connected_accounts) ? cachedDcdnData.connected_accounts : [];
  const connHtml = connections.length ? `
    <div class="discord-inner-divider"></div>
    <div class="discord-section">
      <div class="discord-section-title">CONNECTIONS</div>
      <div class="discord-connections">
        ${connections.map(c => {
          const href = connectionUrl(c);
          const inner = `${connectionIcon(c.type)}<span>${esc(c.name)}</span>${c.verified ? `<svg class="dc-verified" width="12" height="12" viewBox="0 0 24 24" fill="#23a55a" aria-label="Verified"><path d="M12 2 9.2 4.3 5.6 4 4.3 7.4 1.5 9.8l1.2 3.5-1.2 3.5 2.8 2.4 1.3 3.4 3.6-.3L12 22l2.8-2.3 3.6.3 1.3-3.4 2.8-2.4-1.2-3.5 1.2-3.5-2.8-2.4-1.3-3.4-3.6.3L12 2Zm-1.1 13.7-3.4-3.4 1.4-1.4 2 2 4.5-4.5 1.4 1.4-5.9 5.9Z"/></svg>` : ''}`;
          return href
            ? `<a href="${href}" target="_blank" rel="noopener" class="discord-conn-pill" title="${esc(c.type)}">${inner}</a>`
            : `<span class="discord-conn-pill" title="${esc(c.type)}">${inner}</span>`;
        }).join('')}
      </div>
    </div>` : '';

  let memberSince = DEFAULT_PROFILE.member_since;
  if (cachedDcdnData?.user?.id) {
    try {
      const ts = Number((BigInt(cachedDcdnData.user.id) >> 22n) + 1420070400000n);
      memberSince = new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch { /* keep default */ }
  }

  clearInterval(activityTimer);
  const elapsedText = activity?.startMs ? formatElapsed(activity.startMs) : '';

  card.innerHTML = `
    <div class="discord-banner" style="${bannerStyle}"></div>
    <div class="discord-profile-body">
      <div class="discord-top-row">
        <div class="discord-avatar-wrap">
          <img class="discord-avatar-img" src="${avatarUrl}" alt="${esc(displayName)}" onerror="this.onerror=null;this.src='./dp-avatar.jpg'">
          ${decoUrl ? `<img class="discord-avatar-deco" src="${decoUrl}" alt="" aria-hidden="true">` : ''}
          ${renderStatusBadge(status)}
        </div>
        ${badgesHtml ? `<div class="discord-badges-container">${badgesHtml}</div>` : ''}
      </div>

      <div class="discord-user-header">
        <div class="discord-name-row">
          <span class="discord-display-name">${esc(displayName)}</span>
          ${clanTag ? `<span class="discord-clan-pill">${clanBadgeUrl ? `<img src="${clanBadgeUrl}" alt="${esc(clanTag)}">` : ''}<span>${esc(clanTag)}</span></span>` : ''}
        </div>
        <div class="discord-handle-row">
          <span class="discord-username">${esc(username)}</span>
          ${pronouns ? `<span class="discord-dot-sep">•</span><span class="discord-pronouns">${esc(pronouns)}</span>` : ''}
        </div>
        ${customStatus ? `<div class="discord-custom-status-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>${esc(customStatus)}</span></div>` : ''}
      </div>

      <div class="discord-inner-card">
        ${aboutMe ? `<div class="discord-section"><div class="discord-section-title">ABOUT ME</div><div class="discord-section-desc">${formatDiscordBio(aboutMe)}</div></div><div class="discord-inner-divider"></div>` : ''}
        <div class="discord-section">
          <div class="discord-section-title">MEMBER SINCE</div>
          <div class="discord-section-desc">${esc(memberSince)}</div>
        </div>
        ${activity ? `
          <div class="discord-inner-divider"></div>
          <div class="discord-section">
            <div class="discord-section-title">CURRENT ACTIVITY</div>
            <div class="discord-activity-card">
              ${activity.image
                ? `<img src="${activity.image}" alt="${esc(activity.name)}" class="discord-activity-img">`
                : `<div class="discord-activity-icon-box"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h4m-2-2v4m7-2h.01M18 11h.01"/></svg></div>`
              }
              <div class="discord-activity-info">
                <span class="discord-act-type">${esc(activity.type)}</span>
                <span class="discord-act-name">${esc(activity.name)}</span>
                ${activity.details ? `<span class="discord-act-sub">${esc(activity.details)}</span>` : ''}
                ${activity.state ? `<span class="discord-act-sub">${esc(activity.state)}</span>` : ''}
                ${elapsedText ? `<span class="discord-act-time" id="dc-elapsed">${esc(elapsedText)}</span>` : ''}
              </div>
            </div>
          </div>` : ''}
        ${connHtml}
      </div>

      <a href="https://discord.com/users/${encodeURIComponent(DISCORD_USER_ID)}" target="_blank" rel="noopener" class="discord-dm-btn">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
        <span>Direct Message</span>
      </a>
    </div>`;

  if (activity?.startMs) {
    activityTimer = setInterval(() => {
      const el = document.getElementById('dc-elapsed');
      if (el) el.textContent = formatElapsed(activity.startMs);
    }, 1000);
  }
}

async function fetchFullProfile() {
  try {
    const [lanyardRes, dcdnRes] = await Promise.all([
      fetch(LANYARD_REST, { signal: AbortSignal.timeout(4500) }).then(r => r.json()).catch(() => null),
      fetch(DCDN_PROFILE_REST, { signal: AbortSignal.timeout(4500) }).then(r => r.json()).catch(() => null)
    ]);
    if (dcdnRes && dcdnRes.user) cachedDcdnData = dcdnRes;
    if (lanyardRes && lanyardRes.success) lastLanyardData = lanyardRes.data;
  } finally {
    renderDiscordProfile();
  }
}

function connectLanyard() {
  try { ws = new WebSocket(LANYARD_WS); } catch { return; }
  ws.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.op === 1) {
        heartbeatInterval = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op: 3 }));
        }, msg.d.heartbeat_interval);
        ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: DISCORD_USER_ID } }));
      } else if (msg.op === 0 && msg.d?.discord_user) {
        lastLanyardData = msg.d;
        renderDiscordProfile();
      }
    } catch { /* ignore malformed frame */ }
  });
  ws.addEventListener('close', () => {
    clearInterval(heartbeatInterval);
    setTimeout(connectLanyard, 10000);
  });
}

function initDiscord() {
  renderDiscordProfile();
  fetchFullProfile().then(connectLanyard);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initDiscord);
} else {
  initDiscord();
}

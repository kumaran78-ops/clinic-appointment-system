/* Shared helpers used by every page */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const API_BASE_URL = 'https://clinic-appointment-system-rbua.onrender.com';
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function api(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };

  if (localStorage.getItem('token')) {
    headers.Authorization = 'Bearer ' + localStorage.getItem('token');
  }

  const fullUrl = url.startsWith('http')
    ? url
    : `${API_BASE_URL}${url}`;

  const res = await fetch(fullUrl, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && !url.startsWith('/api/auth/login')) {
    clearSession();
    location.href = '/index.html';
  }

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Try again.');
  }

  return data;
}

function clearSession() { localStorage.removeItem('token'); localStorage.removeItem('user'); }
async function logout() { try { await api('POST', '/api/auth/logout'); } catch (e) { /* ignore */ } clearSession(); location.href = '/index.html'; }

function toast(msg, type) {
  let box = $('#toast');
  if (!box) { box = document.createElement('div'); box.id = 'toast'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast' + (type === 'err' ? ' err' : '');
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3500);
}

/* Redirect to login if not signed in as the right role */
function guard(role) {
  const u = JSON.parse(localStorage.getItem('user') || 'null');
  if (!localStorage.getItem('token') || !u || u.role !== role) { location.href = '/index.html'; return null; }
  const n = $('#userName'); if (n) n.textContent = u.name;
  const lo = $('#logoutBtn'); if (lo) lo.onclick = logout;
  return u;
}

function initTabs(onChange) {
  const btns = $$('.tabs button');
  const show = (name) => {
    btns.forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => { p.hidden = p.id !== 'tab-' + name; });
    if (onChange) onChange(name);
  };
  btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  show(btns[0].dataset.tab);
  return show;
}

function localDate(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fmtDate(d) { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
function fmtTime(t) { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; }
function badge(s) { return `<span class="badge ${esc(s)}">${esc(s)}</span>`; }
function initials(name) { return name.replace(/^Dr\.?\s*/i, '').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase(); }
function scheduleText(s) {
  if (!s) return 'Schedule not set';
  return `${s.days.map((d) => DAY_NAMES[d]).join(', ')} | ${fmtTime(s.start)} - ${fmtTime(s.end)} | ${s.slotMinutes} min slots`;
}
function topbar(role, tabsHtml) {
  return `<header class="topbar">
    <div class="brand"><span class="cross" aria-hidden="true">+</span> CarePoint Clinic</div>
    <nav class="tabs" aria-label="Sections">${tabsHtml}</nav>
    <div class="user"><span id="userName"></span><span class="role">${role}</span>
    <button class="btn ghost sm" id="logoutBtn">Logout</button></div></header>`;
}

/* ---------- visual helpers ---------- */
const ICON = {
  mail: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  hospital: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 9h5a1 1 0 0 1 1 1v11M2 21h20M8 8h2M8 12h2M8 16h2"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
};

function hashStr(s) { return [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); }

function bandColors(seed) {
  const pairs = [['#0d7c80', '#15a5a1'], ['#1d5fa8', '#3b8fd9'], ['#5b4bb7', '#8b7be0'], ['#c2573a', '#ec8a5f'], ['#237a52', '#4cb985']];
  return pairs[hashStr(seed) % pairs.length];
}

/* Doctor avatar drawn with SVG (white coat, stethoscope) - no image files needed */
function avatarSvg(seed) {
  const h = hashStr(seed);
  const skin = ['#f5d0b0', '#e4b08a', '#c98f65', '#a86b47'][h % 4];
  const hair = ['#2b2118', '#4a3224', '#1c1c1c', '#6b4b32'][(h >> 3) % 4];
  const bg = ['#d8efee', '#e3ecfa', '#fbe7df', '#e9e4f6'][(h >> 5) % 4];
  const long = (h >> 2) % 2 === 0;
  return `<svg viewBox="0 0 80 80" aria-hidden="true">
    <rect width="80" height="80" fill="${bg}"/>
    ${long ? `<path d="M24 36c0-16 7-22 16-22s16 6 16 22v18H24z" fill="${hair}"/>` : ''}
    <path d="M10 82c0-18 13-27 30-27s30 9 30 27z" fill="#fff"/>
    <path d="M33 56l7 13 7-13" fill="#e8f3f3" stroke="#cfe0e0" stroke-width="1"/>
    <rect x="35" y="46" width="10" height="12" rx="4" fill="${skin}"/>
    <ellipse cx="40" cy="34" rx="12" ry="14" fill="${skin}"/>
    <path d="M28 33c0-11 5-15 12-15s12 4 12 15c-3-5-8-7-12-7s-9 2-12 7z" fill="${hair}"/>
    <circle cx="35.5" cy="36" r="1.4" fill="#2b2118"/><circle cx="44.5" cy="36" r="1.4" fill="#2b2118"/>
    <path d="M36.5 42q3.5 3 7 0" fill="none" stroke="#7a4a35" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M29 58c-3 12 3 17 11 17" fill="none" stroke="#0d7c80" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="40" cy="75" r="3" fill="#0d7c80"/>
    <rect x="49" y="62" width="9" height="2.6" rx="1.3" fill="#0d7c80"/><rect x="52.2" y="58.8" width="2.6" height="9" rx="1.3" fill="#0d7c80"/>
  </svg>`;
}

/* "Available today" / "Next: Mon" from the doctor's schedule */
function availability(s) {
  if (!s) return { today: false, text: 'Schedule not set' };
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  const [eh, em] = s.end.split(':').map(Number);
  if (s.days.includes(now.getDay()) && mins < eh * 60 + em) return { today: true, text: 'Available today' };
  for (let i = 1; i <= 7; i++) {
    const d = (now.getDay() + i) % 7;
    if (s.days.includes(d)) return { today: false, text: 'Next: ' + (i === 1 ? 'Tomorrow' : DAY_NAMES[d]) };
  }
  return { today: false, text: 'Not available' };
}

/* Number count-up for dashboard stats */
function setNum(sel, n) {
  const el = $(sel); if (!el) return;
  n = Number(n) || 0;
  const from = Number(el.dataset.v || 0);
  el.dataset.v = n;
  if (from === n || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = n; return; }
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(from + (n - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Animated "booked" confirmation popup */
function showSuccess(title, sub) {
  const o = document.createElement('div');
  o.className = 'success-overlay';
  o.innerHTML = `<div class="success-card"><svg class="tick" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="none"/><path d="M14 27l8 8 16-17" fill="none"/></svg>
    <h3>${esc(title)}</h3><p class="muted small">${esc(sub || '')}</p></div>`;
  document.body.appendChild(o);
  const close = () => { o.classList.add('out'); setTimeout(() => o.remove(), 300); };
  o.onclick = close;
  setTimeout(close, 2200);
}

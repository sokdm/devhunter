const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21V12h6v9"/></svg>',
  discover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  leads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  research: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 14h4M8 17h7"/></svg>',
  contacts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  studio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  campaigns: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  analytics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
  activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  integrations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  automation: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3"/></svg>',
  building: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2L12 3z"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
  reply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17l-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>',
  sun: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  moon: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  filter: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  arrowUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  refresh: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'
};

const state = {
  mode: 'login',
  user: null,
  page: 'overview',
  dark: localStorage.getItem('devhunter-theme') === 'dark'
};

const navItems = [
  ['overview', 'home', 'Overview'],
  ['discover', 'discover', 'Discover'],
  ['leads', 'leads', 'Leads'],
  ['research', 'research', 'Research'],
  ['contacts', 'contacts', 'Contacts'],
  ['email-studio', 'studio', 'Email Studio'],
  ['campaigns', 'campaigns', 'Campaigns'],
  ['inbox', 'inbox', 'Inbox'],
  ['analytics', 'analytics', 'Analytics'],
  ['activity-logs', 'activity', 'Activity Logs'],
  ['integrations', 'integrations', 'Integrations'],
  ['automation', 'automation', 'Automation']
];

const pageInfo = {
  overview: ['Overview', 'Your workspace metrics, graphs, pipeline, and activity.'],
  discover: ['Discover', 'Chat or filter real public business listings.'],
  leads: ['Leads', 'Track discovered businesses and research status.'],
  research: ['Research', 'Website inspections and AI analysis reports.'],
  contacts: ['Contacts', 'People linked to discovered businesses.'],
  'email-studio': ['Email Studio', 'Prepare drafts and contextual AI replies.'],
  campaigns: ['Campaigns', 'Organize outreach activity and statuses.'],
  inbox: ['Inbox', 'Read conversations and reply immediately.'],
  analytics: ['Analytics', 'Data-backed discovery and email charts.'],
  'activity-logs': ['Activity Logs', 'Recent actions recorded in this workspace.'],
  integrations: ['Integrations', 'Live provider and mailbox connection status.'],
  automation: ['Automation', 'Background processing jobs and worker status.'],
  settings: ['Settings', 'Profile, reply policy, and display preferences.']
};

let leadPageNumber = 1;
let pendingLeadSearch = '';
let inboxFolder = 'inbox';
let activeThread = null;
let activeThreadData = null;
let activeAiResponseId = null;
let initialInboxSyncStarted = false;
let discoveryFiltersOpen = false;

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function safeHref(s) {
  try {
    const u = new URL(s);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '#';
  } catch {
    return '#';
  }
}

async function api(url, body, method) {
  const response = await fetch(url, {
    method: method || (body !== undefined ? 'POST' : 'GET'),
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin'
  });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !url.startsWith('/api/auth/')) {
      state.user = null;
      showAuth('login');
    }
    const err = new Error(data.error?.message || data.message || 'The request could not be completed.');
    err.status = response.status;
    err.code = data.error?.code;
    throw err;
  }
  return data;
}

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast-note';
  el.textContent = message;
  $('#toast-region')?.append(el);
  setTimeout(() => el.remove(), 3600);
}

function leadStatusTone(status) {
  return ['qualified', 'replied', 'converted'].includes(status)
    ? 'good'
    : ['researching', 'contacted'].includes(status)
      ? 'working'
      : status === 'disqualified'
        ? 'bad'
        : 'neutral';
}

function researchStatusTone(status) {
  return status === 'completed'
    ? 'good'
    : ['pending', 'running'].includes(status)
      ? 'working'
      : status === 'failed'
        ? 'bad'
        : 'neutral';
}

function statusColor(status) {
  if (['qualified', 'replied', 'converted'].includes(status)) return '#189e67';
  if (['researching', 'contacted'].includes(status)) return '#d99418';
  if (status === 'disqualified') return '#d14343';
  return '#5b3fd6';
}

function setNotice(message, kind = 'error') {
  const el = $('#notice');
  if (!el) return;
  el.textContent = message;
  el.className = `auth-notice ${kind}`;
}
function clearNotice() {
  const el = $('#notice');
  if (el) el.className = 'auth-notice hidden';
}

function applyTheme() {
  $('#app-view')?.classList.toggle('dark', state.dark);
  $('#auth-view')?.classList.toggle('dark', state.dark);
  const icon = state.dark ? ICONS.sun : ICONS.moon;
  if ($('#app-theme-toggle')) $('#app-theme-toggle').innerHTML = icon;
  if ($('#theme-toggle')) $('#theme-toggle').innerHTML = icon;
  localStorage.setItem('devhunter-theme', state.dark ? 'dark' : 'light');
}

function authMode(mode) {
  state.mode = mode;
  clearNotice();
  const resetMode = mode === 'forgot' || mode === 'reset';
  $('#auth-eyebrow').textContent = ({ login: 'WELCOME BACK', register: 'GET STARTED', forgot: 'ACCOUNT RECOVERY', reset: 'CHOOSE A NEW PASSWORD' })[mode];
  $('#auth-title').textContent = ({ login: 'Good to see you again.', register: 'Create your workspace.', forgot: 'Reset your password.', reset: 'Set a new password.' })[mode];
  $('#auth-description').textContent = ({
    login: 'Sign in with your email and password to open your dashboard.',
    register: 'Start discovering real businesses and managing outreach.',
    forgot: 'Enter your work email and we will send a password reset link.',
    reset: 'Choose a strong password you have not used before.'
  })[mode];
  $('#password-group').classList.toggle('hidden', resetMode);
  $('#confirm-group').classList.toggle('hidden', mode !== 'register' && mode !== 'reset');
  $('#email').closest('.field-group').classList.toggle('hidden', mode === 'reset');
  $('#email').required = mode !== 'reset';
  $('#password').required = !resetMode;
  $('#confirm-password').required = mode === 'register' || mode === 'reset';
  $('#password').autocomplete = mode === 'register' || mode === 'reset' ? 'new-password' : 'current-password';
  $('#submit').querySelector('.submit-label').textContent = ({ login: 'Sign in', register: 'Create account', forgot: 'Send reset link', reset: 'Update password' })[mode];
  $('#auth-switch').classList.toggle('hidden', mode === 'forgot' || mode === 'reset');
  $('#auth-switch').innerHTML = mode === 'register'
    ? 'Already have an account? <button class="text-link" type="button" data-auth="login">Sign in</button>'
    : 'New to DevHunter? <button class="text-link" type="button" data-auth="register">Create an account</button>';
  if (mode === 'reset' && !new URLSearchParams(location.search).has('token')) {
    $('#auth-description').textContent = 'This reset link is missing or invalid. Please request a new one.';
  }
}

function showAuth(mode = 'login') {
  $('#site-view').classList.add('hidden');
  $('#app-view').classList.add('hidden');
  $('#auth-view').classList.remove('hidden');
  applyTheme();
  authMode(mode);
  window.scrollTo(0, 0);
}

function initials(user) {
  return (user?.fullName || user?.email || 'U')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(x => x[0].toUpperCase())
    .join('');
}

function showApp(user) {
  state.user = user;
  $('#site-view').classList.add('hidden');
  $('#auth-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  $('#app-user-email').textContent = user.email || '';
  $('#app-user-name').textContent = user.fullName || 'Workspace owner';
  $('.user-avatar').textContent = initials(user);
  $('#app-nav').innerHTML = navItems
    .map(([id, icon, label]) => `<button class="side-link ${state.page === id ? 'active' : ''}" type="button" data-page="${id}"><span class="nav-ic">${ICONS[icon]}</span>${label}</button>`)
    .join('');
  applyTheme();
  refreshNotifDot();
  goPage(state.page);
  window.scrollTo(0, 0);
}

async function refreshNotifDot() {
  try {
    const d = await api('/api/email/notifications/unread-count');
    $('#notif-dot')?.classList.toggle('hidden', !d.count);
  } catch { /* ignore */ }
}

function closeMobileNav() {
  $('#app-sidebar')?.classList.remove('open');
  $('#sidebar-backdrop')?.classList.remove('open');
}

function activityMarkup(items) {
  if (!items?.length) return '<p class="not-connected">No activity has been recorded yet.</p>';
  return items.map(x => {
    const label = x.action || x.eventType || x.taskType || 'Activity';
    const isErr = x.status === 'failed';
    return `<div class="activity-row">
      <span class="activity-symbol">${isErr ? ICONS.alert : ICONS.activity}</span>
      <div class="activity-copy">
        <b>${escapeHtml(label)}</b>
        <small>${escapeHtml(x.status || 'recorded')}${x.createdAt ? ' · ' + new Date(x.createdAt).toLocaleString() : ''}</small>
      </div>
    </div>`;
  }).join('');
}

/* ---------------- Real Data SVG Charts ---------------- */
function buildSeries(dailyLeads, dailyEmails, days) {
  const countDays = Math.min(days, 30);
  const byDate = new Map();
  const now = new Date();
  for (let i = countDays - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    byDate.set(key, { date: key, discovered: 0, sent: 0, replies: 0 });
  }
  for (const row of dailyLeads || []) {
    if (byDate.has(row._id)) byDate.get(row._id).discovered += Number(row.count || 0);
    else byDate.set(row._id, { date: row._id, discovered: Number(row.count || 0), sent: 0, replies: 0 });
  }
  for (const row of dailyEmails || []) {
    if (!byDate.has(row._id)) byDate.set(row._id, { date: row._id, discovered: 0, sent: 0, replies: 0 });
    const entry = byDate.get(row._id);
    if (row.direction === 'inbound') entry.replies += Number(row.count || 0);
    else entry.sent += Number(row.count || 0);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function renderActivityChart(points, chartId = 'chart') {
  const total = points.reduce((s, p) => s + p.discovered + p.sent + p.replies, 0);
  if (!total) {
    return '<div class="chart-empty">No discovery or email activity recorded in this period yet. Run a search in Discover to populate your graph.</div>';
  }
  const W = 640, H = 210, padL = 34, padR = 12, padT = 16, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const maxVal = Math.max(4, ...points.flatMap(p => [p.discovered, p.sent, p.replies]));
  const stepX = points.length > 1 ? plotW / (points.length - 1) : plotW;
  const x = i => padL + i * stepX;
  const y = v => padT + plotH - (v / maxVal) * plotH;

  const linePath = key => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(' ');
  const areaPath = key => `${linePath(key)} L${x(points.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L${padL} ${(padT + plotH).toFixed(1)} Z`;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const val = Math.round(maxVal * f);
    const yy = y(val).toFixed(1);
    return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="var(--app-line)" stroke-dasharray="3 4" stroke-width="1"/>
      <text x="${padL - 8}" y="${Number(yy) + 4}" text-anchor="end" fill="var(--app-muted)" font-size="10.5">${val}</text>`;
  }).join('');

  const labelIdx = [...new Set([0, Math.floor((points.length - 1) * 0.33), Math.floor((points.length - 1) * 0.66), points.length - 1])];
  const xLabels = labelIdx.map(i => `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}" fill="var(--app-muted)" font-size="10.5">${escapeHtml(points[i].date.slice(5))}</text>`).join('');

  const dots = points.map((p, i) => {
    const parts = [];
    if (p.discovered) parts.push(`<circle cx="${x(i).toFixed(1)}" cy="${y(p.discovered).toFixed(1)}" r="3.2" fill="#5b3fd6"><title>${escapeHtml(p.date)}: ${p.discovered} businesses</title></circle>`);
    if (p.sent) parts.push(`<circle cx="${x(i).toFixed(1)}" cy="${y(p.sent).toFixed(1)}" r="3.2" fill="#189e67"><title>${escapeHtml(p.date)}: ${p.sent} emails sent</title></circle>`);
    if (p.replies) parts.push(`<circle cx="${x(i).toFixed(1)}" cy="${y(p.replies).toFixed(1)}" r="3.2" fill="#2563c9"><title>${escapeHtml(p.date)}: ${p.replies} replies</title></circle>`);
    return parts.join('');
  }).join('');

  return `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Activity graph">
    <defs>
      <linearGradient id="grad-${chartId}" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#5b3fd6" stop-opacity=".28"/>
        <stop offset="1" stop-color="#5b3fd6" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${gridTicks}
    <path d="${areaPath('discovered')}" fill="url(#grad-${chartId})"/>
    <path d="${linePath('discovered')}" fill="none" stroke="#5b3fd6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${linePath('sent')}" fill="none" stroke="#189e67" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${linePath('replies')}" fill="none" stroke="#2563c9" stroke-width="2.2" stroke-dasharray="5 3" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    ${xLabels}
  </svg>`;
}

function renderPipelineBars(statusMap = {}) {
  const stages = ['new', 'researching', 'qualified', 'contacted', 'replied', 'converted', 'disqualified'];
  const max = Math.max(1, ...stages.map(s => Number(statusMap[s] || 0)));
  return `<div class="bar-list">${stages.map(s => {
    const count = Number(statusMap[s] || 0);
    const pct = Math.round((count / max) * 100);
    return `<div class="bar-row">
      <div class="bar-meta">
        <span><i class="status-light status-light--${leadStatusTone(s)}"></i>${s}</span>
        <b>${count}</b>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${statusColor(s)}"></div></div>
    </div>`;
  }).join('')}</div>`;
}

/* ---------------- Overview Page ---------------- */
function overviewPage() {
  return `
    <div class="page-header">
      <div>
        <h1>Workspace overview</h1>
        <p>Live counts, graphs, pipeline status, and recent activity from your database.</p>
      </div>
      <div class="header-actions">
        <button class="button button-outline" type="button" data-page="analytics">${ICONS.analytics.replace('<svg', '<svg class="ic"')} View analytics</button>
        <button class="button button-primary" type="button" data-page="discover">${ICONS.search} Find businesses</button>
      </div>
    </div>
    <div id="dashboard-error" class="demo-banner hidden"></div>
    <div id="dashboard-metrics" class="stat-grid"></div>
    <div id="dashboard-secondary" class="metric-strip"></div>
    <div class="chart-grid">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>Discovery &amp; email activity</h3>
            <p>Last 30 days of saved businesses, sent emails, and replies</p>
          </div>
          <div class="chart-legend">
            <span class="legend-item"><i class="legend-dot" style="background:#5b3fd6"></i>Businesses</span>
            <span class="legend-item"><i class="legend-dot" style="background:#189e67"></i>Sent</span>
            <span class="legend-item"><i class="legend-dot" style="background:#2563c9"></i>Replies</span>
          </div>
        </div>
        <div id="overview-chart" class="svg-chart-wrap"><p class="not-connected">Loading chart…</p></div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>Lead pipeline</h3>
            <p>Distribution across statuses</p>
          </div>
        </div>
        <div id="dashboard-pipeline">Loading pipeline…</div>
      </section>
    </div>
    <div class="dashboard-lower">
      <section class="panel">
        <div class="panel-head"><h3>Recent activity</h3><button class="button button-outline button-sm" type="button" data-page="activity-logs">See all</button></div>
        <div id="dashboard-activity" class="activity-list">Loading activity…</div>
      </section>
      <section class="panel">
        <div class="panel-head"><h3>Automation health</h3><button class="button button-outline button-sm" type="button" data-page="automation">Details</button></div>
        <div id="dashboard-health"></div>
      </section>
    </div>`;
}

async function loadOverview() {
  try {
    const [d, analytics] = await Promise.all([api('/api/dashboard'), api('/api/analytics?days=30')]);
    const kpis = [
      ['Businesses', d.stats.businesses, 'building', 'si-purple', 'Total discovered'],
      ['Qualified leads', d.stats.qualifiedLeads, 'check', 'si-green', 'Ready for outreach'],
      ['Sites researched', d.stats.researchReports, 'research', 'si-blue', 'Completed reports'],
      ['AI drafts', d.stats.emailsGenerated, 'sparkles', 'si-amber', 'Saved drafts'],
      ['Emails sent', d.stats.emailsSent, 'send', 'si-green', 'Last 30 days'],
      ['Replies', d.stats.replies, 'reply', 'si-blue', 'Last 30 days']
    ];
    $('#dashboard-metrics').innerHTML = kpis.map(([label, val, icon, cls, foot]) => `
      <article class="stat-card">
        <div class="stat-top"><span>${escapeHtml(label)}</span><span class="stat-icon ${cls}">${ICONS[icon]}</span></div>
        <strong>${Number(val || 0).toLocaleString()}</strong>
        <div class="stat-foot">${escapeHtml(foot)}</div>
      </article>`).join('');

    const secondary = [
      ['Website issues', d.stats.websitesNeedingImprovement],
      ['No website', d.stats.leadsWithoutWebsite],
      ['Active campaigns', d.stats.activeCampaigns],
      ['Conversion', `${d.stats.conversionRate}%`],
      ['Unread alerts', d.stats.unreadNotifications],
      ['Delivery tracking', d.stats.emailsDelivered ?? 'Unavailable']
    ];
    $('#dashboard-secondary').innerHTML = secondary.map(([k, v]) => `<div class="metric-pill"><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`).join('');

    const series = buildSeries(analytics.dailyLeads, analytics.dailyEmails, 30);
    $('#overview-chart').innerHTML = renderActivityChart(series, 'overview');
    $('#dashboard-pipeline').innerHTML = renderPipelineBars(d.leadsByStatus || {});
    $('#dashboard-activity').innerHTML = activityMarkup(d.recentActivity);
    $('#dashboard-health').innerHTML = `
      <div class="status-grid">
        <div class="status-cell"><small><i class="status-light status-light--working"></i>Queued</small><b>${d.tasks.queued}</b></div>
        <div class="status-cell"><small><i class="status-light status-light--good"></i>Running</small><b>${d.tasks.running}</b></div>
        <div class="status-cell"><small><i class="status-light status-light--${d.tasks.failed ? 'bad' : 'neutral'}"></i>Failed</small><b>${d.tasks.failed}</b></div>
        <div class="status-cell"><small><i class="status-light status-light--${d.workerAvailable ? 'good' : 'bad'}"></i>Worker</small><b>${d.workerAvailable ? 'Ready' : 'Offline'}</b></div>
      </div>`;
  } catch (e) {
    const err = $('#dashboard-error');
    if (err) {
      err.classList.remove('hidden');
      err.textContent = 'Dashboard data unavailable: ' + e.message;
    }
  }
}

/* ---------------- ChatGPT-Style Business Discovery ---------------- */
function discoveryPage() {
  return `
    <div class="chatgpt-shell">
      <div class="chatgpt-topbar">
        <div class="chatgpt-title">
          <div>
            <h1>Business Discovery</h1>
            <small>Ask naturally or use the filters inside the prompt bar. Results come from real OpenStreetMap listings.</small>
          </div>
        </div>
        <div class="chatgpt-tools">
          <span class="discovery-chat-state"><i id="discovery-chat-light" class="status-light status-light--neutral"></i><span id="discovery-chat-status">Ready</span></span>
          <button class="button button-outline button-sm" id="discovery-chat-new" type="button">New chat</button>
        </div>
      </div>

      <div class="chatgpt-stream" id="discovery-stream">
        <div class="chatgpt-stream-inner" id="discovery-chat-messages" role="log" aria-live="polite">
          <div class="chat-welcome"><p>Loading conversation…</p></div>
        </div>
      </div>

      <div class="chatgpt-dock">
        <div class="composer-card">
          <div id="composer-filters" class="composer-filters ${discoveryFiltersOpen ? '' : 'hidden'}">
            <div class="composer-filter-grid">
              <label>Business type
                <select id="discovery-category" class="range-select">
                  <option value="hotel">Hotels</option>
                  <option value="restaurant">Restaurants</option>
                  <option value="school">Schools</option>
                  <option value="hospital">Hospitals</option>
                  <option value="real_estate">Real estate</option>
                  <option value="retail">Retail stores</option>
                  <option value="travel_agency">Travel agencies</option>
                  <option value="law_firm">Law firms</option>
                  <option value="construction">Construction</option>
                  <option value="professional_services">Professional services</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>Country
                <input id="discovery-country" class="range-select" placeholder="e.g. Nigeria">
              </label>
              <label>State / region
                <input id="discovery-region" class="range-select" placeholder="e.g. Lagos State">
              </label>
              <label>City
                <input id="discovery-city" class="range-select" placeholder="e.g. Ikeja">
              </label>
              <label>Limit
                <select id="discovery-limit" class="range-select">
                  <option value="10">10</option>
                  <option value="25" selected>25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </label>
            </div>
            <div class="composer-filter-foot">
              <small>Direct public listing search (works even without AI chat configured).</small>
              <button class="button button-primary button-sm" id="discovery-filter-submit" type="button">${ICONS.search} Search with filters</button>
            </div>
          </div>

          <form id="discovery-chat-form" class="composer-input-row">
            <textarea id="discovery-chat-input" rows="1" maxlength="600" placeholder="Ask to find businesses, e.g. Find 10 hotels in Ikeja, Lagos, Nigeria"></textarea>
            <button class="composer-send" id="discovery-chat-submit" type="submit" aria-label="Send search message" title="Send (Enter)">
              ${ICONS.arrowUp}
            </button>
          </form>

          <div class="composer-toolbar">
            <button class="filter-toggle-btn ${discoveryFiltersOpen ? 'is-open' : ''}" id="toggle-discovery-filters" type="button">
              ${ICONS.filter} Search filters
            </button>
            <small class="not-connected">Source: © OpenStreetMap contributors · Saved to Leads automatically</small>
          </div>
        </div>
        <p class="composer-hint">Press Enter to send · Shift+Enter for a new line · AI never invents companies.</p>
      </div>
    </div>`;
}

function setDiscoveryChatState(kind, label) {
  const light = $('#discovery-chat-light'), status = $('#discovery-chat-status');
  if (light) light.className = `status-light status-light--${kind}`;
  if (status) status.textContent = label;
}

function discoveryChatMarkup(messages) {
  if (!messages?.length) {
    return `<div class="chat-welcome">
      <span class="chat-welcome-icon">${ICONS.sparkles}</span>
      <h2>What businesses should we find?</h2>
      <p>Describe a business type and location below, or click <b>Search filters</b> inside the composer to search directly by category, country, state, and city.</p>
      <div class="prompt-chips">
        <button type="button" class="prompt-chip" data-sample-prompt="Find 10 hotels in Ikeja, Lagos, Nigeria">Hotels in Ikeja, Lagos</button>
        <button type="button" class="prompt-chip" data-sample-prompt="Find 10 restaurants in Austin, Texas, United States">Restaurants in Austin, TX</button>
        <button type="button" class="prompt-chip" data-sample-prompt="Find 10 law firms in London, United Kingdom">Law firms in London</button>
      </div>
    </div>`;
  }
  return messages.map(msg => {
    const isUser = msg.role === 'user';
    const results = (msg.resultBusinesses || []).filter(x => x && x.name);
    const criteriaLabel = msg.searchCriteria
      ? [msg.searchCriteria.category?.replace(/_/g, ' '), msg.searchCriteria.city, msg.searchCriteria.region, msg.searchCriteria.country].filter(Boolean).join(' · ')
      : '';
    return `<article class="chat-msg ${isUser ? 'is-user' : 'is-assistant'}">
      ${isUser ? '' : `<span class="chat-avatar" aria-hidden="true">${ICONS.sparkles}</span>`}
      <div class="chat-body">
        <div class="chat-bubble">
          <p>${escapeHtml(msg.content)}</p>
          ${criteriaLabel ? `<div style="margin-top:8px"><span class="chat-criteria-tag">${escapeHtml(criteriaLabel)}</span></div>` : ''}
          ${results.length ? `<div class="chat-results-grid">${results.map(b => `
            <div class="chat-biz-card">
              <b>${escapeHtml(b.name)}</b>
              <small>${escapeHtml([b.category?.replace(/_/g, ' '), b.city, b.region, b.country].filter(Boolean).join(' · ') || 'Public listing')}</small>
              <div class="chat-biz-actions">
                ${b.websiteUrl ? `<a class="ext-link" href="${safeHref(b.websiteUrl)}" target="_blank" rel="noopener noreferrer">Website ↗</a>` : '<span class="not-connected">No website</span>'}
                <button class="button button-outline button-sm" type="button" data-chat-analyze="${escapeHtml(b._id)}">Analyze</button>
              </div>
            </div>`).join('')}</div>` : ''}
        </div>
        <div class="chat-meta">${msg.createdAt ? new Date(msg.createdAt).toLocaleString() : ''}${msg.status === 'failed' ? ' · Failed' : ''}</div>
      </div>
    </article>`;
  }).join('');
}

function scrollDiscoveryToBottom() {
  const scroller = $('#discovery-stream');
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
}

async function loadDiscoveryChat() {
  const box = $('#discovery-chat-messages');
  if (!box) return;
  try {
    const { messages } = await api('/api/discovery/chat');
    box.innerHTML = discoveryChatMarkup(messages);
    scrollDiscoveryToBottom();
    const unfinished = messages.some(m => m.status === 'pending');
    setDiscoveryChatState(unfinished ? 'working' : 'good', unfinished ? 'Searching…' : 'Ready');
  } catch (error) {
    box.innerHTML = `<div class="chat-welcome"><p>${escapeHtml(error.message)}</p></div>`;
    setDiscoveryChatState('bad', 'Unavailable');
  }
}

async function runDiscoveryChat(event) {
  event?.preventDefault();
  const input = $('#discovery-chat-input');
  const sendBtn = $('#discovery-chat-submit');
  const box = $('#discovery-chat-messages');
  const message = input.value.trim();
  if (!message) return;

  sendBtn.disabled = true;
  input.disabled = true;
  setDiscoveryChatState('working', 'Searching…');
  box.querySelector('.chat-welcome')?.remove();

  const userEl = document.createElement('article');
  userEl.className = 'chat-msg is-user';
  userEl.innerHTML = `<div class="chat-body"><div class="chat-bubble"><p>${escapeHtml(message)}</p></div></div>`;
  box.append(userEl);

  const pendingEl = document.createElement('article');
  pendingEl.className = 'chat-msg is-assistant';
  pendingEl.innerHTML = `<span class="chat-avatar">${ICONS.sparkles}</span><div class="chat-body"><div class="chat-bubble"><div class="discovery-thinking"><i></i><i></i><i></i><span>Searching real public business listings…</span></div></div></div>`;
  box.append(pendingEl);
  scrollDiscoveryToBottom();

  try {
    const result = await api('/api/discovery/chat', { message });
    input.value = '';
    input.style.height = 'auto';
    await loadDiscoveryChat();
    const count = result.results?.length || 0;
    setDiscoveryChatState('good', result.needsClarification ? 'More info needed' : `${count} ${count === 1 ? 'match' : 'matches'} saved`);
  } catch (error) {
    await loadDiscoveryChat();
    setDiscoveryChatState('bad', 'Search error');
    toast(error.message);
    if (error.status === 503) {
      discoveryFiltersOpen = true;
      $('#composer-filters')?.classList.remove('hidden');
      $('#toggle-discovery-filters')?.classList.add('is-open');
    }
  } finally {
    sendBtn.disabled = false;
    input.disabled = false;
    input.focus();
  }
}

async function runDiscoveryFilterSearch() {
  const category = $('#discovery-category').value;
  const country = $('#discovery-country').value.trim();
  const region = $('#discovery-region').value.trim();
  const city = $('#discovery-city').value.trim();
  const limit = Number($('#discovery-limit').value) || 25;
  if (!country && !region && !city) {
    toast('Enter at least a country, state/region, or city.');
    return;
  }
  const btn = $('#discovery-filter-submit');
  const box = $('#discovery-chat-messages');
  btn.disabled = true;
  btn.textContent = 'Searching…';
  setDiscoveryChatState('working', 'Searching listings…');
  box.querySelector('.chat-welcome')?.remove();

  const pendingEl = document.createElement('article');
  pendingEl.className = 'chat-msg is-assistant';
  pendingEl.innerHTML = `<span class="chat-avatar">${ICONS.sparkles}</span><div class="chat-body"><div class="chat-bubble"><div class="discovery-thinking"><i></i><i></i><i></i><span>Fetching real OpenStreetMap listings…</span></div></div></div>`;
  box.append(pendingEl);
  scrollDiscoveryToBottom();

  try {
    const result = await api('/api/discovery/search', {
      category,
      country: country || undefined,
      region: region || undefined,
      city: city || undefined,
      limit,
      saveToChat: true
    });
    await loadDiscoveryChat();
    setDiscoveryChatState('good', `${result.count} ${result.count === 1 ? 'match' : 'matches'} saved`);
    toast(`Saved ${result.count} real listings to Leads.`);
  } catch (error) {
    pendingEl.remove();
    setDiscoveryChatState('bad', 'Search failed');
    toast(error.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = `${ICONS.search} Search with filters`;
  }
}

async function newDiscoveryChat() {
  if (!confirm('Clear the chat history? Businesses already saved to Leads will remain.')) return;
  try {
    await api('/api/discovery/chat', undefined, 'DELETE');
    setDiscoveryChatState('neutral', 'Ready');
    await loadDiscoveryChat();
  } catch (error) {
    toast(error.message);
  }
}

/* ---------------- Leads Page (kept clean with subtle lights) ---------------- */
function leadsPage() {
  return `
    <div class="page-header">
      <div>
        <h1>Leads</h1>
        <p>Saved businesses from discovery with status lights, scores, and AI analysis.</p>
      </div>
      <button class="button button-primary" type="button" data-page="discover">${ICONS.search} Find businesses</button>
    </div>
    <section class="panel">
      <div class="lead-toolbar">
        <input id="lead-search" class="range-select" placeholder="Search business name" value="${escapeHtml(pendingLeadSearch)}">
        <select id="lead-status" class="range-select">
          <option value="">All statuses</option>
          <option>new</option><option>researching</option><option>qualified</option><option>contacted</option>
          <option>replied</option><option>converted</option><option>disqualified</option><option>archived</option>
        </select>
        <button class="button button-primary" id="lead-search-button" type="button">Search</button>
      </div>
      <div id="lead-results"><p class="not-connected">Loading leads…</p></div>
      <div class="table-footer">
        <button class="button button-outline button-sm" id="lead-prev" type="button">Previous</button>
        <span id="lead-page" class="not-connected"></span>
        <button class="button button-outline button-sm" id="lead-next" type="button">Next</button>
      </div>
    </section>`;
}

async function loadLeads() {
  const results = $('#lead-results');
  results.innerHTML = '<p class="not-connected">Loading your saved leads…</p>';
  const params = new URLSearchParams({ page: leadPageNumber, limit: 25 });
  const searchVal = $('#lead-search').value.trim();
  if (searchVal) params.set('search', searchVal);
  if ($('#lead-status').value) params.set('status', $('#lead-status').value);
  pendingLeadSearch = '';

  try {
    const data = await api(`/api/leads?${params}`);
    if (!data.items.length) {
      results.innerHTML = `<div class="lead-empty"><b>No leads saved yet</b><p>Use Discover to search public business listings. Matches are saved here automatically.</p><button class="button button-primary" type="button" data-page="discover">Find businesses</button></div>`;
    } else {
      results.innerHTML = `<div class="table-scroll"><table class="data-table">
        <thead><tr><th>Business</th><th>Location</th><th>Lead status</th><th>Score</th><th>AI analysis</th><th>Website</th></tr></thead>
        <tbody>${data.items.map(lead => {
          const research = lead.research;
          const summary = research?.summary || research?.businessOverview || '';
          const researchLabel = research?.status === 'completed' ? 'Ready' : research?.status === 'running' ? 'Working' : research?.status === 'pending' ? 'Queued' : research?.status === 'failed' ? 'Failed' : 'Not started';
          const score = lead.score ?? null;
          return `<tr>
            <td><b>${escapeHtml(lead.businessId?.name || 'Business')}</b><small class="table-subtitle">${escapeHtml((lead.businessId?.category || '').replace(/_/g, ' '))}</small></td>
            <td>${escapeHtml([lead.businessId?.city, lead.businessId?.region, lead.businessId?.country].filter(Boolean).join(', ') || '—')}</td>
            <td><div class="lead-status-cell">
              <span class="lead-status-badge"><i class="status-light status-light--${leadStatusTone(lead.status)}"></i>${escapeHtml(lead.status)}</span>
              <select class="range-select lead-status-update" data-id="${escapeHtml(lead._id)}" aria-label="Change status">${['new', 'researching', 'qualified', 'contacted', 'replied', 'converted', 'disqualified', 'archived'].map(s => `<option ${lead.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
            </div></td>
            <td>${score !== null ? `<div class="lead-score-pill"><b>${score}</b><span class="score-bar"><i style="width:${Math.min(100, Math.max(0, score))}%"></i></span></div>` : '—'}</td>
            <td><div class="lead-research-cell">
              <span><i class="status-light status-light--${researchStatusTone(research?.status)}"></i>${researchLabel}</span>
              ${summary ? `<small title="${escapeHtml(summary)}">${escapeHtml(summary.slice(0, 110))}${summary.length > 110 ? '…' : ''}</small>` : ''}
              <button class="button button-outline button-sm lead-analyze" type="button" data-business="${escapeHtml(lead.businessId?._id || '')}" ${['pending', 'running'].includes(research?.status) ? 'disabled' : ''}>${research?.status === 'completed' ? 'Refresh analysis' : 'Analyze with AI'}</button>
            </div></td>
            <td>${lead.businessId?.websiteUrl ? `<a class="ext-link" href="${safeHref(lead.businessId.websiteUrl)}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : '<span class="not-connected">Not listed</span>'}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>`;
    }
    const pages = Math.max(1, data.pages || 1);
    $('#lead-page').textContent = `Page ${data.page} of ${pages} · ${data.total} leads`;
    $('#lead-prev').disabled = data.page <= 1;
    $('#lead-next').disabled = data.page >= pages;

    $$('.lead-status-update').forEach(el => el.addEventListener('change', async () => {
      try {
        await api(`/api/leads/${el.dataset.id}`, { status: el.value }, 'PATCH');
        toast('Lead status updated.');
        loadLeads();
      } catch (error) {
        toast(error.message);
      }
    }));
    $$('.lead-analyze').forEach(button => button.addEventListener('click', async () => {
      if (!button.dataset.business) return;
      button.disabled = true;
      button.textContent = 'Queuing…';
      try {
        const result = await api(`/api/businesses/${encodeURIComponent(button.dataset.business)}/ai-research`, {});
        toast(`AI analysis ${result.task?.status || 'queued'}. Open Research to view findings.`);
        loadLeads();
      } catch (error) {
        button.disabled = false;
        button.textContent = 'Analyze with AI';
        toast(error.message);
      }
    }));
  } catch (error) {
    results.innerHTML = `<p class="not-connected">${escapeHtml(error.message)}</p>`;
    $('#lead-page').textContent = '';
  }
}

/* ---------------- Research Page (properly arranged card grid) ---------------- */
function researchPage() {
  return `
    <div class="page-header">
      <div>
        <h1>Business research</h1>
        <p>Structured website inspections and AI analysis reports linked to your leads.</p>
      </div>
      <div class="header-actions">
        <button class="button button-outline" id="research-refresh" type="button">${ICONS.refresh} Refresh</button>
        <button class="button button-primary" type="button" data-page="leads">Open Leads</button>
      </div>
    </div>
    <div id="research-stats" class="metric-strip"></div>
    <div id="research-list"><section class="panel"><p class="not-connected">Loading reports…</p></section></div>`;
}

async function loadResearch() {
  try {
    const { items } = await api('/api/research');
    const completed = items.filter(r => r.status === 'completed').length;
    const active = items.filter(r => ['pending', 'running'].includes(r.status)).length;
    const failed = items.filter(r => r.status === 'failed').length;
    $('#research-stats').innerHTML = [
      ['Total reports', items.length],
      ['Completed', completed],
      ['In progress', active],
      ['Failed', failed]
    ].map(([k, v]) => `<div class="metric-pill"><span>${k}</span><b>${v}</b></div>`).join('');

    if (!items.length) {
      $('#research-list').innerHTML = `<section class="panel"><div class="lead-empty"><b>No research reports yet</b><p>Go to Leads or Discover and click “Analyze with AI” on any business to generate a structured report.</p><button class="button button-primary" type="button" data-page="leads">Go to Leads</button></div></section>`;
      return;
    }

    $('#research-list').innerHTML = `<div class="research-grid">${items.map(r => {
      const problems = r.verifiedProblems || r.evidence || [];
      const improvements = r.potentialImprovements || r.opportunities || [];
      const services = r.recommendedServices || [];
      const summary = r.summary || (() => {
        try {
          const parsed = JSON.parse(r.websiteOverview || '');
          return parsed.title ? `Site title: ${parsed.title}${parsed.metaDescription ? ' — ' + parsed.metaDescription : ''}` : r.websiteOverview;
        } catch {
          return r.websiteOverview || '';
        }
      })();
      return `<article class="research-card">
        <header class="research-card-head">
          <div>
            <b>${escapeHtml(r.businessId?.name || 'Business')}</b>
            <small>${r.businessId?.websiteUrl ? `<a class="ext-link" href="${safeHref(r.businessId.websiteUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.businessId.websiteUrl)} ↗</a>` : 'No website listed'}</small>
          </div>
          <span class="research-badge"><i class="status-light status-light--${researchStatusTone(r.status)}"></i>${escapeHtml(r.status)}</span>
        </header>
        ${summary ? `<p class="research-summary">${escapeHtml(summary)}</p>` : ''}
        ${problems.length ? `<div class="research-section"><h4>Verified findings</h4><ul>${problems.slice(0, 6).map(item => {
          const text = typeof item === 'string' ? item : item.claim || item.title || item.issue || item.evidence || 'Finding';
          const url = item?.evidenceUrl || item?.url;
          return `<li>${escapeHtml(text)}${url ? ` · <a href="${safeHref(url)}" target="_blank" rel="noopener noreferrer">Source</a>` : ''}</li>`;
        }).join('')}</ul></div>` : ''}
        ${improvements.length ? `<div class="research-section"><h4>Opportunities</h4><ul>${improvements.slice(0, 5).map(item => `<li>${escapeHtml(typeof item === 'string' ? item : item.suggestion || item.title || item.reason || 'Improvement')}</li>`).join('')}</ul></div>` : ''}
        ${services.length ? `<div class="research-section"><h4>Recommended services</h4><div class="service-pills">${services.map(s => `<span>${escapeHtml(s)}</span>`).join('')}</div></div>` : ''}
        ${r.outreachApproach ? `<div class="outreach-callout"><b>Suggested angle:</b> ${escapeHtml(r.outreachApproach)}</div>` : ''}
        <div class="research-foot">
          <span>Confidence ${Math.round(Number(r.confidence || 0) * 100)}%</span>
          <span>${r.createdAt ? new Date(r.createdAt).toLocaleString() : ''}</span>
        </div>
      </article>`;
    }).join('')}</div>`;
  } catch (e) {
    $('#research-list').innerHTML = `<section class="panel"><p class="not-connected">${escapeHtml(e.message)}</p></section>`;
  }
}

/* ---------------- Analytics Page (with real SVG graphs) ---------------- */
function analyticsPage() {
  return `
    <div class="page-header">
      <div>
        <h1>Analytics</h1>
        <p>Measured workspace metrics from stored records. Delivery and open events are not inferred.</p>
      </div>
      <select id="analytics-days" class="range-select">
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last 365 days</option>
      </select>
    </div>
    <div id="analytics-stats" class="stat-grid stat-grid-4"></div>
    <div class="chart-grid">
      <section class="panel">
        <div class="panel-head">
          <div><h3>Discovery &amp; email trend</h3><p>Daily businesses found, emails sent, and replies</p></div>
          <div class="chart-legend">
            <span class="legend-item"><i class="legend-dot" style="background:#5b3fd6"></i>Businesses</span>
            <span class="legend-item"><i class="legend-dot" style="background:#189e67"></i>Sent</span>
            <span class="legend-item"><i class="legend-dot" style="background:#2563c9"></i>Replies</span>
          </div>
        </div>
        <div id="analytics-chart" class="svg-chart-wrap"><p class="not-connected">Loading chart…</p></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h3>Lead status breakdown</h3><p>All saved leads by stage</p></div></div>
        <div id="analytics-statuses">Loading…</div>
      </section>
    </div>`;
}

async function loadAnalytics() {
  try {
    const days = Number($('#analytics-days').value) || 30;
    const d = await api('/api/analytics?days=' + days);
    const totalBusinesses = (d.dailyLeads || []).reduce((a, x) => a + x.count, 0);
    const sent = (d.dailyEmails || []).filter(x => x.direction !== 'inbound').reduce((a, x) => a + x.count, 0);
    const replies = (d.dailyEmails || []).filter(x => x.direction === 'inbound').reduce((a, x) => a + x.count, 0);
    const leads = Object.values(d.leadStatuses || {}).reduce((a, b) => a + b, 0);

    $('#analytics-stats').innerHTML = [
      ['Businesses found', totalBusinesses, 'building', 'si-purple'],
      ['Total leads', leads, 'leads', 'si-blue'],
      ['Emails sent', sent, 'send', 'si-green'],
      ['Replies received', replies, 'reply', 'si-amber']
    ].map(([k, v, ic, cls]) => `<article class="stat-card"><div class="stat-top"><span>${k}</span><span class="stat-icon ${cls}">${ICONS[ic]}</span></div><strong>${v.toLocaleString()}</strong><div class="stat-foot">${days}-day window</div></article>`).join('');

    $('#analytics-chart').innerHTML = renderActivityChart(buildSeries(d.dailyLeads, d.dailyEmails, days), 'analytics');
    $('#analytics-statuses').innerHTML = renderPipelineBars(d.leadStatuses || {});
  } catch (e) {
    $('#analytics-chart').innerHTML = `<div class="chart-empty">${escapeHtml(e.message)}</div>`;
  }
}

/* ---------------- Inbox (tap opens thread + reply composer right away) ---------------- */
function inboxPage() {
  return `
    <div class="page-header">
      <div><h1>Email inbox</h1><p>Tap any conversation to read the thread and reply immediately.</p></div>
      <div class="header-actions">
        <button class="button button-outline" id="inbox-compose" type="button">+ Compose</button>
        <button class="button button-outline" id="gmail-connect" type="button">Connect Gmail</button>
        <button class="button button-primary" id="inbox-refresh" type="button">${ICONS.refresh} Sync inbox</button>
      </div>
    </div>
    <div class="demo-banner" id="email-provider-banner"><b>Checking email provider…</b><span></span></div>
    <div class="inbox-layout">
      <aside class="panel inbox-folders">
        <button class="folder-button ${inboxFolder === 'inbox' ? 'active' : ''}" type="button" data-folder="inbox">Inbox</button>
        <button class="folder-button ${inboxFolder === 'sent' ? 'active' : ''}" type="button" data-folder="sent">Sent</button>
        <button class="folder-button ${inboxFolder === 'important' ? 'active' : ''}" type="button" data-folder="important">Important</button>
        <button class="folder-button ${inboxFolder === 'drafts' ? 'active' : ''}" type="button" data-folder="drafts">Drafts</button>
        <button class="folder-button ${inboxFolder === 'archived' ? 'active' : ''}" type="button" data-folder="archived">Archived</button>
        <button class="folder-button ${inboxFolder === 'spam' ? 'active' : ''}" type="button" data-folder="spam">Spam</button>
        <button class="folder-button ${inboxFolder === 'trash' ? 'active' : ''}" type="button" data-folder="trash">Trash</button>
        <button class="folder-button ${inboxFolder === 'starred' ? 'active' : ''}" type="button" data-folder="starred">Starred</button>
        <button class="folder-button ${inboxFolder === 'unread' ? 'active' : ''}" type="button" data-folder="unread">Unread</button>
        <p class="not-connected" id="gmail-sync-note" style="margin-top:auto;padding:10px 6px 2px">Checking Gmail…</p>
      </aside>
      <section class="panel inbox-list">
        <div class="inbox-toolbar">
          <input id="inbox-search" placeholder="Search conversations">
          <button class="button button-outline button-sm" id="inbox-search-button" type="button">Search</button>
        </div>
        <div id="inbox-threads" class="thread-list">Loading…</div>
        <div class="inbox-pagination">
          <button class="button button-outline button-sm" id="inbox-prev" type="button">Prev</button>
          <span id="inbox-page-label"></span>
          <button class="button button-outline button-sm" id="inbox-next" type="button">Next</button>
        </div>
      </section>
      <section class="panel message-reader" id="message-reader">
        <div class="empty-reader">
          <span class="empty-mail-icon">${ICONS.inbox}</span>
          <b>Select a conversation</b>
          <span>Click any email on the left to read the thread and reply right here.</span>
        </div>
      </section>
    </div>
    <div id="compose-modal" class="compose-modal hidden">
      <form id="compose-form" class="panel compose-card">
        <div class="compose-head"><b id="compose-title">Compose email</b><button type="button" id="compose-close" aria-label="Close">×</button></div>
        <label>To<input id="compose-to" type="email" required></label>
        <label>Subject<input id="compose-subject" required maxlength="998"></label>
        <label>Message<textarea id="compose-body" required rows="8"></textarea></label>
        <div class="compose-actions">
          <span id="compose-status"></span>
          <button type="button" class="button button-outline" id="compose-save">Save draft</button>
          <button class="button button-primary" type="submit">Send email</button>
        </div>
      </form>
    </div>`;
}

async function loadInbox() {
  const box = $('#inbox-threads');
  if (!box) return;
  box.innerHTML = '<p class="not-connected" style="padding:10px">Loading conversations…</p>';
  try {
    const status = await api('/api/email/status');
    const missing = status.gmailOAuthMissing || [];
    $('#email-provider-banner').innerHTML = `<b>${status.gmailConnected ? 'Gmail connected' : status.gmailOAuthConfigured ? 'Gmail ready to connect' : status.smtpConfigured ? 'SMTP sending ready' : 'Email setup needed'}</b><span>${escapeHtml(status.gmailConnected ? `${status.gmailAccount || 'Mailbox'} · Sync ${status.syncStatus}${status.lastSyncedAt ? ' · Last sync ' + new Date(status.lastSyncedAt).toLocaleString() : ''}${status.syncError ? ' · ' + status.syncError : ''}` : status.gmailOAuthConfigured ? 'Connect Gmail to sync inbox and sent mail.' : `Missing env vars on customer web: ${missing.join(', ') || 'GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI, GMAIL_TOKEN_ENCRYPTION_KEY'}`)}</span>`;

    const connectBtn = $('#gmail-connect');
    connectBtn.textContent = status.gmailConnected ? 'Disconnect Gmail' : status.gmailOAuthConfigured ? 'Connect Gmail' : 'Gmail setup needed';
    connectBtn.disabled = !status.gmailConnected && !status.gmailOAuthConfigured;
    connectBtn.onclick = async () => {
      if (status.gmailConnected) {
        try { await api('/api/email/gmail/disconnect', {}); toast('Gmail disconnected.'); } catch (e) { toast(e.message); }
        loadInbox();
      } else if (status.gmailOAuthConfigured) {
        location.href = '/api/email/gmail/connect';
      }
    };

    $('#inbox-refresh').onclick = async () => {
      if (!status.gmailConnected) return toast('Connect Gmail before syncing inbox.');
      const button = $('#inbox-refresh');
      button.disabled = true;
      button.textContent = 'Syncing…';
      try {
        const result = await api('/api/email/gmail/sync', {});
        toast(`Checked Gmail: ${result.synced || 0} messages processed.`);
      } catch (error) {
        toast(error.message);
      } finally {
        button.disabled = false;
        button.innerHTML = `${ICONS.refresh} Sync inbox`;
        await loadInbox();
      }
    };

    if (status.gmailConnected && !status.lastSyncedAt && !initialInboxSyncStarted) {
      initialInboxSyncStarted = true;
      setTimeout(() => $('#inbox-refresh')?.click(), 250);
    }

    $('#gmail-sync-note').textContent = status.gmailConnected
      ? `Connected: ${status.gmailAccount || 'Gmail'}`
      : status.gmailOAuthConfigured
        ? 'Ready to connect Gmail.'
        : 'Configure Gmail OAuth to sync.';

    const folder = inboxFolder === 'starred' || inboxFolder === 'unread' ? 'all' : inboxFolder;
    const params = new URLSearchParams({ folder, limit: 30, page: Number(box.dataset.page || 1) });
    if (inboxFolder === 'starred') params.set('starred', 'true');
    if (inboxFolder === 'unread') params.set('unread', 'true');
    if ($('#inbox-search').value.trim()) params.set('search', $('#inbox-search').value.trim());

    const data = await api(`/api/email/threads?${params}`);
    const totalPages = Math.max(1, data.pages || 1);
    $('#inbox-page-label').textContent = `${data.total || 0} items · ${data.page || 1}/${totalPages}`;
    $('#inbox-prev').disabled = (data.page || 1) <= 1;
    $('#inbox-next').disabled = (data.page || 1) >= totalPages;
    $('#inbox-prev').onclick = () => { if (data.page > 1) { box.dataset.page = String(data.page - 1); loadInbox(); } };
    $('#inbox-next').onclick = () => { if (data.page < totalPages) { box.dataset.page = String(data.page + 1); loadInbox(); } };

    if (!data.items.length) {
      box.innerHTML = `<div class="empty-reader"><span class="empty-mail-icon">${ICONS.inbox}</span><b>No conversations here</b><span>${status.gmailConnected ? 'Run Sync inbox to fetch recent Gmail messages.' : 'Connect Gmail or send an email using Compose.'}</span></div>`;
      return;
    }

    if (inboxFolder === 'drafts') {
      box.innerHTML = data.items.map(d => `<button class="thread-row" type="button" data-draft="${escapeHtml(d._id)}"><span class="thread-star">✎</span><b>${escapeHtml((d.to || [])[0] || 'Draft')}</b><span>${new Date(d.updatedAt).toLocaleDateString()}</span><small>${escapeHtml(d.subject || '(no subject)')}</small></button>`).join('');
      $$('[data-draft]').forEach(btn => btn.addEventListener('click', () => {
        const d = data.items.find(x => x._id === btn.dataset.draft);
        if (!d) return;
        openCompose();
        $('#compose-form').dataset.draftId = d._id;
        $('#compose-to').value = (d.to || [])[0] || '';
        $('#compose-subject').value = d.subject || '';
        $('#compose-body').value = d.bodyText || '';
      }));
      return;
    }

    box.innerHTML = data.items.map(t => `<button class="thread-row ${t.isRead ? '' : 'unread'} ${activeThread === t._id ? 'is-active' : ''}" type="button" data-thread="${escapeHtml(t._id)}">
      <span class="thread-star" data-star="${escapeHtml(t._id)}" title="Toggle star">${t.isStarred ? '★' : '☆'}</span>
      <b>${escapeHtml(t.contactId?.email || 'Conversation')}</b>
      <span>${new Date(t.lastMessageAt || t.updatedAt).toLocaleDateString()}</span>
      <small>${escapeHtml(t.subject || '(no subject)')}</small>
    </button>`).join('');

    $$('.thread-row[data-thread]').forEach(b => b.addEventListener('click', () => {
      $$('.thread-row').forEach(r => r.classList.remove('is-active'));
      b.classList.add('is-active');
      b.classList.remove('unread');
      openThread(b.dataset.thread);
    }));
    $$('[data-star]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = b.dataset.star;
      const t = data.items.find(x => x._id === id);
      api(`/api/email/threads/${id}`, { isStarred: !t.isStarred }, 'PATCH').then(loadInbox).catch(err => toast(err.message));
    }));
  } catch (e) {
    box.innerHTML = `<div class="empty-reader">${escapeHtml(e.message)}</div>`;
  }
}

async function openThread(id) {
  activeThread = id;
  activeAiResponseId = null;
  const reader = $('#message-reader');
  reader.innerHTML = '<div class="empty-reader">Loading conversation…</div>';
  try {
    activeThreadData = await api(`/api/email/threads/${id}`);
    const { thread, messages } = activeThreadData;
    reader.innerHTML = `
      <div class="reader-head">
        <div>
          <small>${escapeHtml(thread.state || 'conversation')} · ${messages.length} ${messages.length === 1 ? 'message' : 'messages'}</small>
          <h2>${escapeHtml(thread.subject || '(no subject)')}</h2>
        </div>
        <div class="reader-tools">
          <button type="button" data-thread-action="star">${thread.isStarred ? '★ Starred' : '☆ Star'}</button>
          <button type="button" data-thread-action="archive">Archive</button>
          <button type="button" data-thread-action="unread">Mark unread</button>
          <button type="button" data-thread-action="trash">Delete</button>
        </div>
      </div>
      <div class="message-stack">
        ${messages.map(m => `<article class="message-card ${m.direction === 'outbound' ? 'is-outbound' : ''}">
          <div class="message-meta">
            <b>${escapeHtml(m.fromEmail || 'Unknown sender')}</b>
            <time>${new Date(m.sentAt || m.receivedAt || m.createdAt).toLocaleString()}</time>
          </div>
          <small>To: ${escapeHtml((m.toEmails || []).join(', '))}</small>
          <div class="message-body">${m.bodyHtml ? m.bodyHtml.replace(/<a\b/gi, '<a target="_blank" rel="noopener noreferrer"') : escapeHtml(m.bodyText || '').replace(/\n/g, '<br>')}</div>
          ${m.attachments?.length ? `<div class="attachment-list">${m.attachments.map(a => `<a href="/api/email/gmail/messages/${encodeURIComponent(m.providerMessageId)}/attachments/${encodeURIComponent(a.attachmentId || '')}" target="_blank" rel="noopener noreferrer">Attachment: ${escapeHtml(a.filename || 'file')}</a>`).join('')}</div>` : ''}
        </article>`).join('')}
      </div>
      <div id="reply-editor" class="reply-editor">
        <div class="reply-toolbar">
          <b>Reply to this thread</b>
          <select id="reply-tone" class="range-select">${['professional', 'friendly', 'persuasive', 'concise', 'technical', 'formal'].map(x => `<option>${x}</option>`).join('')}</select>
          <select id="reply-length" class="range-select"><option value="normal">Normal</option><option value="short">Short</option><option value="long">Detailed</option></select>
          <button class="button button-outline button-sm" id="ai-reply" type="button">Draft with AI</button>
        </div>
        <textarea id="reply-body" rows="5" placeholder="Write your reply here, or click Draft with AI…"></textarea>
        <div class="reader-actions">
          <span id="reply-status" class="not-connected">Review carefully before sending.</span>
          <button class="button button-primary" id="reply-send" type="button">Review &amp; send</button>
        </div>
      </div>`;

    $$('[data-thread-action]').forEach(b => b.addEventListener('click', () => threadAction(b.dataset.threadAction)));
    $('#ai-reply').addEventListener('click', generateAiReply);
    $('#reply-send').addEventListener('click', () => sendFromEditor(thread));
    loadPendingAiReply(id);
  } catch (e) {
    reader.innerHTML = `<div class="empty-reader">${escapeHtml(e.message)}</div>`;
  }
}

async function loadPendingAiReply(threadId) {
  try {
    const { response } = await api(`/api/email/threads/${encodeURIComponent(threadId)}/ai-response`);
    if (!response || activeThread !== threadId) return;
    activeAiResponseId = response.id;
    $('#reply-body').value = response.body;
    $('#reply-status').textContent = `AI reply ready for review · ${response.contextMessages} messages used.`;
  } catch { /* ignore */ }
}

async function generateAiReply() {
  const status = $('#reply-status');
  const btn = $('#ai-reply');
  btn.disabled = true;
  status.textContent = 'Generating AI reply…';
  try {
    const r = await api('/api/email/ai-reply', {
      threadId: activeThread,
      tone: $('#reply-tone').value,
      length: $('#reply-length').value
    });
    activeAiResponseId = r.responseId;
    $('#reply-body').value = r.body;
    status.textContent = `AI draft ready · ${r.contextMessages} messages used · Click Review & send when ready.`;
  } catch (e) {
    status.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
}

async function sendFromEditor(thread) {
  const body = $('#reply-body').value.trim();
  if (!body) return toast('Write or generate a reply first.');
  const lastMsg = activeThreadData.messages.at(-1);
  const recipient = lastMsg.direction === 'inbound' ? lastMsg.fromEmail : (thread.contactId?.email || (lastMsg.toEmails || [])[0] || '');
  if (!recipient) return toast('Could not determine recipient email.');
  if (!confirm(`Send this reply to ${recipient}?`)) return;
  try {
    await api('/api/email/send', {
      threadId: activeThread,
      aiResponseId: activeAiResponseId || undefined,
      to: [recipient],
      subject: /^re:/i.test(thread.subject || '') ? thread.subject : `Re: ${thread.subject || ''}`,
      text: body,
      idempotencyKey: activeAiResponseId ? `ai-response-${activeAiResponseId}` : crypto.randomUUID(),
      replyToMessageId: lastMsg.rfcMessageId || lastMsg.providerMessageId || lastMsg._id,
      approved: true
    });
    activeAiResponseId = null;
    toast('Email accepted by provider.');
    await openThread(activeThread);
    await loadInbox();
  } catch (e) {
    toast(e.message);
  }
}

async function threadAction(action) {
  if (!activeThread || !activeThreadData) return;
  try {
    const patch = action === 'archive'
      ? { state: 'archived' }
      : action === 'trash'
        ? { state: 'trash' }
        : action === 'unread'
          ? { isRead: false }
          : { isStarred: !activeThreadData.thread.isStarred };
    await api(`/api/email/threads/${activeThread}`, patch, 'PATCH');
    toast('Conversation updated.');
    await loadInbox();
    if (action === 'archive' || action === 'trash') {
      activeThread = null;
      $('#message-reader').innerHTML = '<div class="empty-reader"><b>Conversation moved</b><span>Select another email to continue.</span></div>';
    } else {
      openThread(activeThread);
    }
  } catch (e) {
    toast(e.message);
  }
}

function openCompose() {
  $('#compose-modal')?.classList.remove('hidden');
  if ($('#compose-status')) $('#compose-status').textContent = '';
  if ($('#compose-form')) $('#compose-form').dataset.draftId = '';
}
async function saveCompose() {
  try {
    const data = await api('/api/email/drafts', {
      id: $('#compose-form').dataset.draftId || undefined,
      to: $('#compose-to').value ? [$('#compose-to').value.trim()] : [],
      subject: $('#compose-subject').value,
      bodyText: $('#compose-body').value
    });
    $('#compose-form').dataset.draftId = data.draft._id;
    $('#compose-status').textContent = 'Draft saved.';
  } catch (e) {
    $('#compose-status').textContent = e.message;
  }
}
async function sendCompose(e) {
  e.preventDefault();
  const to = $('#compose-to').value.trim(), subject = $('#compose-subject').value.trim(), text = $('#compose-body').value.trim();
  if (!confirm(`Send this email to ${to}?`)) return;
  try {
    await api('/api/email/send', { to: [to], subject, text, idempotencyKey: crypto.randomUUID(), approved: true, draftId: $('#compose-form').dataset.draftId || undefined });
    toast('Email accepted by provider.');
    $('#compose-modal').classList.add('hidden');
    $('#compose-form').reset();
    loadInbox();
  } catch (err) {
    $('#compose-status').textContent = err.message;
  }
}

/* ---------------- Other Workspace Pages ---------------- */
function contactsPage() {
  return `<div class="page-header"><div><h1>Contacts</h1><p>People linked to discovered businesses.</p></div><button class="button button-primary" id="contact-add" type="button">+ Add contact</button></div><section class="panel"><div id="contacts-table">Loading contacts…</div></section>`;
}
async function loadContacts() {
  const box = $('#contacts-table');
  try {
    const { items } = await api('/api/contacts');
    box.innerHTML = items.length
      ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Name</th><th>Business</th><th>Email</th><th>Phone</th><th>Title</th><th>Action</th></tr></thead><tbody>${items.map(c => `<tr><td><b>${escapeHtml([c.firstName, c.lastName].filter(Boolean).join(' ') || '—')}</b></td><td>${escapeHtml(c.businessId?.name || '—')}</td><td>${escapeHtml(c.email || '—')}</td><td>${escapeHtml(c.phone || '—')}</td><td>${escapeHtml(c.title || '—')}</td><td>${c.email ? `<button class="button button-outline button-sm" type="button" data-generate-email="${escapeHtml(c._id)}">AI draft</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="not-connected">No contacts yet.</p>';
    $$('[data-generate-email]').forEach(b => b.onclick = async () => {
      try { await api(`/api/contacts/${b.dataset.generateEmail}/generate-email`, {}); toast('AI email draft queued.'); } catch (e) { toast(e.message); }
    });
    $('#contact-add').onclick = async () => {
      const email = prompt('Contact email');
      if (!email) return;
      const leadId = prompt('Lead ID to link this contact to');
      if (!leadId) return;
      try { await api('/api/contacts', { leadId, email }); loadContacts(); } catch (e) { toast(e.message); }
    };
  } catch (e) {
    box.textContent = e.message;
  }
}

function campaignsPage() {
  return `<div class="page-header"><div><h1>Campaigns</h1><p>Organize outreach campaigns and statuses.</p></div><button class="button button-primary" id="campaign-add" type="button">+ New campaign</button></div><section class="panel"><div id="campaign-list">Loading campaigns…</div></section>`;
}
async function loadCampaigns() {
  try {
    const { items } = await api('/api/campaigns');
    $('#campaign-list').innerHTML = items.length
      ? items.map(c => `<div class="campaign-row"><b>${escapeHtml(c.name)}</b><select class="range-select" data-campaign="${escapeHtml(c._id)}">${['draft', 'active', 'paused', 'completed'].map(x => `<option ${x === c.status ? 'selected' : ''}>${x}</option>`).join('')}</select><small>${escapeHtml(c.description || 'No description')}</small></div>`).join('')
      : '<p class="not-connected">No campaigns created yet.</p>';
    $$('[data-campaign]').forEach(x => x.onchange = async () => {
      try { await api(`/api/campaigns/${x.dataset.campaign}`, { status: x.value }, 'PATCH'); toast('Campaign updated.'); } catch (e) { toast(e.message); }
    });
    $('#campaign-add').onclick = async () => {
      const name = prompt('Campaign name');
      if (!name) return;
      try { await api('/api/campaigns', { name }); loadCampaigns(); } catch (e) { toast(e.message); }
    };
  } catch (e) {
    $('#campaign-list').textContent = e.message;
  }
}

function emailStudioPage() {
  return `<div class="page-header"><div><h1>Email Studio</h1><p>Compose outreach drafts and generate contextual AI replies.</p></div><button class="button button-primary" id="studio-compose" type="button">+ Compose email</button></div><div id="email-studio-status" class="demo-banner">Checking email connection…</div><section class="panel"><h3 style="margin-bottom:8px">Reply with AI inside Inbox</h3><p class="not-connected" style="margin-bottom:14px">Open any thread in Inbox to see the full conversation with the reply composer and AI reply controls right below.</p><button class="button button-outline" type="button" data-page="inbox">Open Inbox</button></section>`;
}
async function loadEmailStudioStatus() {
  const box = $('#email-studio-status');
  try {
    const email = await api('/api/email/status');
    if (email.gmailConnected) box.innerHTML = `<b>Gmail connected</b><span>${escapeHtml(email.gmailAccount || '')} · Sync ${escapeHtml(email.syncStatus || 'ready')}</span>`;
    else if (email.gmailOAuthConfigured) box.innerHTML = '<b>Gmail ready</b><span>Connect Gmail in Inbox to sync two-way mail.</span>';
    else box.innerHTML = `<b>${email.smtpConfigured ? 'SMTP sending available' : 'Email setup needed'}</b><span>Configure Gmail OAuth or SMTP credentials on the server.</span>`;
  } catch (e) {
    box.innerHTML = `<b>Email status unavailable</b><span>${escapeHtml(e.message)}</span>`;
  }
}

function activityPage() {
  return `<div class="page-header"><div><h1>Activity logs</h1><p>Recent events recorded in your workspace.</p></div></div><section class="panel"><div id="activity-list" class="activity-list">Loading activity…</div></section>`;
}
async function loadActivity() {
  try {
    const d = await api('/api/activity?limit=100');
    $('#activity-list').innerHTML = activityMarkup(d.items);
  } catch (e) {
    $('#activity-list').textContent = e.message;
  }
}

function integrationsPage() {
  return `<div class="page-header"><div><h1>Integrations</h1><p>Live configuration and provider connection state.</p></div></div><section class="panel"><div id="integrations-list" class="status-grid">Checking…</div></section>`;
}
async function loadIntegrations() {
  try {
    const [email, p] = await Promise.all([api('/api/email/status'), api('/api/providers')]);
    const providers = Object.fromEntries((p.providers || []).map(x => [x.id, x]));
    const rows = [
      ['Gmail', email.gmailConnected ? 'Connected' : 'Not connected', email.gmailConnected ? 'good' : 'neutral'],
      ['SMTP', email.smtpConfigured ? 'Configured' : 'Not configured', email.smtpConfigured ? 'good' : 'neutral'],
      ['AI assistant', providers['ai-writing']?.configured ? 'Ready' : 'Unavailable', providers['ai-writing']?.configured ? 'good' : 'bad'],
      ['Website inspector', providers['website-inspector']?.configured ? 'Enabled' : 'Disabled', providers['website-inspector']?.configured ? 'good' : 'neutral']
    ];
    $('#integrations-list').innerHTML = rows.map(([k, v, tone]) => `<div class="status-cell"><small><i class="status-light status-light--${tone}"></i>${k}</small><b>${v}</b></div>`).join('');
  } catch (e) {
    $('#integrations-list').textContent = e.message;
  }
}

function automationPage() {
  return `<div class="page-header"><div><h1>Automation</h1><p>Background worker availability and your recent tasks.</p></div><button class="button button-outline" id="automation-refresh" type="button">${ICONS.refresh} Refresh</button></div><section class="panel"><div id="automation-health" class="status-grid">Checking…</div></section><section class="panel"><div class="panel-head"><h3>Recent tasks</h3></div><div id="automation-tasks" class="activity-list"></div></section>`;
}
async function loadAutomation() {
  const run = async () => {
    try {
      const [h, t] = await Promise.all([api('/api/automation/health'), api('/api/tasks?limit=30')]);
      $('#automation-health').innerHTML = `<div class="status-cell"><small><i class="status-light status-light--${h.workerAvailable ? 'good' : 'bad'}"></i>Worker service</small><b>${h.workerAvailable ? 'Ready' : 'Offline'}</b></div>` +
        Object.entries(h.counts || {}).map(([k, v]) => `<div class="status-cell"><small>${escapeHtml(k)}</small><b>${v}</b></div>`).join('');
      $('#automation-tasks').innerHTML = activityMarkup(t.tasks || []);
    } catch (e) {
      $('#automation-health').textContent = e.message;
    }
  };
  $('#automation-refresh').onclick = run;
  run();
}

function settingsPage() {
  return `
    <div class="page-header"><div><h1>Settings</h1><p>Manage your profile, AI reply policy, and theme.</p></div></div>
    <section class="panel">
      <div class="panel-head"><h3>Profile</h3></div>
      <form id="settings-profile-form" class="settings-form">
        <label>Full name<input id="settings-name" maxlength="120"></label>
        <label>Company name<input id="settings-company" maxlength="160"></label>
        <div class="settings-readonly"><span>Account email</span><strong id="settings-email">Loading…</strong></div>
        <p id="settings-status" class="not-connected"></p>
        <div><button class="button button-primary" type="submit">Save profile</button></div>
      </form>
    </section>
    <section class="panel">
      <div class="panel-head"><h3>AI reply sending</h3></div>
      <div class="settings-form">
        <label>Sending policy
          <select id="ai-reply-mode" class="range-select">
            <option value="review">Review every reply before sending (recommended)</option>
            <option value="auto_send">Automatically send replies to matched Gmail prospects</option>
          </select>
        </label>
        <p class="not-connected">Automatic replies run only for known contacts replying in a Gmail thread with a prior message you sent. Manual AI replies always stay unsent until you click Review &amp; send.</p>
        <p id="ai-reply-mode-status" class="not-connected"></p>
        <div><button id="ai-reply-mode-save" class="button button-outline" type="button">Save AI reply setting</button></div>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><h3>Appearance</h3></div>
      <button id="settings-theme" class="button button-outline" type="button">Toggle theme</button>
    </section>`;
}
async function loadSettings() {
  try {
    const [{ profile }, replyMode] = await Promise.all([api('/api/settings/profile'), api('/api/settings/ai-reply')]);
    $('#settings-name').value = profile.fullName || '';
    $('#settings-company').value = profile.companyName || '';
    $('#settings-email').textContent = profile.email || 'Not available';
    $('#ai-reply-mode').value = replyMode.mode || 'review';
  } catch (e) {
    $('#settings-status').textContent = e.message;
  }
  $('#ai-reply-mode-save').onclick = async () => {
    const btn = $('#ai-reply-mode-save'), status = $('#ai-reply-mode-status');
    btn.disabled = true;
    status.textContent = 'Saving…';
    try {
      const r = await api('/api/settings/ai-reply', { mode: $('#ai-reply-mode').value }, 'PATCH');
      $('#ai-reply-mode').value = r.mode;
      status.textContent = r.mode === 'auto_send' ? 'Automatic sending enabled for verified Gmail threads.' : 'AI replies will wait for your review.';
    } catch (e) {
      status.textContent = e.message;
    } finally {
      btn.disabled = false;
    }
  };
  const themeBtn = $('#settings-theme');
  themeBtn.textContent = state.dark ? 'Switch to soft light theme' : 'Switch to dark theme';
  themeBtn.onclick = () => {
    state.dark = !state.dark;
    applyTheme();
    themeBtn.textContent = state.dark ? 'Switch to soft light theme' : 'Switch to dark theme';
  };
  $('#settings-profile-form').onsubmit = async e => {
    e.preventDefault();
    try {
      const { profile } = await api('/api/settings/profile', { fullName: $('#settings-name').value, companyName: $('#settings-company').value }, 'PATCH');
      state.user = { ...state.user, fullName: profile.fullName, companyName: profile.companyName };
      $('#app-user-name').textContent = profile.fullName || 'Workspace owner';
      $('.user-avatar').textContent = initials(state.user);
      $('#settings-status').textContent = 'Profile saved.';
    } catch (err) {
      $('#settings-status').textContent = err.message;
    }
  };
}

/* ---------------- Router ---------------- */
function goPage(id) {
  state.page = id;
  const [title] = pageInfo[id] || pageInfo.overview;
  $('#page-crumb').textContent = title;
  const content = $('#app-content');
  content.classList.toggle('is-chat-mode', id === 'discover');

  const views = {
    overview: overviewPage,
    discover: discoveryPage,
    leads: leadsPage,
    research: researchPage,
    contacts: contactsPage,
    'email-studio': emailStudioPage,
    campaigns: campaignsPage,
    inbox: inboxPage,
    analytics: analyticsPage,
    'activity-logs': activityPage,
    integrations: integrationsPage,
    automation: automationPage,
    settings: settingsPage
  };
  content.innerHTML = (views[id] || overviewPage)();
  $$('.app-view [data-page]').forEach(x => x.classList.toggle('active', x.dataset.page === id));
  closeMobileNav();

  if (id === 'overview') loadOverview();
  if (id === 'discover') {
    $('#discovery-chat-form').onsubmit = runDiscoveryChat;
    $('#discovery-chat-new').onclick = newDiscoveryChat;
    $('#discovery-filter-submit').onclick = runDiscoveryFilterSearch;
    $('#toggle-discovery-filters').onclick = () => {
      discoveryFiltersOpen = !discoveryFiltersOpen;
      $('#composer-filters').classList.toggle('hidden', !discoveryFiltersOpen);
      $('#toggle-discovery-filters').classList.toggle('is-open', discoveryFiltersOpen);
    };
    const ta = $('#discovery-chat-input');
    ta.addEventListener('input', () => {
      ta.style.height = 'auto';
      ta.style.height = Math.min(140, ta.scrollHeight) + 'px';
    });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        runDiscoveryChat();
      }
    });
    $('#discovery-chat-messages').addEventListener('click', async event => {
      const sample = event.target.closest('[data-sample-prompt]');
      if (sample) {
        ta.value = sample.dataset.samplePrompt;
        runDiscoveryChat();
        return;
      }
      const analyzeBtn = event.target.closest('[data-chat-analyze]');
      if (analyzeBtn) {
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = 'Queuing…';
        try {
          const task = await api(`/api/businesses/${encodeURIComponent(analyzeBtn.dataset.chatAnalyze)}/ai-research`, {});
          analyzeBtn.textContent = 'Queued';
          toast(`Analysis ${task.task?.status || 'queued'}. Open Research to view results.`);
        } catch (err) {
          analyzeBtn.disabled = false;
          analyzeBtn.textContent = 'Analyze';
          toast(err.message);
        }
      }
    });
    loadDiscoveryChat();
  }
  if (id === 'leads') {
    leadPageNumber = 1;
    loadLeads();
    $('#lead-search-button').onclick = () => { leadPageNumber = 1; loadLeads(); };
    $('#lead-search').onkeydown = e => { if (e.key === 'Enter') { leadPageNumber = 1; loadLeads(); } };
    $('#lead-status').onchange = () => { leadPageNumber = 1; loadLeads(); };
    $('#lead-prev').onclick = () => { if (leadPageNumber > 1) { leadPageNumber--; loadLeads(); } };
    $('#lead-next').onclick = () => { leadPageNumber++; loadLeads(); };
  }
  if (id === 'research') {
    $('#research-refresh').onclick = loadResearch;
    loadResearch();
  }
  if (id === 'inbox') {
    $('#inbox-threads').dataset.page = '1';
    loadInbox();
    $$('[data-folder]').forEach(x => x.onclick = () => {
      inboxFolder = x.dataset.folder;
      $('#inbox-threads').dataset.page = '1';
      $$('[data-folder]').forEach(y => y.classList.toggle('active', y === x));
      loadInbox();
    });
    $('#inbox-search-button').onclick = () => { $('#inbox-threads').dataset.page = '1'; loadInbox(); };
    $('#inbox-search').onkeydown = e => { if (e.key === 'Enter') { $('#inbox-threads').dataset.page = '1'; loadInbox(); } };
    $('#inbox-compose').onclick = openCompose;
    $('#compose-close').onclick = () => $('#compose-modal').classList.add('hidden');
    $('#compose-save').onclick = saveCompose;
    $('#compose-form').onsubmit = sendCompose;
  }
  if (id === 'email-studio') {
    $('#studio-compose').onclick = () => { goPage('inbox'); setTimeout(openCompose, 0); };
    loadEmailStudioStatus();
  }
  if (id === 'contacts') loadContacts();
  if (id === 'campaigns') loadCampaigns();
  if (id === 'analytics') { loadAnalytics(); $('#analytics-days').onchange = loadAnalytics; }
  if (id === 'activity-logs') loadActivity();
  if (id === 'integrations') loadIntegrations();
  if (id === 'automation') loadAutomation();
  if (id === 'settings') loadSettings();
}

/* ---------------- Global Event Wiring ---------------- */
document.addEventListener('click', e => {
  const auth = e.target.closest('[data-auth]');
  if (auth) { e.preventDefault(); showAuth(auth.dataset.auth); return; }
  const page = e.target.closest('[data-page]');
  if (page && state.user) { e.preventDefault(); goPage(page.dataset.page); return; }
});

$('#back-home')?.addEventListener('click', () => {
  $('#auth-view').classList.add('hidden');
  $('#site-view').classList.remove('hidden');
});

$('#logout-button')?.addEventListener('click', () => {
  api('/api/auth/logout', {}).then(() => {
    state.user = null;
    $('#app-view').classList.add('hidden');
    $('#site-view').classList.remove('hidden');
  }).catch(e => toast(e.message));
});

$('#auth-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  clearNotice();
  const submit = $('#submit'), label = submit.querySelector('.submit-label'), spinner = submit.querySelector('.spinner');
  const email = $('#email').value.trim().toLowerCase(), password = $('#password').value, confirmVal = $('#confirm-password').value;
  $$('.field-error').forEach(x => x.textContent = '');
  $$('.field-group input').forEach(x => x.classList.remove('invalid'));
  if ((state.mode === 'register' || state.mode === 'reset') && password !== confirmVal) {
    $('#confirm-password').classList.add('invalid');
    $('#confirm-error').textContent = 'Passwords do not match.';
    return;
  }
  if (state.mode === 'reset' && !new URLSearchParams(location.search).get('token')) {
    setNotice('This reset link is invalid. Request a new password reset.');
    return;
  }
  submit.disabled = true;
  label.classList.add('hidden');
  spinner.classList.remove('hidden');
  try {
    if (state.mode === 'forgot') {
      await api('/api/auth/forgot-password', { email });
      setNotice('If the account exists, a reset email will be sent.', 'success');
      return;
    }
    if (state.mode === 'reset') {
      await api('/api/auth/reset-password', { token: new URLSearchParams(location.search).get('token'), password });
      setNotice('Password updated. You can now sign in.', 'success');
      setTimeout(() => authMode('login'), 1200);
      return;
    }
    const data = await api(`/api/auth/${state.mode}`, { email, password });
    showApp(data.user);
  } catch (err) {
    setNotice(err.message);
  } finally {
    submit.disabled = false;
    label.classList.remove('hidden');
    spinner.classList.add('hidden');
  }
});

$('#show-password')?.addEventListener('click', () => {
  const input = $('#password');
  input.type = input.type === 'password' ? 'text' : 'password';
  $('#show-password').textContent = input.type === 'password' ? 'Show' : 'Hide';
});

$('#theme-toggle')?.addEventListener('click', () => { state.dark = !state.dark; applyTheme(); });
$('#app-theme-toggle')?.addEventListener('click', () => { state.dark = !state.dark; applyTheme(); });
$('#quick-action')?.addEventListener('click', () => goPage('discover'));
$('#user-menu')?.addEventListener('click', () => goPage('settings'));
$('#mobile-menu')?.addEventListener('click', () => {
  $('#app-sidebar').classList.toggle('open');
  $('#sidebar-backdrop').classList.toggle('open');
});
$('#sidebar-backdrop')?.addEventListener('click', closeMobileNav);

$('.menu-toggle')?.addEventListener('click', e => {
  const nav = $('.desktop-links');
  nav.classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', nav.classList.contains('open'));
});

$('#notifications')?.addEventListener('click', async () => {
  try {
    const d = await api('/api/notifications');
    if (!d.items.length) return toast('No notifications yet.');
    const n = d.items.find(x => !x.readAt) || d.items[0];
    toast(`${n.title || 'Notification'}: ${n.body || ''}${d.unread ? ` (${d.unread} unread)` : ''}`);
    if (!n.readAt) {
      await api('/api/notifications/' + n._id, { read: true }, 'PATCH');
      refreshNotifDot();
    }
  } catch (e) {
    toast(e.message);
  }
});

$('#global-search')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' && state.user) {
    pendingLeadSearch = e.target.value.trim();
    goPage('leads');
  }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('#global-search')?.focus();
  }
  if (e.key === 'Escape') closeMobileNav();
});

applyTheme();
if ($('#year')) $('#year').textContent = new Date().getFullYear();

const returnParams = new URLSearchParams(location.search);
if (returnParams.has('token') && location.pathname === '/reset-password') {
  showAuth('reset');
} else if (location.pathname === '/login') {
  showAuth('login');
} else if (location.pathname === '/register') {
  showAuth('register');
} else if (location.pathname === '/forgot-password') {
  showAuth('forgot');
} else if (returnParams.get('email') === 'gmail-connected') {
  api('/api/auth/me')
    .then(({ user }) => {
      state.page = 'inbox';
      showApp(user);
      toast('Gmail connected.');
    })
    .catch(() => {
      showAuth('login');
      setNotice('Gmail connected, but your session could not be restored. Please sign in again.');
    });
} else {
  $('#site-view').classList.remove('hidden');
  $('#auth-view').classList.add('hidden');
  $('#app-view').classList.add('hidden');
}

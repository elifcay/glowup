import { icon as svg } from './icons.js';
// Uygulama girişi: yönlendirme, sekmeler, açılış
import * as store from './store.js';
import { t, setLang } from './i18n.js';
import { $, esc } from './util.js';
import { CONFIG } from './config.js';
import { todayView } from './views/today.js';
import { sectionsView, sectionView, itemEditView } from './views/routines.js';
import { workoutView, workoutEditView, sessionView, exerciseView } from './views/workout.js';
import { activeView } from './views/active.js';
import { progressView } from './views/progress.js';
import { profileView, importView, bodyView } from './views/profile.js';
import { welcomeView, setAuthMode } from './views/welcome.js';
import * as auth from './auth.js';
import * as push from './push.js';
import { loadSample } from './sample.js';
import { isRemoved, secMeta } from './sections.js';
import { faceView } from './views/faceyoga.js';
import { friendsView } from './views/friends.js';
import * as social from './social.js';

const routes = [
  [/^$|^today(?:\/(\d{4}-\d{2}-\d{2}))?$/, (m) => todayView(m[1]), 'today'],
  [/^sections$/, () => sectionsView(), 'sections'],
  [/^section\/([\w-]+)$/, (m) => sectionView(m[1]), 'sections'],
  [/^item\/([\w-]+)(?:\/([\w-]+))?$/, (m) => itemEditView(m[1], m[2]), 'sections'],
  [/^face\/([\w-]+)$/, (m) => faceView(m[1]), 'sections'],
  [/^workout(?:\/(program|workouts|calendar|records|library))?$/, (m) => workoutView(m[1] || 'program'), 'workout'],
  [/^workout\/edit\/([\w-]+)$/, (m) => workoutEditView(m[1]), 'workout', { static: true }],
  [/^workout\/active$/, () => activeView(), 'workout', { static: true }],
  [/^workout\/session\/([\w-]+)$/, (m) => sessionView(m[1]), 'workout'],
  [/^workout\/exercise\/([\w-]+)$/, (m) => exerciseView(m[1]), 'workout'],
  [/^progress$/, () => progressView(), 'progress'],
  [/^profile$/, () => profileView(), 'profile'],
  [/^friends$/, () => friendsView(), 'profile', { static: true }],
  [/^import$/, () => importView(), 'profile', { static: true }],
  [/^body$/, () => bodyView(), 'profile'],
];

const TABS = [
  ['today', '#/today', 'calendar', 'tabToday'],
  ['sections', '#/sections', 'list', 'tabSections'],
  ['workout', '#/workout', 'dumbbell', 'tabWorkout'],
  ['progress', '#/progress', 'chart', 'tabProgress'],
  ['profile', '#/profile', 'user', 'tabProfile'],
];

let current = null;
let cleanup = null;

function renderTabs(active) {
  $('#tabs').innerHTML = TABS.filter(([k]) => k !== 'workout' || active === 'workout' || !isRemoved('workout')).map(
    ([k, href, ic, label]) =>
      `<a href="${href}" class="tab ${k === active ? 'on' : ''}"><span class="tab-ic">${svg((k === 'workout' && store.profile().secEdits?.workout?.icon) || ic, 22)}${k === 'profile' && social.pending() ? '<i class="tab-dot"></i>' : ''}</span><span class="tab-t">${esc((k === 'workout' && store.profile().secEdits?.workout?.name) || t(label))}</span></a>`
  ).join('');
}

export function render({ keepScroll = false } = {}) {
  const path = location.hash.replace(/^#\/?/, '').split('?')[0];
  const view = $('#view');
  const scroll = keepScroll ? window.scrollY : 0;

  const prof = store.profile();
  if (!prof.onboarded) {
    cleanup && cleanup();
    cleanup = null;
    current = { static: true };
    $('#tabs').style.display = 'none';
    const v = welcomeView();
    view.innerHTML = v.html;
    v.mount && v.mount(view);
    return;
  }
  $('#tabs').style.display = '';

  for (const [re, fn, tab, opts = {}] of routes) {
    const m = path.match(re);
    if (!m) continue;
    cleanup && cleanup();
    cleanup = null;
    current = { path, tab, ...opts };
    const v = fn(m);
    view.innerHTML = v.html;
    renderTabs(tab);
    document.body.classList.toggle('in-workout', path === 'workout/active');
    const c = v.mount && v.mount(view);
    if (typeof c === 'function') cleanup = c;
    window.scrollTo(0, scroll);
    return;
  }
  location.hash = '#/today';
}

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

async function boot() {
  // Hesap sistemi (Supabase) yapılandırılmışsa giriş iste
  if (CONFIG.supabaseUrl && CONFIG.supabaseKey) {
    const user = await auth.init();
    if (!user || auth.fromLink() === 'recovery') {
      // Giriş/kayıt karşılama ekranının içinde
      store.openNamespace('local');
      setLang(store.profile().lang || 'tr');
      $('#tabs').style.display = 'none';
      if (auth.fromLink()) setAuthMode(auth.fromLink() === 'recovery' ? 'newpw' : 'signin', auth.fromLink() === 'expired' ? t('linkExpired') : '');
      const v = welcomeView({ withAuth: true });
      $('#view').innerHTML = v.html;
      v.mount($('#view'));
      return;
    }
    store.openNamespace(user.id);
    await store.sync();
    // Kullanıcı adı tablosu sonradan geldi: eski hesaplarda profildeki adı bir kez kaydet
    if (!user.user_metadata?.username && store.profile().name && !localStorage.getItem('glowup:un:' + user.id)) {
      auth.setUsername(store.profile().name).then(() => localStorage.setItem('glowup:un:' + user.id, '1'));
    }
    // İlk girişte ayrı bir ekran gösterme: karşılamada yazılan ad ve örnek plan tercihi uygulanır
    if (!store.profile().onboarded) {
      const p = auth.takePending() || {};
      setLang(p.lang || 'tr');
      if (p.sample) loadSample();
      store.saveProfile({ name: p.name || user.user_metadata?.username || (user.email || '').split('@')[0], lang: p.lang || 'tr', tz: Intl.DateTimeFormat().resolvedOptions().timeZone, onboarded: true });
    }
  } else {
    store.openNamespace('local');
  }

  const prof = store.profile();
  setLang(prof.lang || 'tr');

  window.addEventListener('hashchange', () => render());
  store.subscribe(() => {
    social.progressSoon();
    if (current && !current.static) render({ keepScroll: true });
  });
  // Arkadaş isteği, gelen rutin ya da fotoğraf değişince
  social.onChange(() => {
    if (!current?.tab) return;
    if (current.static) renderTabs(current.tab);
    else render({ keepScroll: true });
  });
  social.load();
  // Uygulama öne gelince eşitle ve günü tazele
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      store.sync();
      social.load();
      if (current && !current.static) render({ keepScroll: true });
    }
  });
  render();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    // Bildirime dokununca açık uygulama ilgili sayfaya gider
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'open' && e.data.url) { const h = new URL(e.data.url).hash; if (h) { if (location.hash === h) render(); else location.hash = h; } }
    });
    // Bildirim izni varsa aboneliği sessizce sunucuya tazele (sunucu sonradan kurulduysa da kayıt olur)
    if (CONFIG.supabaseUrl && auth.client() && push.status() === 'granted') setTimeout(() => push.enable().catch(() => {}), 3000);
  }
}

boot();

import * as store from '../store.js';
import * as M from '../model.js';
import { secMeta, secColor, secIcon, secLabel, customSections, quickSteps } from '../sections.js';
import { t, dayLong, dayShort, DAY_ORDER, monthName, getLang, setLang } from '../i18n.js';
import { relocalizeSample } from '../sample.js';
import { esc, dayKey, addDays, weekday, num, parseDay, toast } from '../util.js';
import { openSheet, fmtDur, workoutDaysText } from '../ui.js';
import * as social from '../social.js';
import { icon } from '../icons.js';
import { go } from '../app.js';
import { startWorkout } from './active.js';
import { occSheet } from './move.js';
import { playVideo } from './video.js';
import { itemDetails } from './routines.js';

let monthOpen = false;
let filter = 'all';
const openRows = new Set(); // açık satırlar: işaretleyince yenilenen ekranda da açık kalsın
// Başka sayfaya geçince filtre sıfırlanır; yoksa yeni eklenen rutin Bugün'de gizli kalıyordu
addEventListener('hashchange', () => { if (!/^#?\/?(today|$)/.test(location.hash)) filter = 'all'; });

const BASE_ORDER = ['face_yoga', 'workout', 'skincare', 'supplement', 'skill'];
const order = () => [...BASE_ORDER, ...customSections().map((s) => s.id)];
const colorOf = (sec) => secColor(sec);

function buildEntries(day, today) {
  const out = [];
  for (const item of M.items()) {
    for (const slot of M.occurrences(item, day)) {
      const moved = String(slot).includes('@');
      if (item.section === 'skill') out.push({ kind: 'skill', sec: 'skill', time: M.slotTime(slot) || item.times?.[0] || '', item, slot, moved });
      else out.push({ kind: 'item', sec: item.section, time: M.slotTime(slot), item, slot, moved });
    }
  }
  const done = M.sessionsOn(day);
  const active = store.getActive();
  const planned = M.workoutsForDay(day);
  for (const w of planned) out.push({ kind: 'workout', sec: 'workout', time: w.time || '', w, session: done.find((s) => s.workoutId === w.id), active: active?.workoutId === w.id, moved: !!w._move });
  for (const s of done.filter((x) => !planned.some((w) => w.id === x.workoutId))) out.push({ kind: 'workout', sec: 'workout', time: s.start ? new Date(s.start).toTimeString().slice(0, 5) : '', w: { name: s.name, exercises: s.entries }, session: s });
  if (active && day === today && !out.some((e) => e.active)) out.push({ kind: 'workout', sec: 'workout', time: '', w: { name: active.name, exercises: active.entries }, active: true });
  return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

const isDone = (e, day) =>
  e.kind === 'workout' ? !!e.session : !!M.getLog(e.item.id, day, e.slot || '')?.done;

const PARTS = [
  ['morning', 'sunrise', (h) => h < 12],
  ['noon', 'sun', (h) => h >= 12 && h < 17],
  ['evening', 'sunset', (h) => h >= 17 && h < 21],
  ['night', 'moon', (h) => h >= 21],
];

function greeting() {
  const h = new Date().getHours();
  return t(h < 5 ? 'hiNight' : h < 12 ? 'hiMorning' : h < 18 ? 'hiDay' : h < 22 ? 'hiEvening' : 'hiNight');
}

// İç içe halkalar (İlerleme sayfası kullanıyor)
export function rings(groups, size = 148) {
  const sw = groups.length > 3 ? 8.5 : 11, gap = groups.length > 3 ? 2.5 : 3;
  const c = size / 2;
  return `<svg class="rings" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${groups.map((g, i) => {
    const r = c - sw / 2 - i * (sw + gap);
    if (r < 10) return '';
    const C = 2 * Math.PI * r;
    return `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${g.color}" stroke-opacity=".18" stroke-width="${sw}"/>
      <circle class="ring-val" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${g.color}" stroke-width="${sw}" stroke-linecap="round"
        stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - g.ratio)}" transform="rotate(-90 ${c} ${c})"/>`;
  }).join('')}</svg>`;
}

// Degrade halka: üstte küçük boşluk; yay boyunca mor → macenta → kırmızı → turuncu
const STOPS = [[0, [154, 42, 182]], [0.42, [179, 48, 143]], [0.74, [208, 59, 58]], [1, [226, 69, 15]]];
function mix(t) {
  for (let k = 1; k < STOPS.length; k++) {
    const [t1, c1] = STOPS[k];
    const [t0, c0] = STOPS[k - 1];
    if (t <= t1) { const f = (t - t0) / (t1 - t0 || 1); return `rgb(${c0.map((v, n) => Math.round(v + (c1[n] - v) * f)).join(',')})`; }
  }
  return 'rgb(226,69,15)';
}
export function gradRing(ratio, size = 110, sw = 9) {
  const r = Math.max(0, Math.min(1, ratio));
  const gap = 9; // derece, üstteki boşluğun yarısı
  const span = 360 - gap * 2;
  const p = r * span;
  const cap = (deg, color) => {
    const a = ((deg - 90) * Math.PI) / 180, rad = size / 2 - sw / 2;
    return `<i style="left:${size / 2 + rad * Math.cos(a) - sw / 2}px;top:${size / 2 + rad * Math.sin(a) - sw / 2}px;width:${sw}px;height:${sw}px;background:${color}"></i>`;
  };
  const stops = STOPS.map(([t, c]) => `rgb(${c.join(',')}) ${(t * p).toFixed(1)}deg`).join(',');
  return `<div class="gring" style="width:${size}px;height:${size}px;--sw:${sw}px">
    <span class="gr-track" style="background:conic-gradient(from ${gap}deg, #353535 0 ${span}deg, transparent 0)"></span>
    ${cap(gap, '#353535')}${cap(360 - gap, '#353535')}
    ${r > 0 ? `<span class="gr-val" style="background:conic-gradient(from ${gap}deg, ${stops}, transparent 0)"></span>${cap(gap, mix(0))}${cap(gap + p, mix(1))}` : ''}
  </div>`;
}

// Gün hücresi: numara + o günün rutin noktaları
function dayCell(key, selected, today, inMonth = true, label = '') {
  const list = buildEntries(key, today);
  // Bölüm başına bir nokta: o bölümün hepsi bittiyse dolu
  const dots = order().filter((s) => list.some((e) => e.sec === s)).map((s) => {
    const full = key <= today && list.filter((e) => e.sec === s).every((e) => isDone(e, key));
    return `<i style="--c:${colorOf(s)}" class="${full ? 'on' : ''}"></i>`;
  }).join('');
  return `<a href="#/today/${key}" class="dc ${key === selected ? 'sel' : ''} ${key === today ? 'today' : ''} ${inMonth ? '' : 'out'}">
    ${label ? `<small>${label}</small>` : ''}<span class="dn">${parseDay(key).getDate()}</span><span class="dots">${dots}</span></a>`;
}

// Ay görünümü: detaylı ızgara. Her kare: gün numarası, tamamlanma dolgusu, bölüm noktaları
function gridCell(key, selected, today, inMonth, idx) {
  const list = buildEntries(key, today);
  const past = key <= today;
  const r = past ? M.dayRatio(key) : null;
  const secs = order().filter((x) => list.some((e) => e.sec === x));
  const dots = secs.map((x) => {
    const full = past && list.filter((e) => e.sec === x).every((e) => isDone(e, key));
    return `<i style="--c:${colorOf(x)}" class="${full ? 'on' : ''}"></i>`;
  }).join('');
  return `<a href="#/today/${key}" data-pick class="gt ${key === selected ? 'sel' : ''} ${key === today ? 'today' : ''} ${inMonth ? '' : 'out'} ${past ? '' : 'future'} ${r === 1 ? 'full' : ''}" style="--r:${r || 0};--i:${idx}">
    <span class="gt-fill"></span><b>${parseDay(key).getDate()}</b>${r != null && r > 0 && r < 1 ? `<em>${Math.round(r * 100)}</em>` : ''}<span class="gt-dots">${dots}</span></a>`;
}

function calendar(day, today) {
  if (!monthOpen) {
    const monday = addDays(day, -((weekday(day) + 6) % 7));
    return `<div class="wk7">${Array.from({ length: 7 }, (_, i) => dayCell(addDays(monday, i), day, today, true, dayShort(DAY_ORDER[i]))).join('')}</div>`;
  }
  const d = parseDay(day);
  const first = dayKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const start = addDays(first, -((weekday(first) + 6) % 7));
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const k = addDays(start, i);
    if (i >= 35 && parseDay(k).getMonth() !== d.getMonth()) break;
    cells.push(gridCell(k, day, today, parseDay(k).getMonth() === d.getMonth(), i));
  }
    const inMonth = [];
  for (let k = first; parseDay(k).getMonth() === d.getMonth() && k <= today; k = addDays(k, 1)) { const r = M.dayRatio(k); if (r != null) inMonth.push(r); }
  const perfect = inMonth.filter((r) => r === 1).length;
  const avg = inMonth.length ? Math.round((inMonth.reduce((a, b) => a + b, 0) / inMonth.length) * 100) : 0;
  return `<div class="wk7 head">${DAY_ORDER.map((x) => `<small>${dayShort(x)}</small>`).join('')}</div><div class="mgrid">${cells.join('')}</div>
    <div class="m-foot"><span>${t('monthSum').replace('{d}', perfect).replace('{p}', avg)}</span>
      <span class="m-legend">${order().map((x) => `<i style="--c:${colorOf(x)}" title="${esc(secLabel(x))}"></i>`).join('')}</span></div>`;
}

export function todayView(dayParam) {
  const today = dayKey();
  const day = dayParam || today;
  // Bildirimden gelen rutin filtre yüzünden gizli kalmasın
  if (/[?&]focus=/.test(location.hash)) filter = 'all';
  const prof = store.profile();
  const d = parseDay(day);
  const isToday = day === today;
  const title = isToday ? t('today') : day === addDays(today, -1) ? t('yesterday') : day === addDays(today, 1) ? t('tomorrow') : dayLong(weekday(day));

  const all = buildEntries(day, today);
  all.forEach((e, i) => (e.idx = i));
  const secs = order().filter((s) => all.some((e) => e.sec === s));
  if (filter !== 'all' && !secs.includes(filter)) filter = 'all';
  const doneCount = all.filter((e) => isDone(e, day)).length;
  const ratio = all.length ? doneCount / all.length : 0;
  const groups = secs.map((s) => {
    const list = all.filter((e) => e.sec === s);
    const dn = list.filter((e) => isDone(e, day)).length;
    return { sec: s, color: colorOf(s), done: dn, total: list.length, ratio: list.length ? dn / list.length : 0 };
  });
  const streak = M.streak();

  const nowHM = new Date().toTimeString().slice(0, 5);
  const pending = all.filter((e) => !isDone(e, day));
  const next = isToday ? pending.find((e) => e.time && e.time >= nowHM) || pending.find((e) => e.time) || pending[0] : null;

  const entries = all.filter((e) => filter === 'all' || e.sec === filter);
  const byPart = PARTS.map(([k, ic, fn]) => [k, ic, entries.filter((e) => e.time && fn(Number(e.time.slice(0, 2))))]);
  const untimed = entries.filter((e) => !e.time);
  const part = (k, ic, list) => `<div class="tl-part">${icon(ic, 14)}<span>${t(k)}</span></div>${list.map((e) => row(e, day, today, e === next)).join('')}`;

  const html = `
    <div class="head-top">
  <div class="eyebrow">${title === t('today') ? `${dayLong(weekday(day))}, ${d.getDate()} ${monthName(d.getMonth())}` : title}</div>
      <button class="lang-btn" id="lang" aria-label="Language"><span class="${getLang() === 'tr' ? 'on' : ''}">TR</span><span class="${getLang() === 'en' ? 'on' : ''}">EN</span></button>
    </div>
    <header class="dash-head" id="calhead" role="button" aria-label="${monthOpen ? t('showWeek') : t('showMonth')}">
      <div>

        <h1 class="month-title">${monthName(d.getMonth())} <span>${d.getFullYear()}</span></h1>
      </div>
      <div class="head-act">
        <a class="cal-btn add" id="addr" href="#/sections" aria-label="${t('addRoutine')}">${icon('plus', 20)}</a>
        <span class="cal-btn ${monthOpen ? 'on' : ''}">${icon(monthOpen ? 'up' : 'calendar', 18)}</span>
      </div>
    </header>

    <div class="cal-strip ${monthOpen ? 'open' : ''}">
      ${monthOpen ? `<div class="row between center cal-nav"><button class="icon-btn small" data-jump="-m">${icon('left', 18)}</button><span class="muted small">${t('tapDay')}</span><button class="icon-btn small" data-jump="m">${icon('right', 18)}</button></div>` : ''}
      <div class="cal-wrap">
        ${monthOpen ? '' : `<button class="icon-btn small" data-jump="-7" aria-label="prev">${icon('left', 16)}</button>`}
        <div class="grow">${calendar(day, today)}</div>
        ${monthOpen ? '' : `<button class="icon-btn small" data-jump="7" aria-label="next">${icon('right', 16)}</button>`}
      </div>
      <button class="grabber" id="calmode" aria-label="${monthOpen ? t('showWeek') : t('showMonth')}"></button>
    </div>

    <section class="glow">
      <div class="glow-hi">
        ${social.avatar(social.me(), '', 'a', 'href="#/profile"')}
        <div class="grow">
          <small>${greeting()} ${icon('sparkle', 11)}</small>
          <b>${prof.name ? t('welcomeName').replace('{n}', esc(prof.name)) : t('welcomeNo')}</b>
          <span>${all.length ? t('mot' + (ratio >= 1 ? 4 : ratio >= 0.75 ? 3 : ratio >= 0.5 ? 2 : ratio > 0 ? 1 : 0)) : t('nothingToday')}</span>
        </div>
      </div>
      ${all.length ? `<div class="glow-sep"></div>
      <div class="glow-head">${ratio >= 1 ? `${t('congrats')}<br><span class="mg">${t('allDoneTitle')}</span>` : ratio > 0 ? t('glowHead').replace('{p}', Math.round(ratio * 100)) : t('glowStart')}</div>
      <div class="glow-body">
        <div class="glow-ring">${gradRing(ratio)}<span class="gdisc ${ratio >= 1 ? 'full' : ''}"></span><div class="glow-pct"><b class="${ratio >= 1 ? 'long' : ''}">${Math.round(ratio * 100)}<small>%</small></b></div></div>
        <div class="glow-stats">
          <div class="mg">${doneCount}<small>/${all.length} ${t('doneShort')}</small></div>
          <div class="lime">${streak}<small>${t('streakLabel')}</small></div>
          <div>${groups.filter((g) => g.done === g.total).length}<small>/${groups.length} ${t('tabSections').toLowerCase()}</small></div>
        </div>
      </div>
      <div class="pbars">${groups.map((g) => `<button class="pbar ${filter === g.sec ? 'on' : ''} ${filter !== 'all' && filter !== g.sec ? 'dim' : ''}" data-filter="${g.sec}" style="--c:${g.color}" aria-label="${esc(secLabel(g.sec))}">
        <span class="pbar-track"><i style="height:${g.ratio ? Math.max(g.ratio * 100, 14) : 0}%"></i></span><span class="pbar-ic">${icon(secIcon(g.sec), 14)}</span></button>`).join('')}</div>
      ${isToday ? `<div class="glow-next" ${next ? `style="--c:${colorOf(next.sec)}"` : ''}><i></i><span>${next ? `<b>${t('upNext')}</b> · ${next.time ? next.time + ' ' : ''}${esc(next.kind === 'workout' ? next.w.name : next.item.title)}` : ratio >= 1 ? t('allDoneText') : t('todayPlan').replace('{n}', all.length)}</span></div>` : ''}` : ''}
    </section>


    ${all.length ? `
      ${filter !== 'all' ? `<div class="filter-note" style="--c:${colorOf(filter)}"><i></i><b>${esc(secLabel(filter))}</b><button class="pill-btn" data-filter="all">${t('showAll')}</button></div>` : ''}
      <div class="tl">
        ${byPart.filter(([, , list]) => list.length).map(([k, ic, list]) => part(k, ic, list)).join('')}
        ${untimed.length ? part('anytime', 'clock', untimed) : ''}
      </div>`
      : `<div class="empty">${icon('sparkle', 28)}<p>${t('nothingToday')}</p><a class="btn primary" href="#/sections">${icon('plus', 17)} ${t('addRoutine')}</a></div>`}`;

  return {
    html,
    mount(root) {
      const toggleCal = () => { monthOpen = !monthOpen; go(location.hash || '#/today'); };
      root.querySelector('#calmode').onclick = toggleCal;
      root.querySelector('#calhead').onclick = toggleCal;
      root.querySelector('#addr').onclick = (ev) => ev.stopPropagation();
      root.querySelectorAll('[data-pick]').forEach((a) => a.addEventListener('click', () => { monthOpen = false; }));
      root.querySelector('#lang').onclick = (ev) => { ev.stopPropagation(); const l = getLang() === 'tr' ? 'en' : 'tr'; relocalizeSample(getLang(), l); setLang(l); store.saveProfile({ lang: l }); go(location.hash || '#/today'); };
      root.querySelectorAll('[data-jump]').forEach((b) => (b.onclick = () => {
        const j = b.dataset.jump;
        let nxt;
        if (j.endsWith('m')) { const x = parseDay(day); x.setDate(1); x.setMonth(x.getMonth() + (j.startsWith('-') ? -1 : 1)); nxt = dayKey(x); }
        else nxt = addDays(day, Number(j));
        go(`#/today/${nxt}`);
      }));
      root.querySelectorAll('[data-filter]').forEach((b) => (b.onclick = () => { filter = filter === b.dataset.filter ? 'all' : b.dataset.filter; go(location.hash || '#/today'); }));
      const wasComplete = ratio >= 1;
      const afterChange = () => { if (M.dayRatio(day) === 1 && !wasComplete) celebrate(); };
      root.querySelectorAll('[data-toggle]').forEach((b) => (b.onclick = (ev) => {
        ev.stopPropagation();
        const [id, slot] = b.dataset.toggle.split('|');
        M.toggleDone(store.get('item', id), day, slot);
        afterChange();
      }));
      root.querySelectorAll('[data-add]').forEach((b) => (b.onclick = (ev) => {
        ev.stopPropagation();
        const [id, n, slot] = b.dataset.add.split('|');
        M.addAmount(store.get('item', id), day, Number(n), slot || '');
        afterChange();
      }));
      root.querySelectorAll('[data-amount]').forEach((b) => (b.onclick = () => { const [id, slot] = b.dataset.amount.split('|'); amountSheet(store.get('item', id), day, slot || ''); }));
      root.querySelectorAll('[data-occ]').forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); occSheet(all[Number(b.dataset.occ)], day, today, { edit: false }); }));
      // Satırın herhangi bir yerine dokununca detay açılır; içindeki düğmeler kendi işini yapar
      const setOpen = (row, on) => {
        row.classList.toggle('open', on);
        row.classList.add('opening');
        row.querySelector('.tli-cap').setAttribute('aria-expanded', on);
        openRows[on ? 'add' : 'delete'](row.dataset.key);
      };
      root.querySelectorAll('.tli').forEach((row) => (row.onclick = (ev) => {
        const ctl = ev.target.closest('button, a');
        if ((ctl && !ctl.classList.contains('tli-cap')) || ev.target.closest('.tl-details')) return;
        setOpen(row, !row.classList.contains('open'));
      }));
      // Bildirimden gelince (#/today?focus=<id>) o rutini aç ve göster
      const focus = new URLSearchParams(location.hash.split('?')[1] || '').get('focus');
      const ft = focus && root.querySelector(`.tli[data-ref="${CSS.escape(focus)}"]`);
      if (ft) {
        setOpen(ft, true);
        ft.classList.add('tli-flash');
        setTimeout(() => ft.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
        history.replaceState(null, '', location.pathname + '#/today');
      }
      root.querySelectorAll('[data-fyvid]').forEach((b) => (b.onclick = () => playVideo(b.dataset.fyvid, b.dataset.vname)));
      root.querySelectorAll('[data-start]').forEach((b) => (b.onclick = () => startWorkout(store.get('workout', b.dataset.start))));
    },
  };
}

// Zaman çizelgesi satırı: saat · renkli kapsül · içerik · işaret
function row(e, day, today, isNext) {
  const done = isDone(e, day);
  const color = colorOf(e.sec);
  const ref = e.item?.id || e.w?.id || '';
  const key = `${day}|${ref || e.session?.id || 'active'}|${e.slot || ''}`;
  const isOpen = openRows.has(key);
  const details = e.kind === 'workout' ? workoutDetails(e.w) : itemDetails(e.item);
  const open = (main, action) =>
    `<div class="tli ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''} ${isOpen ? 'open' : ''}" data-ref="${ref}" data-key="${key}" style="--c:${color}">
      <span class="tli-time">${e.time || ''}</span>
      <button class="tli-cap" aria-expanded="${isOpen}" aria-label="${esc(e.item?.title || e.w?.name || '')}">${icon(secIcon(e.sec), 19)}${e.moved ? `<span class="mv-badge">${icon('right', 10)}</span>` : ''}</button>
      <div class="tli-main">${isNext ? `<span class="next-tag">${t('upNext')}</span>` : ''}${main}</div>
      ${action}
      <div class="tl-details">${details}${ref ? `<button class="btn small ghost" data-occ="${e.idx}">${icon('calendar', 13)} ${t('moveTo')}</button>` : ''}</div></div>`;
  const caret = `<span class="caret">${icon('down', 14)}</span>`;
  const meta = (txt) => `<div class="tli-meta">${txt}</div>`;
  const check = (attrs) => `<button class="ck ${done ? 'on' : ''}" ${attrs} aria-pressed="${done}" aria-label="${t('done')}">${icon('check', 15)}</button>`;

  if (e.kind === 'workout') {
    const n = e.w.exercises?.length || 0;
    const action = e.session
      ? `<a class="ck on" href="#/workout/session/${e.session.id}" aria-label="${t('done')}">${icon('check', 15)}</a>`
      : e.active ? `<a class="btn small primary" href="#/workout/active">${t('resumeWorkout')}</a>`
      : day === today && e.w.id ? `<button class="play" data-start="${e.w.id}" aria-label="${t('startWorkout')}">${icon('play', 14)}</button>` : '<span class="ck"></span>';
    return open(`<div class="item-title">${esc(e.w.name)}${caret}</div>${meta(`${n} ${t('n_moves')}`)}`, action);
  }

  if (e.kind === 'skill') {
    const log = M.getLog(e.item.id, day, e.slot || '');
    const amount = log?.amount || 0;
    const target = Number(e.item.data?.target) || 0;
    const unit = e.item.data?.unit || '';
    const r = target ? Math.min(1, amount / target) : amount > 0 ? 1 : 0;
    const step = quickSteps(unit, target)[0];
    return open(`<div class="item-title">${esc(e.item.title)}${caret}</div>${meta(`<button class="amount" data-amount="${e.item.id}|${e.slot || ''}">${amount} / ${target || '–'} ${esc(unit)}</button>`)}
      <div class="bar thin"><i style="width:${r * 100}%"></i></div>`,
      done ? `<span class="ck on">${icon('check', 15)}</span>` : `<button class="plus" data-add="${e.item.id}|${step}|${e.slot || ''}">+${step}</button>`);
  }

  const sub = e.item.section === 'supplement' ? [e.item.data?.dose, e.item.data?.usage].filter(Boolean).join(' · ')
    : e.item.data?.rows?.length ? `${e.item.data.rows.length} ${t(secMeta(e.item.section)?.custom ? 'n_custom' : 'n_' + e.item.section)}` : '';
  return open(
    `<div class="item-title">${esc(e.item.title)}${caret}</div>${sub ? meta(esc(sub)) : ''}`,
    check(`data-toggle="${e.item.id}|${e.slot}"`));
}

function celebrate() {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#ff2e7e', '#ff8a2f', '#ffc53d', '#d4ff3a', '#38d9c0', '#a98bff'];
  box.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.4}s;animation-duration:${1.6 + Math.random() * 1.2}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join('');
  document.body.appendChild(box);
  try { navigator.vibrate && navigator.vibrate([40, 60, 40]); } catch {}
  setTimeout(() => box.remove(), 3200);
}

// Antrenman detayı: hareketler ve hedefleri (yapılmış seansta tamamlanan setler)
function workoutDetails(w) {
  const line = (e) => {
    const sets = Array.isArray(e.sets) ? `${e.sets.filter((s) => s.done).length}/${e.sets.length}` : e.sets;
    const amount = Array.isArray(e.sets) ? '' : e.type === 'time' ? fmtDur(e.duration || 0) : e.reps;
    return [sets ? `${sets} ${t('set').toLowerCase()}` : '', amount, !Array.isArray(e.sets) && e.weight ? `${e.weight} kg` : ''].filter(Boolean).join(' · ');
  };
  const list = (w.exercises || []).filter((e) => e?.name);
  return (list.length ? `<ol class="steps">${list.map((e) => `<li>${esc(e.name)}<span class="muted"> · ${esc(line(e))}</span></li>`).join('')}</ol>` : '')
    + (w.notes ? `<div class="dl-note pre">${esc(w.notes)}</div>` : '')
    + (w.days?.length ? `<div class="dl-when">${icon('calendar', 12)} ${workoutDaysText(w)}</div>` : '');
}

function amountSheet(item, day, slot = '') {
  const cur = M.getLog(item.id, day, slot)?.amount || 0;
  const unit = item.data?.unit || '';
  openSheet(
    `<h3>${esc(item.title)}</h3>
     <div class="row gap-s">${quickSteps(unit, Number(item.data?.target) || 0).map((n) => `<button class="btn small ghost grow" data-q="${n}">+${n}</button>`).join('')}</div>
     <label class="field"><span>${t('amount')} (${esc(unit)})</span>
       <input type="number" inputmode="decimal" id="amt" value="${cur}"></label>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('save')}</button></div>`,
    (el, close) => {
      const inp = el.querySelector('#amt');
      el.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => (inp.value = (num(inp.value) || 0) + Number(b.dataset.q))));
      el.querySelector('#ok').onclick = () => {
        M.setAmount(item, day, num(inp.value) || 0, slot);
        close();
      };
    }
  );
}


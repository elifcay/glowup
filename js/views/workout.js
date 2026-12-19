import { icon } from '../icons.js';
import * as store from '../store.js';
import * as M from '../model.js';
import { secColor, secLabel, secIcon } from '../sections.js';
import { t, dayShort, dayLong, DAY_ORDER, monthName } from '../i18n.js';
import { esc, toast, num, dayKey, parseDay, fmtDuration, weekday, addDays } from '../util.js';
import { header, dayChips, bindDayChips, readDayChips, evenDaysField, bindEvenDays, readEvenDays, workoutDaysText, confirmSheet, openSheet, fmtDay, lineChart, remindBeforeField, fmtDur } from '../ui.js';
import { go } from '../app.js';
import { startWorkout } from './active.js';
import { occSheet, extraSheet } from './move.js';
import { playVideo } from './video.js';
import * as social from '../social.js';
import { sendSheet } from './friends.js';
const KIND_LABEL = { strength: 'kindStrength', mobility: 'kindMobility', cardio: 'kindCardio' };

const TABS = ['program', 'workouts', 'calendar', 'library'];
const TAB_LABEL = { program: 'program', workouts: 'workoutsTab', calendar: 'calendar', library: 'exercises' };
// Her antrenmanın kendi rengi (genel paletten)
export const WK_TONES = ['#cfe56e', '#c443ad', '#e2450f', '#a35cff', '#5fd0c4'];
export const wkTone = (w) => WK_TONES[Math.max(0, M.workouts().findIndex((x) => x.id === w?.id)) % WK_TONES.length];
let selWorkout = null;

export function workoutView(tab) {
  const qw = new URLSearchParams(location.hash.split('?')[1] || '').get('w');
  if (qw) selWorkout = qw;
  const nav = `<div class="seg">${TABS.map((k) => `<a href="#/workout/${k}" class="${k === tab ? 'on' : ''}">${t(TAB_LABEL[k])}</a>`).join('')}</div>`;
  if (tab === 'records') tab = 'workouts';
  const body = { program: programTab, workouts: workoutsTab, calendar: calendarTab, library: libraryTab }[tab]();
  return {
    html: header(secLabel('workout')) + nav + body.html,
    mount: body.mount,
  };
}

// ---------- Program ----------
function programTab() {
  const ws = M.workouts();
  const active = store.getActive();
  const monday = addDays(dayKey(), -((weekday(dayKey()) + 6) % 7));
  const week = DAY_ORDER.map((d, i) => {
    const list = ws.filter((w) => w.active !== false && M.workoutDays(w, addDays(monday, i)).includes(d));
    const isToday = weekday(dayKey()) === d;
    return `<div class="week-row ${isToday ? 'today' : ''}"><span class="wd">${dayShort(d)}</span>
      <span class="grow">${list.length ? list.map((w) => `<a href="#/workout/workouts" data-sel="${w.id}" class="pill" style="--c:${wkTone(w)}">${esc(w.name)}</a>`).join(' ') : `<span class="muted small">${t('restDay')}</span>`}</span></div>`;
  }).join('');

  return {
    html: `
      ${active ? `<a class="card banner" href="#/workout/active">${icon('timer', 17)} ${t('resumeWorkout')}: <b>${esc(active.name)}</b></a>` : ''}
      ${programCard()}
      <h3 class="sub">${t('weeklyProgram')}</h3>
      <div class="card week">${week}</div>
      ${ws.length ? '' : `<div class="empty">${t('noWorkouts')}</div><a class="btn primary block" href="#/workout/edit/new">+ ${t('newWorkout')}</a>`}`,
    mount(root) {
      root.querySelectorAll('[data-sel]').forEach((a) => a.addEventListener('click', () => (selWorkout = a.dataset.sel)));
      root.querySelector('#prog')?.addEventListener('click', programSheet);
    },
  };
}

// Program kartı: hafta ilerlemesi + bu haftanın devamlılığı + son 8 hafta
function programCard() {
  const p = M.program();
  const today = dayKey();
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  const wk = M.weekAdherence(monday);
  const hist = Array.from({ length: 8 }, (_, i) => M.weekAdherence(addDays(monday, (i - 7) * 7)).sessions);
  const peak = Math.max(1, ...hist);
  const cw = M.programWeek();
  const segs = p?.weeks ? Array.from({ length: p.weeks }, (_, i) => `<i class="${cw && i < cw ? 'on' : ''} ${cw === i + 1 ? 'now' : ''}"></i>`).join('') : '';
  return `<section class="prog-card">
    <div class="pc-top">
      <div class="grow"><span class="up">${t('program')}</span>
        <b>${p ? esc(p.name || t('program')) : t('noProgram')}</b>
        <small>${p ? (cw ? (cw > p.weeks ? t('programDone') : `${cw}. ${t('weekWord')} / ${p.weeks}`) : t('programNotStarted')) + ` · ${fmtDay(p.start)}` : t('noProgramHint')}</small></div>
      <button class="icon-btn pf-edit" id="prog" aria-label="${t('program')}">${icon(p ? 'settings' : 'plus', 18)}</button>
    </div>
    ${segs ? `<div class="wk-segs">${segs}</div>` : ''}
    <div class="adh">
      <div class="adh-main"><b class="${wk.planned && wk.done >= wk.planned ? 'lime' : ''}">${wk.done}<small>/${wk.planned}</small></b><span>${t('thisWeekWorkouts')}</span>
        <div class="pc-bar"><i style="width:${wk.planned ? Math.min(100, (wk.done / wk.planned) * 100) : 0}%"></i></div>
        <span class="muted small">${wk.minutes} ${t('minShort')} · ${t('thisWeek').toLowerCase()}</span></div>
      <div class="adh-bars" aria-label="${t('last8weeks')}">${hist.map((n, i) => `<span><i style="height:${(n / peak) * 100}%" class="${i === 7 ? 'now' : ''}"></i></span>`).join('')}<small>${t('last8weeks')}</small></div>
    </div>
  </section>`;
}

function programSheet() {
  const p = M.program() || { name: '', weeks: 8, start: addDays(dayKey(), -((weekday(dayKey()) + 6) % 7)) };
  const arch = M.programs();
  openSheet(
    `<h3>${t('program')}</h3>
     <label class="field"><span>${t('programName')}</span><input id="pn" value="${esc(p.name || '')}" placeholder="${t('programPh')}"></label>
     <div class="grid2">
       <label class="field"><span>${t('weeksCount')}</span><input id="pw" type="number" inputmode="numeric" min="1" max="52" value="${p.weeks || 8}"></label>
       <label class="field"><span>${t('startDate')}</span><input id="ps" type="date" value="${p.start}"></label>
     </div>
     <p class="small muted">${t('progHint')}</p>
     <button class="btn primary block" id="ok">${t('save')}</button>
     ${M.program() ? `<button class="btn ghost block" id="newp">${icon('plus', 15)} ${t('newProgram')}</button>` : ''}
     ${arch.length ? `<h3 class="sub">${t('archive')}</h3><div class="set-list">${arch.map((a) => `<div class="set-row"><span class="grow">${esc(a.name)}<small class="set-sub">${a.weeks} ${t('weekWord')} · ${fmtDay(a.start)} · ${(a.workouts || []).length} ${t('workoutsCount')}</small></span><button class="btn small ghost" data-restore="${a.id}">${t('restore')}</button></div>`).join('')}</div>` : ''}`,
    (el, close) => {
      const read = () => ({ name: el.querySelector('#pn').value.trim() || t('program'), weeks: Math.max(1, num(el.querySelector('#pw').value) || 8), start: el.querySelector('#ps').value || dayKey() });
      el.querySelector('#ok').onclick = () => { store.saveProfile({ program: read() }); close(); };
      el.querySelector('#newp')?.addEventListener('click', async () => {
        close();
        if (!(await confirmSheet(t('confirmNewProgram'), t('newProgram'), false))) return;
        archiveCurrent();
        M.workouts().forEach((w) => store.remove('workout', w.id));
        store.saveProfile({ program: { name: '', weeks: 8, start: addDays(dayKey(), -((weekday(dayKey()) + 6) % 7)) } });
        toast(t('programArchived'));
      });
      el.querySelectorAll('[data-restore]').forEach((b) => (b.onclick = async () => {
        close();
        if (!(await confirmSheet(t('confirmRestore'), t('restore'), false))) return;
        const a = store.get('program', b.dataset.restore);
        archiveCurrent();
        M.workouts().forEach((w) => store.remove('workout', w.id));
        store.putMany('workout', (a.workouts || []).map(({ id, ...w }) => w));
        store.saveProfile({ program: { name: a.name, weeks: a.weeks, start: a.start } });
        store.remove('program', a.id);
      }));
    }
  );
}

function archiveCurrent() {
  const p = M.program();
  const ws = M.workouts();
  if (!ws.length) return;
  store.put('program', { name: p?.name || t('program'), weeks: p?.weeks || null, start: p?.start || dayKey(), archivedAt: new Date().toISOString(), workouts: ws.map(({ id, updatedAt, createdAt, ...w }) => w) });
}

// ---------- Takvim ----------
let calMonth = null;
function calendarTab() {
  const now = new Date();
  calMonth ||= { y: now.getFullYear(), m: now.getMonth() };
  const { y, m } = calMonth;
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Pazartesi başlangıç
  const daysIn = new Date(y, m + 1, 0).getDate();
  const byDay = {};
  for (const s of M.sessions()) (byDay[s.day] ||= []).push(s);
  const today = dayKey();
  let cells = '';
  for (let i = 0; i < startOffset; i++) cells += '<span></span>';
  let monthCount = 0;
  const shown = new Map(); // bu ay planda olan antrenmanlar: renk açıklaması için
  for (let d = 1; d <= daysIn; d++) {
    const key = dayKey(new Date(y, m, d));
    const ss = byDay[key] || [];
    monthCount += ss.length;
    const pl = M.workoutsForDay(key);
    const missed = pl.length && !ss.length && key < today;
    cells += `<button class="cal-day ${ss.length ? 'has' : ''} ${pl.length && !ss.length && !missed ? 'planned' : ''} ${missed ? 'missed' : ''} ${pl.some((w) => w._move) ? 'moved' : ''} ${key === today ? 'today' : ''}" data-day="${key}" aria-label="${esc([`${d} ${monthName(m)}`, ...pl.map((w) => w.name)].join(', '))}">${d}<span class="cal-dots">${pl.slice(0, 3).map((w) => `<i style="--c:${wkTone(w)}"></i>`).join('')}</span></button>`;
    pl.forEach((w) => shown.set(w.id, w));
  }
  // Önümüzdeki 7 gün: planın adıyla görünsün
  const next = Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => [d, M.workoutsForDay(d)]).filter(([, l]) => l.length)
    .map(([d, l]) => `<button type="button" class="week-row cal-next ${d === today ? 'today' : ''}" data-next="${d}"><span class="wd">${dayShort(weekday(d))}</span><span class="grow">${l.map((w) => `<span class="pill" style="--c:${wkTone(w)}">${esc(w.name)}</span>`).join(' ')}</span><span class="muted small">${fmtDay(d)}</span></button>`).join('');
  const recent = M.sessions().slice(0, 15).map(sessionCard).join('');
  return {
    html: `
      <div class="card">
        <div class="row center between"><button class="icon-btn" id="pm">${icon('left', 20)}</button><b>${monthName(m)} ${y}</b><button class="icon-btn" id="nm">${icon('right', 20)}</button></div>
        <div class="cal-grid head">${DAY_ORDER.map((d) => `<span>${dayShort(d)}</span>`).join('')}</div>
        <div class="cal-grid">${cells}</div>
        <div class="muted small center-text">${t('thisMonth')}: ${monthCount} ${t('workoutsCount')}</div>
        ${shown.size ? `<div class="cal-legend cal-names">${[...shown.values()].map((w) => `<span><i style="background:${wkTone(w)}"></i>${esc(w.name)}</span>`).join('')}</div>` : ''}
        <div class="cal-legend"><span><i class="lg-done"></i>${t('done')}</span><span><i class="lg-plan"></i>${t('planned')}</span><span><i class="lg-miss"></i>${t('missed')}</span><span class="muted">${t('tapToMove')}</span></div>
      </div>
      ${next ? `<h3 class="sub">${t('next7days')}</h3><div class="card week">${next}</div>` : ''}
      <h3 class="sub">${t('history')}</h3>
      <div class="list">${recent || `<div class="empty">${t('noSessions')}</div>`}</div>`,
    mount(root) {
      root.querySelector('#pm').onclick = () => { calMonth = m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }; go('#/workout/calendar'); };
      root.querySelector('#nm').onclick = () => { calMonth = m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }; go('#/workout/calendar'); };
      root.querySelectorAll('.cal-day').forEach((b) => (b.onclick = () => daySheet(b.dataset.day, byDay[b.dataset.day] || [])));
      root.querySelectorAll('[data-next]').forEach((b) => (b.onclick = () => daySheet(b.dataset.next, byDay[b.dataset.next] || [])));
    },
  };
}

// Takvimde bir gün: planlı antrenmanlar (taşı / başlat), kayıtlar, ekstra ekle
function daySheet(day, ss) {
  const today = dayKey();
  const pl = M.workoutsForDay(day);
  openSheet(
    `<h3>${dayLong(weekday(day))}, ${fmtDay(day, true)}</h3>
     ${pl.map((w, i) => { const done = ss.find((x) => x.workoutId === w.id); return `<div class="set-row" style="--c:${secColor('workout')}"><span class="set-ic">${icon(secIcon('workout'), 16)}</span><span class="grow">${esc(w.name)}<small class="set-sub">${w.time || ''}${w._move ? ` · ${w._move.from ? t('movedFrom') + ' ' + fmtDay(w._move.from) : t('extra')}` : ''}${done ? ' · ' + t('done') : ''}</small></span>${done ? `<a class="btn small ghost" href="#/workout/session/${done.id}">${t('view')}</a>` : `<button class="btn small ghost" data-opt="${i}">${t('options')}</button>`}</div>`; }).join('')}
     ${ss.filter((x) => !pl.some((w) => w.id === x.workoutId)).map(sessionCard).join('')}
     ${!pl.length && !ss.length ? `<p class="muted small">${t('restDay')}</p>` : ''}
     ${day >= addDays(today, -7) ? `<button class="btn ghost block" id="extra">${icon('plus', 15)} ${t('addExtra')}</button>` : ''}`,
    (el, close) => {
      el.querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => { const w = pl[Number(b.dataset.opt)]; close(); setTimeout(() => occSheet({ kind: 'workout', w, session: null }, day, today), 250); }));
      el.querySelector('#extra')?.addEventListener('click', () => { close(); setTimeout(() => extraSheet(day), 250); });
      el.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
    }
  );
}

function sessionCard(s) {
  const st = M.sessionStats(s);
  // Planlanan setlerin ne kadarı yapıldı: rozet yerine doğrudan oran
  const total = (s.entries || []).reduce((a, e) => a + (e.sets || []).length, 0);
  const pct = total ? Math.round((st.sets / total) * 100) : 100;
  const full = pct >= 100;
  const meta = [fmtDay(s.day, true), fmtDuration(st.dur), st.volume ? `${st.volume} kg` : ''].filter(Boolean).join(' · ');
  return `<a class="card item-card ss-card" href="#/workout/session/${s.id}"><div class="grow">
    <div class="item-title">${esc(s.name)}</div>
    <div class="muted small">${meta}</div>
    <div class="ss-prog ${full ? 'full' : ''}"><div class="ss-bar"><i style="width:${pct}%"></i></div><span>${full ? `${icon('check', 12)} ${st.sets} ${t('set').toLowerCase()}` : `${st.sets}/${total} ${t('set').toLowerCase()}`}</span></div>
  </div><span class="chev">${icon('right', 18)}</span></a>`;
}

// ---------- Antrenmanlar: Push / Pull / Legs… sekmeleri ----------
function workoutsTab() {
  const ws = M.workouts();
  if (!ws.some((w) => w.id === selWorkout)) {
    const todays = M.workoutsForDay(dayKey())[0];
    selWorkout = todays?.id || ws[0]?.id || null;
  }
  return {
    html: `${ws.length ? `<div class="wk-tabs">${ws.map((w) => `<button class="wk-tab ${w.id === selWorkout ? 'on' : ''}" data-w="${w.id}" style="--c:${wkTone(w)}">${esc(w.name)}</button>`).join('')}
        <button class="wk-tab add" id="newwk" aria-label="${t('newWorkout')}">${icon('plus', 16)}</button></div>
      <div id="wkd">${workoutDetail(store.get('workout', selWorkout))}</div>`
      : `<div class="empty">${t('noWorkouts')}</div><button class="btn primary block" id="newwk">+ ${t('newWorkout')}</button>`}
      <button class="btn ghost block" id="empty">${t('emptyWorkout')}</button>`,
    mount(root) {
      const refresh = () => go('#/workout/workouts', { force: true });
      const bind = () => {
        const w = () => store.get('workout', selWorkout);
        root.querySelector('[data-startw]')?.addEventListener('click', () => startWorkout(w()));
        root.querySelector('[data-sendw]')?.addEventListener('click', () => sendSheet({ workout: w() }));
        root.querySelector('[data-editw]')?.addEventListener('click', () => workoutSheet(w(), refresh));
        root.querySelector('[data-addx]')?.addEventListener('click', () => exerciseEditSheet(w(), -1, refresh));
        root.querySelectorAll('[data-edx]').forEach((b) => (b.onclick = () => exerciseEditSheet(w(), Number(b.dataset.edx), refresh)));
        root.querySelectorAll('[data-video]').forEach((b) => (b.onclick = () => playVideo(b.dataset.video, b.dataset.vname)));
      };
      root.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => {
        selWorkout = b.dataset.w;
        root.querySelectorAll('[data-w]').forEach((x) => x.classList.toggle('on', x === b));
        root.querySelector('#wkd').innerHTML = workoutDetail(store.get('workout', selWorkout));
        bind();
      }));
      bind();
      root.querySelector('#newwk')?.addEventListener('click', () => go('#/workout/edit/new'));
      root.querySelector('#empty').onclick = () => startWorkout(null);
    },
  };
}

// Antrenman ayarları: ad, günler, saat, tür, ısınma/soğuma (aynı ekranda alt panel)
function workoutSheet(w, onDone) {
  const isNew = !w;
  w = w || { name: '', days: [], time: '18:00', remind: true, active: true, kind: 'strength', exercises: [] };
  const ph = (k, v) => `<div class="sheet-group"><span class="up">${t(k)} <i class="muted">· ${t('optional')}</i></span>
    <div class="grid2"><label class="field"><span>${t('name')}</span><input data-ph="${k}" data-pk="name" value="${esc(v?.name || '')}"></label>
    <label class="field"><span>${t('durationSec')}</span><input data-ph="${k}" data-pk="sec" type="number" inputmode="numeric" value="${v?.sec ?? ''}" placeholder="300"></label></div>
    <label class="field"><span>Video</span><input data-ph="${k}" data-pk="video" type="url" value="${esc(v?.video || '')}" placeholder="${t('videoPh')}"></label></div>`;
  openSheet(
    `<h3>${isNew ? t('newWorkout') : esc(w.name)}</h3>
     <label class="field"><span>${t('workoutName')}</span><input id="wn" value="${esc(w.name)}" placeholder="Push / Pull / Full body…"></label>
     <div class="field"><span>${t('trainingDays')}</span>${dayChips(w.days || [])}</div>
     ${evenDaysField(w)}
     <div class="grid2">
       <label class="field"><span>${t('times')}</span><input type="time" id="wt" value="${esc(w.time || '')}"></label>
       <label class="field"><span>${t('workoutKind')}</span><select id="wk">${['strength','mobility','cardio'].map((k) => `<option value="${k}" ${(w.kind || 'strength') === k ? 'selected' : ''}>${t(KIND_LABEL[k])}</option>`).join('')}</select></label>
     </div>
     <label class="switch"><input type="checkbox" id="wr" ${w.remind !== false ? 'checked' : ''}><span>${t('remind')}</span></label>
     ${remindBeforeField(w.remindBefore, 'id="wrb"')}
     ${ph('warmup', w.warmup)}${ph('cooldown', w.cooldown)}
     <button class="btn primary block" id="ok">${t('save')}</button>
     ${isNew ? '' : `<button class="btn danger ghost block" id="del">${icon('trash', 15)} ${t('delete')}</button>`}`,
    (el, close) => {
      bindDayChips(el);
      bindEvenDays(el);
      const phase = (k) => {
        const g = (pk) => el.querySelector(`[data-ph="${k}"][data-pk="${pk}"]`).value.trim();
        return g('name') || num(g('sec')) ? { name: g('name') || t(k), sec: num(g('sec')) || 300, video: g('video') } : null;
      };
      el.querySelector('#ok').onclick = () => {
        const saved = store.put('workout', {
          ...w,
          name: el.querySelector('#wn').value.trim() || t('newWorkout'),
          days: readDayChips(el),
          daysEven: readEvenDays(el),
          time: el.querySelector('#wt').value,
          kind: el.querySelector('#wk').value,
          remind: el.querySelector('#wr').checked,
          remindBefore: Number(el.querySelector('#wrb').value) || 0,
          warmup: phase('warmup'),
          cooldown: phase('cooldown'),
          sort: w.sort ?? M.workouts().length,
        });
        close();
        toast(t('saved'));
        onDone && onDone(saved);
      };
      el.querySelector('#del')?.addEventListener('click', async () => {
        close();
        if (!(await confirmSheet(t('confirmDelete')))) return;
        store.remove('workout', w.id);
        onDone && onDone(w);
      });
    }
  );
}

// Tek hareketin sayıları: kalem ikonundan aynı ekranda düzenlenir. idx -1 = yeni hareket
function exerciseEditSheet(w, idx, onDone) {
  if (!w) return;
  const list = [...(w.exercises || [])];
  const isNew = idx < 0;
  const e = isNew ? { sets: 3, reps: '10', rest: 90, type: 'reps' } : list[idx];
  const isTime = e.type === 'time';
  const stepper = (k, label, val, step, mode = 'numeric') => `<label class="es-field"><span>${label}</span><div class="es-step">
      <button type="button" data-st="${k}|-${step}">−</button><input data-k="${k}" ${k === 'reps' ? '' : 'type="number"'} inputmode="${mode}" value="${esc(val ?? '')}"><button type="button" data-st="${k}|${step}">+</button></div></label>`;
  openSheet(
    `<h3>${isNew ? t('addExercise') : esc(e.name)}</h3>
     ${isNew ? `<label class="field"><span>${t('exerciseName')}</span><input data-k="name" list="exlist2" placeholder="Bench Press"></label>
       <datalist id="exlist2">${M.exercises().map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist>` : ''}
     <div class="seg es-type"><button type="button" data-ty="reps" class="${!isTime ? 'on' : ''}">${t('typeReps')}</button><button type="button" data-ty="time" class="${isTime ? 'on' : ''}">${t('typeTime')}</button></div>
     <div class="es-grid">
       ${stepper('sets', t('sets'), e.sets ?? 3, 1)}
       <div data-reps class="${isTime ? 'hide' : ''}">${stepper('reps', t('reps'), e.reps ?? '', 1, 'text')}</div>
       <div data-dur class="${isTime ? '' : 'hide'}">${stepper('duration', t('durationSec'), e.duration ?? 30, 5)}</div>
       ${stepper('weight', t('weight') + ' (kg)', e.weight ?? '', 2.5, 'decimal')}
       ${stepper('rest', t('restSec'), e.rest ?? 90, 15)}
     </div>
     <details class="es-more" ${e.prog || e.video || e.note ? 'open' : ''}><summary>${t('weeklyTargets')} · Video · ${t('formNote')}</summary>
       <label class="field"><span>${t('weeklyTargets')}</span><input data-k="prog" placeholder="${t('progPh')}" value="${esc(e.prog || '')}"></label>
       <label class="field"><span>Video</span><input data-k="video" type="url" placeholder="${t('videoPh')}" value="${esc(e.video || '')}"></label>
       <label class="field"><span>${t('formNote')}</span><textarea data-k="note" rows="2">${esc(e.note || '')}</textarea></label>
     </details>
     <button class="btn primary block" id="ok">${t('save')}</button>
     ${isNew ? '' : `<div class="row gap-s"><button class="btn ghost grow" id="up" ${idx === 0 ? 'disabled' : ''}>${icon('up', 15)} ${t('moveUp')}</button><button class="btn ghost grow" id="down" ${idx === list.length - 1 ? 'disabled' : ''}>${icon('down', 15)} ${t('moveDown')}</button></div>
       <button class="btn danger ghost block" id="del">${icon('trash', 15)} ${t('removeFromWorkout')}</button>`}`,
    (el, close) => {
      let type = e.type || 'reps';
      const v = (k) => el.querySelector(`[data-k="${k}"]`)?.value ?? '';
      el.querySelectorAll('[data-ty]').forEach((b) => (b.onclick = () => {
        type = b.dataset.ty;
        el.querySelectorAll('[data-ty]').forEach((x) => x.classList.toggle('on', x === b));
        el.querySelector('[data-reps]').classList.toggle('hide', type === 'time');
        el.querySelector('[data-dur]').classList.toggle('hide', type !== 'time');
      }));
      el.querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => {
        const [k, d] = b.dataset.st.split('|');
        const inp = el.querySelector(`[data-k="${k}"]`);
        if (k === 'reps') {
          // "8-10" gibi aralıkta iki ucu da kaydır
          const cur = inp.value.trim() || '0';
          inp.value = cur.replace(/\d+/g, (n) => Math.max(1, Number(n) + Number(d)));
          return;
        }
        const n = Math.max(0, Math.round(((Number(inp.value) || 0) + Number(d)) * 10) / 10);
        inp.value = k === 'sets' ? Math.max(1, n) : n;
      }));
      const nm = el.querySelector('[data-k="name"]');
      if (nm) nm.onchange = () => {
        const ex = M.exercises().find((x) => x.name === nm.value);
        if (ex?.type && ex.type !== type) el.querySelector(`[data-ty="${ex.type}"]`).click();
        if (ex?.video && !v('video')) el.querySelector('[data-k="video"]').value = ex.video;
        if (ex?.note && !v('note')) el.querySelector('[data-k="note"]').value = ex.note;
      };
      const saveList = (l) => { const saved = store.put('workout', { ...w, exercises: l }); close(); onDone && onDone(saved); };
      el.querySelector('#ok').onclick = () => {
        const name = isNew ? v('name').trim() : e.name;
        if (!name) return nm?.focus();
        const ex = isNew ? M.findOrCreateExercise(name, { type }) : null;
        const next = { ...e, ...(ex ? { exerciseId: ex.id, name: ex.name } : {}), type, sets: num(v('sets')) || 1, reps: v('reps').trim(), duration: num(v('duration')), weight: num(v('weight')), rest: num(v('rest')) ?? 90, prog: v('prog').trim(), video: v('video').trim(), note: v('note').trim() };
        if (isNew) list.push(next); else list[idx] = next;
        saveList(list);
        toast(t('saved'));
      };
      const swap = (d) => { [list[idx], list[idx + d]] = [list[idx + d], list[idx]]; saveList(list); };
      el.querySelector('#up')?.addEventListener('click', () => swap(-1));
      el.querySelector('#down')?.addEventListener('click', () => swap(1));
      el.querySelector('#del')?.addEventListener('click', () => { list.splice(idx, 1); saveList(list); });
    }
  );
}

function workoutDetail(w) {
  if (!w) return '';
  const tone = wkTone(w);
  const week = M.programWeek();
  const p = M.program();
  const prs = Object.fromEntries(M.personalRecords().map((r) => [r.ex.id, r]));
  const days = workoutDaysText(w);
  const sub = [days, w.time, t(KIND_LABEL[w.kind] || 'kindStrength'), week && p && week <= p.weeks ? `${week}. ${t('weekWord')}` : ''].filter(Boolean).join(' · ');
  const vid = (url, label) => `<button class="wd-vid" data-video="${esc(url || '')}" data-vname="${esc(label)}" aria-label="${t('watchVideo')}">${icon('play', 13)}</button>`;
  const phase = (ph, k) => (ph?.name ? `<div class="wd-phase"><div class="grow"><span class="up">${t(k)}</span><b>${esc(ph.name)}</b><small>${Math.round((ph.sec || 0) / 60)} ${t('minShort')}</small></div>${vid(ph.video, ph.name)}</div>` : '');
  const ex = (w.exercises || []).map((e, i) => {
    const wt = M.weekTarget(e, week);
    const isTime = e.type === 'time';
    const amount = isTime ? (wt || e.duration ? fmtDur(wt || e.duration) : '?') : `${wt || e.reps || '?'} ${t('reps').toLowerCase()}`;
    const pr = prs[e.exerciseId];
    return `<div class="wd-ex">
      <span class="wd-n">${i + 1}</span>
      <div class="grow">
        ${e.muscle ? `<div class="wd-cat">${esc(e.muscle)}</div>` : ''}<div class="wd-name">${esc(e.name)}</div>
        <div class="wd-tgt"><b>${(e.sets || 1) > 1 || !isTime ? `${e.sets || 1} × ` : ''}${esc(amount)}</b>${e.rir !== undefined && e.rir !== '' ? ` · <span class="wd-rir">RIR ${esc(e.rir)}</span>` : ''}${e.weight ? ` · ${e.weight} kg` : ''}${wt ? ` <span class="wd-wk">${week}. ${t('weekWord')}</span>` : ''}</div>
        ${e.note ? `<div class="wd-note">${esc(e.note)}</div>` : ''}
        <div class="wd-meta">${e.warmupSets && e.warmupSets !== '0' ? `<span>${esc(e.warmupSets)} ${t('warmupSetsShort')}</span>` : ''}${e.rest ? `<span>${icon('timer', 12)} ${e.rest}${e.restMax ? '-' + e.restMax : ''} ${t('sec')}</span>` : ''}${pr && pr.best.best ? `<span class="wd-pr">${icon('trophy', 12)} ${pr.best.best} kg</span>` : ''}</div>
      </div>
      <div class="wd-btns">${vid(e.video, e.name)}<button class="wd-vid wd-edit" data-edx="${i}" aria-label="${t('edit')}">${icon('edit', 14)}</button></div>
    </div>`;
  }).join('');
  return `<section class="wd" style="--c:${tone}">
    <div class="wd-head"><h2>${esc(w.name)}</h2><small>${esc(sub)}</small></div>
    <div class="row gap wd-actions"><button class="btn primary grow" data-startw>${icon('play', 15)} ${t('startWorkout')}</button><a class="btn ghost icon-only" href="#/workout/edit/${w.id}" aria-label="${t('editTable')}">${icon('list', 17)}</a>${social.state().friends.length ? `<button class="btn ghost icon-only" data-sendw aria-label="${t('frGiveOne')}">${icon('send', 17)}</button>` : ''}<button class="btn ghost icon-only" data-editw aria-label="${t('edit')}">${icon('settings', 17)}</button></div>
    ${phase(w.warmup, 'warmup')}
    <div class="wd-list">${ex}</div>
    <button class="btn ghost block wd-add" data-addx>${icon('plus', 15)} ${t('addExercise')}</button>
    ${phase(w.cooldown, 'cooldown')}
  </section>`;
}

// ---------- Hareket kütüphanesi ----------
function libraryTab() {
  const exs = M.exercises();
  return {
    html: `<input class="search" id="q" placeholder="${t('search')}…">
      <div class="list" id="lib">${exs.map((e) => `<div class="card item-card" data-name="${esc(e.name.toLocaleLowerCase('tr'))} ${esc((e.muscle || '').toLocaleLowerCase('tr'))}">
        <a class="grow" href="#/workout/exercise/${e.id}"><div class="item-title">${esc(e.name)}</div><div class="muted small">${esc(e.muscle || '')}${e.muscle ? ' · ' : ''}${t(e.type === 'time' ? 'typeTime' : 'typeReps')}</div></a>
        <button class="icon-btn" data-edit="${e.id}">${icon('edit', 17)}</button></div>`).join('')}</div>
      <button class="btn primary block" id="new">+ ${t('newExercise')}</button>`,
    mount(root) {
      root.querySelector('#q').oninput = (e) => {
        const q = e.target.value.toLocaleLowerCase('tr');
        root.querySelectorAll('#lib [data-name]').forEach((c) => (c.style.display = c.dataset.name.includes(q) ? '' : 'none'));
      };
      root.querySelector('#new').onclick = () => exerciseSheet(null);
      root.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => exerciseSheet(store.get('exercise', b.dataset.edit))));
    },
  };
}

export function exerciseSheet(ex, onSave) {
  const e = ex || { name: '', muscle: '', type: 'reps' };
  openSheet(
    `<h3>${ex ? esc(ex.name) : t('newExercise')}</h3>
     <label class="field"><span>${t('exerciseName')}</span><input id="n" value="${esc(e.name)}"></label>
     <label class="field"><span>${t('muscle')}</span><input id="mu" value="${esc(e.muscle || '')}" list="muscles"></label>
     ${musclesList()}
     <label class="field"><span>Video</span><input id="vd" type="url" value="${esc(e.video || '')}" placeholder="${t('videoPh')}"></label>
     <label class="field"><span>${t('formNote')}</span><textarea id="nt" rows="2">${esc(e.note || '')}</textarea></label>
     <label class="field"><span>${t('type')}</span><select id="ty"><option value="reps" ${e.type !== 'time' ? 'selected' : ''}>${t('typeReps')}</option><option value="time" ${e.type === 'time' ? 'selected' : ''}>${t('typeTime')}</option></select></label>
     <div class="row gap">${ex ? `<button class="btn danger ghost" id="del">${t('delete')}</button>` : ''}<button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('save')}</button></div>`,
    (el, close) => {
      el.querySelector('#ok').onclick = () => {
        const name = el.querySelector('#n').value.trim();
        if (!name) return;
        const saved = store.put('exercise', { ...e, name, muscle: el.querySelector('#mu').value.trim(), type: el.querySelector('#ty').value, video: el.querySelector('#vd').value.trim(), note: el.querySelector('#nt').value.trim() });
        close();
        onSave && onSave(saved);
      };
      el.querySelector('#del')?.addEventListener('click', async () => {
        close();
        if (await confirmSheet(t('confirmDelete'))) store.remove('exercise', e.id);
      });
    }
  );
}

const MUSCLES = { tr: ['Göğüs', 'Sırt', 'Omuz', 'Biceps', 'Triceps', 'Bacak', 'Kalça', 'Karın', 'Kardiyo', 'Tüm vücut'], en: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Glutes', 'Core', 'Cardio', 'Full body'] };
const musclesList = () => `<datalist id="muscles">${[...MUSCLES.tr, ...MUSCLES.en].map((m) => `<option value="${m}">`).join('')}</datalist>`;

// ---------- Antrenman düzenleyici ----------
// ---------- Antrenman editörü: her hareket tek satır (tablo gibi), Excel'den yapıştırma ----------
const RIR_OPTS = ['', '0', '1', '2', '3', '4'];
const firstN = (v) => { const m = String(v ?? '').match(/\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : null; };
const rangeOf = (v) => { const m = String(v ?? '').match(/(\d+)\s*(?:[-–]\s*(\d+))?/); return m ? [Number(m[1]), m[2] ? Number(m[2]) : null] : [null, null]; };
const restText = (e) => (e.rest != null && e.rest !== '' ? (e.restMax ? `${e.rest}-${e.restMax}` : `${e.rest}`) : '');
// "45 sn" / "30 dk" -> süreli hareket
const timeOf = (v) => { const s = String(v || '').toLowerCase(); const n = firstN(s); if (n == null) return null; if (/dk|min/.test(s)) return Math.round(n * 60); if (/sn|sec|\bs\b|saniye/.test(s)) return Math.round(n); return null; };
const amountText = (e) => (e.type === 'time' ? fmtDur(e.duration || 0) : e.reps || '');

// Yapıştırılan satır: Kategori | Hareket | Isınma seti | Set | Dinlenme | RIR | Tekrar (sekme, | ya da ; ile)
function parsePasted(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    let c = line.split(/\t|\s*\|\s*|\s*;\s*/).map((x) => x.trim());
    if (c.length === 1) c = line.split(/\s*,\s*/);
    if (c.length < 2) return { name: c[0] };
    if (c.length === 2) return { name: c[0], reps: c[1] };
    const [cat, name, warm, sets, rest, rir, reps] = c;
    const [r1, r2] = rangeOf(rest);
    const rirN = String(rir || '').match(/RIR\s*(\d)/i)?.[1] ?? (/^\d$/.test(String(rir || '').trim()) ? String(rir).trim() : '');
    return { muscle: cat, name, warmupSets: String(warm || '').replace(/[^\d\-–]/g, ''), sets: firstN(sets) || 3, rest: r1 ?? 90, restMax: r2, rir: rirN, reps: String(reps || '').replace(/\s*(tekrar|reps?)\s*$/i, '') };
  }).filter((r) => r.name);
}

export function workoutEditView(id) {
  const isNew = id === 'new';
  const w = (isNew ? null : store.get('workout', id)) || { name: '', days: [], time: '18:00', remind: true, active: true, notes: '', kind: 'strength', exercises: [] };
  const exs = M.exercises();
  const row = (e = {}, i = 0) => `<div class="eb-row" data-row>
      <div class="eb-top"><span class="eb-n">${i + 1}</span><input class="eb-cat" data-k="muscle" value="${esc(e.muscle || '')}" placeholder="${t('categoryPh')}">
        <button type="button" class="eb-ic" data-up aria-label="${t('moveUp')}">${icon('up', 14)}</button><button type="button" class="eb-ic" data-down aria-label="${t('moveDown')}">${icon('down', 14)}</button><button type="button" class="eb-ic danger" data-del aria-label="${t('delete')}">${icon('x', 14)}</button></div>
      <input class="eb-name" data-k="name" list="exlist" value="${esc(e.name || '')}" placeholder="${t('exerciseName')}">
      <div class="eb-grid">
        <label><span>${t('warmupSets')}</span><input data-k="warmupSets" value="${esc(e.warmupSets ?? '')}" placeholder="0-1"></label>
        <label><span>${t('sets')}</span><input data-k="sets" inputmode="numeric" value="${esc(e.sets ?? 3)}"></label>
        <label><span>${t('restSec')}</span><input data-k="rest" value="${esc(restText(e) || (isNew || !e.name ? '' : ''))}" placeholder="90-120"></label>
        <label><span>RIR</span><select data-k="rir">${RIR_OPTS.map((r) => `<option value="${r}" ${String(e.rir ?? '') === r ? 'selected' : ''}>${r === '' ? '–' : r}</option>`).join('')}</select></label>
        <label><span>${t('repsOrTime')}</span><input data-k="amount" value="${esc(amountText(e))}" placeholder="10-12"></label>
      </div>
      <details class="eb-more" ${e.weight || e.video || e.note || e.prog ? 'open' : ''}><summary>${t('weight')} · Video · ${t('formNote')}</summary>
        <div class="eb-grid2"><label><span>${t('weight')} (kg)</span><input data-k="weight" inputmode="decimal" value="${esc(e.weight ?? '')}"></label>
        <label><span>${t('weeklyTargets')}</span><input data-k="prog" value="${esc(e.prog || '')}" placeholder="${t('progPh')}"></label></div>
        <label class="eb-full"><span>Video</span><input data-k="video" type="url" value="${esc(e.video || '')}" placeholder="${t('videoPh')}"></label>
        <label class="eb-full"><span>${t('formNote')}</span><input data-k="note" value="${esc(e.note || '')}"></label>
      </details>
    </div>`;
  const phase = (k, v) => `<div class="eb-phase"><b>${t(k)}</b>
    <div class="eb-grid2"><label><span>${t('name')}</span><input data-ph="${k}" data-pk="name" value="${esc(v?.name || '')}" placeholder="${t(k + 'Ph')}"></label>
    <label><span>${t('durationMin')}</span><input data-ph="${k}" data-pk="min" inputmode="numeric" value="${v?.sec ? Math.round(v.sec / 60) : ''}" placeholder="5"></label></div>
    <label class="eb-full"><span>Video</span><input data-ph="${k}" data-pk="video" type="url" value="${esc(v?.video || '')}" placeholder="${t('videoPh')}"></label></div>`;

  const html = header(isNew ? t('newWorkout') : w.name, { back: '#/workout/workouts' }) + `
    <form class="form eb" id="f">
      <div class="card eb-head">
        <input class="eb-title" name="name" required value="${esc(w.name)}" placeholder="${t('workoutNamePh')}">
        ${dayChips(w.days || [])}
        ${evenDaysField(w)}
        <div class="eb-grid2">
          <label><span>${t('times')}</span><input type="time" name="time" value="${esc(w.time || '')}"></label>
          <label><span>${t('workoutKind')}</span><select name="kind">${['strength', 'mobility', 'cardio'].map((k) => `<option value="${k}" ${(w.kind || 'strength') === k ? 'selected' : ''}>${t(KIND_LABEL[k])}</option>`).join('')}</select></label>
        </div>
        <details class="eb-more"><summary>${t('remind')} · ${t('notes')}</summary>
          <label class="switch"><input type="checkbox" name="remind" ${w.remind !== false ? 'checked' : ''}><span>${t('remind')}</span></label>
          ${remindBeforeField(w.remindBefore)}
          <label class="eb-full"><span>${t('notes')}</span><textarea name="notes" rows="2">${esc(w.notes || '')}</textarea></label>
          <label class="switch"><input type="checkbox" name="active" ${w.active !== false ? 'checked' : ''}><span>${t('active')}</span></label>
        </details>
      </div>
      <datalist id="exlist">${exs.map((e) => `<option value="${esc(e.name)}">`).join('')}</datalist>
      <div class="eb-sub"><h3 class="sub">${t('exercises')}</h3><button type="button" class="btn small ghost" id="paste">${icon('download', 14)} ${t('pasteRows')}</button></div>
      ${phase('warmup', w.warmup)}
      <div id="rows">${(w.exercises || []).map((e, i) => row(e, i)).join('') || row({}, 0)}</div>
      <button type="button" class="btn ghost block" id="add">${icon('plus', 15)} ${t('addExercise')}</button>
      ${phase('cooldown', w.cooldown)}
      ${isNew ? '' : `<button class="btn danger ghost block" type="button" id="del">${t('delete')}</button>`}
      <div class="eb-save"><button class="btn primary block" type="submit">${t('save')}</button></div>
    </form>`;

  return {
    html,
    mount(root) {
      bindDayChips(root);
      bindEvenDays(root);
      const box = root.querySelector('#rows');
      const renumber = () => box.querySelectorAll('[data-row]').forEach((c, i) => (c.querySelector('.eb-n').textContent = i + 1));
      const bind = (c) => {
        c.querySelector('[data-del]').onclick = () => { c.remove(); if (!box.children.length) add(); renumber(); };
        c.querySelector('[data-up]').onclick = () => { c.previousElementSibling && box.insertBefore(c, c.previousElementSibling); renumber(); };
        c.querySelector('[data-down]').onclick = () => { c.nextElementSibling && box.insertBefore(c.nextElementSibling, c); renumber(); };
        const nm = c.querySelector('[data-k="name"]');
        nm.onchange = () => {
          const ex = M.exercises().find((x) => x.name === nm.value);
          if (ex?.video && !c.querySelector('[data-k="video"]').value) c.querySelector('[data-k="video"]').value = ex.video;
          if (ex?.muscle && !c.querySelector('[data-k="muscle"]').value) c.querySelector('[data-k="muscle"]').value = ex.muscle;
        };
      };
      const v = (c, k) => c.querySelector(`[data-k="${k}"]`)?.value.trim() ?? '';
      // Yeni satır bir öncekinin set, dinlenme, RIR ve ısınma değerlerini alır
      const add = (data) => {
        const last = box.lastElementChild;
        const base = data || (last ? { warmupSets: v(last, 'warmupSets'), sets: v(last, 'sets'), rest: firstN(v(last, 'rest')), restMax: rangeOf(v(last, 'rest'))[1], rir: v(last, 'rir') } : {});
        box.insertAdjacentHTML('beforeend', row(base, box.children.length));
        bind(box.lastElementChild);
        return box.lastElementChild;
      };
      box.querySelectorAll('[data-row]').forEach(bind);
      root.querySelector('#add').onclick = () => add().querySelector('[data-k="name"]').focus();
      root.querySelector('#paste').onclick = () => openSheet(
        `<h3>${t('pasteRows')}</h3><p class="small muted">${t('pasteRowsHint')}</p>
         <textarea id="pt" rows="8" placeholder="Vertical Pull\tV-Bar Lat Pulldown\t1\t3\t90-120\tRIR1\t10-12"></textarea>
         <button class="btn primary block" id="ok">${t('add')}</button>`,
        (el, close) => {
          el.querySelector('#ok').onclick = () => {
            const list = parsePasted(el.querySelector('#pt').value);
            if (!list.length) return;
            // Boş tek satırı değiştir
            [...box.querySelectorAll('[data-row]')].forEach((c) => { if (!v(c, 'name')) c.remove(); });
            list.forEach((e) => { const tm = timeOf(e.reps); add(tm ? { ...e, type: 'time', duration: tm } : e); });
            renumber();
            close();
            toast(`${list.length} ${t('n_moves')}`);
          };
        }
      );
      const readPhase = (k) => {
        const g = (pk) => root.querySelector(`[data-ph="${k}"][data-pk="${pk}"]`).value.trim();
        return g('name') || num(g('min')) ? { name: g('name') || t(k), sec: Math.round((num(g('min')) || 5) * 60), video: g('video') } : null;
      };
      const collect = () => {
        const fd = new FormData(root.querySelector('#f'));
        const warmup = readPhase('warmup'), cooldown = readPhase('cooldown');
        const old = w.exercises || [];
        const list = [...box.querySelectorAll('[data-row]')].map((c) => {
          const name = v(c, 'name');
          if (!name) return null;
          const amount = v(c, 'amount');
          const dur = timeOf(amount);
          const type = dur ? 'time' : 'reps';
          const ex = M.findOrCreateExercise(name, { type, muscle: v(c, 'muscle') });
          const prev = old.find((o) => o.exerciseId === ex.id) || {};
          const [r1, r2] = rangeOf(v(c, 'rest'));
          const e = { ...prev, exerciseId: ex.id, name: ex.name, type, muscle: v(c, 'muscle'), warmupSets: v(c, 'warmupSets'), sets: firstN(v(c, 'sets')) || 1,
            reps: dur ? '' : amount, duration: dur || null, rest: r1 ?? (dur ? 0 : 90), restMax: r2, rir: v(c, 'rir'),
            weight: num(v(c, 'weight')), prog: v(c, 'prog'), video: v(c, 'video'), note: v(c, 'note') };
          for (const k of ['warmupSets', 'rir', 'muscle', 'prog', 'video', 'note']) if (!e[k]) delete e[k];
          if (!e.restMax) delete e.restMax;
          return e;
        }).filter(Boolean);
        return store.put('workout', {
          ...w,
          name: String(fd.get('name')).trim() || t('newWorkout'),
          days: readDayChips(root),
          daysEven: readEvenDays(root),
          time: fd.get('time') || '',
          kind: fd.get('kind') || 'strength',
          remind: !!fd.get('remind'),
          remindBefore: Number(fd.get('remindBefore')) || 0,
          active: !!fd.get('active'),
          notes: String(fd.get('notes') || ''),
          warmup,
          cooldown,
          exercises: list,
          sort: w.sort ?? M.workouts().length,
        });
      };
      root.querySelector('#f').onsubmit = (ev) => {
        ev.preventDefault();
        const saved = collect();
        selWorkout = saved.id;
        toast(t('saved'));
        go('#/workout/workouts');
      };
      root.querySelector('#del')?.addEventListener('click', async () => {
        if (!(await confirmSheet(t('confirmDelete')))) return;
        store.remove('workout', w.id);
        go('#/workout/workouts');
      });
    },
  };
}

// ---------- Kayıtlı antrenman detayı ----------
export function sessionView(id) {
  const s = store.get('session', id);
  if (!s) return { html: header('', { back: '#/workout/calendar' }) };
  const st = M.sessionStats(s);
  const html = header(s.name, { back: '#/workout/calendar' }) + `
    <div class="card stats">
      <div><b>${fmtDuration(st.dur)}</b><span>${t('totalTime')}</span></div>
      <div><b>${st.sets}</b><span>${t('setsDone')}</span></div>
      <div><b>${st.volume} kg</b><span>${t('volume')}</span></div>
      ${s.rpe ? `<div><b>${s.rpe}/10</b><span>${t('difficulty').replace(/ \(.*/, '')}</span></div>` : ''}
    </div>
    <div class="muted small center-text">${dayLong(weekday(s.day))}, ${fmtDay(s.day, true)}${(() => { const tot = (s.entries || []).reduce((a, e) => a + (e.sets || []).length, 0); return tot && st.sets < tot ? ` · ${st.sets}/${tot} ${t('set').toLowerCase()}` : ''; })()}</div>
    ${s.note ? `<div class="card pre">${esc(s.note)}</div>` : ''}
    ${(s.entries || []).map((e) => `<div class="card">
      <a class="item-title" href="#/workout/exercise/${e.exerciseId}">${esc(e.name)}</a>
      <table class="sets-table"><tbody>${(e.sets || []).map((x, i) => `<tr class="${x.done ? '' : 'muted'}"><td>${i + 1}</td>
        <td>${e.type === 'time' ? fmtDur(x.duration || 0) : `${x.weight || 0} kg × ${x.reps || 0}`}</td><td>${x.done ? icon('check', 15) : x.skipped ? `<span class="muted small">${t('skipped')}</span>` : '–'}</td></tr>`).join('')}</tbody></table></div>`).join('')}
    <button class="btn danger ghost block" id="del">${t('delete')}</button>`;
  return {
    html,
    mount(root) {
      root.querySelector('#del').onclick = async () => {
        if (!(await confirmSheet(t('confirmDelete')))) return;
        store.remove('session', s.id);
        go('#/workout/calendar');
      };
    },
  };
}

// ---------- Hareket gelişimi ----------
export function exerciseView(id) {
  const ex = store.get('exercise', id);
  if (!ex) return { html: header('', { back: '#/workout/library' }) };
  const h = M.exerciseHistory(id);
  const isTime = ex.type === 'time';
  const chart = h.length
    ? isTime
      ? lineChart([{ label: t('duration'), color: '#e2450f', points: h.map((p) => ({ x: p.day, y: p.dur })) }], { unit: ' ' + t('sec') })
      : lineChart([
          { label: t('bestWeight'), color: '#e2450f', points: h.map((p) => ({ x: p.day, y: p.best })) },
          { label: t('est1rm'), color: '#9a52c9', points: h.map((p) => ({ x: p.day, y: p.rm })) },
        ], { unit: ' kg' })
    : `<div class="empty">${t('noSessions')}</div>`;
  const best = h.length ? Math.max(...h.map((p) => p.best)) : 0;
  const rm = h.length ? Math.max(...h.map((p) => p.rm)) : 0;
  return {
    html: header(ex.name, { back: '#/workout/library' }) + `
      ${!isTime && h.length ? `<div class="card stats"><div><b>${best} kg</b><span>${t('bestWeight')}</span></div><div><b>${rm} kg</b><span>${t('est1rm')}</span></div><div><b>${h.length}</b><span>${t('workoutsCount')}</span></div></div>` : ''}
      <div class="card">${chart}</div>
      <div class="list">${[...h].reverse().map((p) => `<a class="card item-card" href="#/workout/session/${p.sessionId}"><div class="grow">${fmtDay(p.day, true)}</div><div class="muted small">${isTime ? p.dur + ' ' + t('sec') : `${p.best} kg · ${p.reps} ${t('reps').toLowerCase()}`}</div></a>`).join('')}</div>
      <button class="btn ghost block" id="edit">${icon('edit', 16)} ${t('edit')}</button>`,
    mount(root) {
      root.querySelector('#edit').onclick = () => exerciseSheet(ex);
    },
  };
}

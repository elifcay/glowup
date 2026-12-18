import { icon } from '../icons.js';
// Aktif antrenman modu: set set kayıt, dinlenme sayacı, bitiş özeti
import * as store from '../store.js';
import * as M from '../model.js';
import { t } from '../i18n.js';
import { esc, uid, dayKey, fmtDuration, num, toast, beep, vibrate, unlockAudio } from '../util.js';
import { confirmSheet, openSheet, fmtDur } from '../ui.js';
import { go } from '../app.js';
import { exerciseSheet } from './workout.js';
import { playVideo } from './video.js';
import { withFx } from '../fx.js';

const firstNum = (s) => {
  const m = String(s ?? '').match(/\d+/);
  return m ? Number(m[0]) : null;
};

function makeEntry(e) {
  // Program haftasına göre hedef (ör. "8,8,10,10,12")
  const week = M.programWeek();
  const wt = M.weekTarget(e, week);
  if (wt) e = e.type === 'time' ? { ...e, duration: Number(String(wt).match(/\d+/)?.[0]) || e.duration } : { ...e, reps: wt };
  const lib = store.get('exercise', e.exerciseId);
  const last = M.lastPerformance(e.exerciseId);
  const n = Math.max(1, Number(e.sets) || 3);
  const sets = Array.from({ length: n }, (_, i) => {
    const prev = last?.sets?.[i] || last?.sets?.at(-1);
    return {
      weight: prev?.weight ?? e.weight ?? null,
      reps: wt && e.type !== 'time' ? firstNum(wt) : prev?.reps ?? firstNum(e.reps),
      duration: (wt && e.type === 'time' ? e.duration : prev?.duration ?? e.duration) ?? null,
      done: false,
    };
  });
  return { exerciseId: e.exerciseId, name: e.name, type: e.type || 'reps', rest: e.rest ?? 90, note: e.note || lib?.note || '', video: e.video || lib?.video || '', week: wt ? week : null, target: { reps: e.reps || '', weight: e.weight, duration: e.duration, sets: n, rir: e.rir ?? '', warmupSets: e.warmupSets || '' }, last: last ? { day: last.day, sets: last.sets } : null, sets };
}

export function startWorkout(w) {
  unlockAudio();
  const cur = store.getActive();
  if (cur) return go('#/workout/active');
  const session = {
    id: uid(),
    workoutId: w?.id || null,
    name: w?.name || t('emptyWorkout'),
    start: new Date().toISOString(),
    day: dayKey(),
    entries: (w?.exercises || []).map(makeEntry),
    rest: null,
    kind: w?.kind || 'strength',
    warmup: w?.warmup?.name ? { ...w.warmup, done: false } : null,
    cooldown: w?.cooldown?.name ? { ...w.cooldown, done: false } : null,
    view: 'focus',
    timer: null,
  };
  store.setActive(session);
  go('#/workout/active');
}

export function activeView() {
  const s = store.getActive();
  if (!s) {
    setTimeout(() => go('#/workout'));
    return { html: '' };
  }
  const html = `
    <header class="top active-top">
      <button class="icon-btn" id="discard" aria-label="${t('discardWorkout')}">${icon('x', 22)}</button>
      <div class="center-text grow"><div class="item-title">${esc(s.name)}</div><div class="timer" id="elapsed">00:00</div></div>
      <button class="btn small primary" id="finish">${t('finish')}</button>
    </header>
    <div class="seg fx-seg"><button data-view="focus" class="${s.view !== 'list' ? 'on' : ''}">${t('focusMode')}</button><button data-view="list" class="${s.view === 'list' ? 'on' : ''}">${t('listMode')}</button></div>
    <div id="focus" ${s.view === 'list' ? 'hidden' : ''}></div>
    <div id="listwrap" ${s.view === 'list' ? '' : 'hidden'}>
      <div id="entries"></div>
      <button class="btn ghost block" id="addex">+ ${t('addExercise')}</button>
    </div>
    <div class="rest-bar" id="rest" hidden>
      <div class="rest-fill" id="restfill"></div>
      <button class="btn small ghost" data-rest="-15">−15</button>
      <div class="grow center-text"><div class="small">${t('restTimer')}</div><div class="timer" id="resttime">0:00</div></div>
      <button class="btn small ghost" data-rest="15">+15</button>
      <button class="btn small primary" id="restskip">${t('skip')}</button>
    </div>`;

  return {
    html,
    mount(root) {
      let state = store.getActive();
      const save = () => store.setActive(state);
      const box = root.querySelector('#entries');

      const fbox = root.querySelector('#focus');
      const renderList = () => {
        box.innerHTML = state.entries.map((e, ei) => entryHtml(e, ei)).join('') || `<div class="empty">${t('addExercise')}</div>`;
      };
      const renderEntries = () => { renderList(); renderFocus(); };
      const renderFocus = () => { fbox.innerHTML = focusHtml(state); tick(); };
      root.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => {
        state.view = b.dataset.view; save();
        root.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('on', x === b));
        fbox.hidden = state.view === 'list';
        root.querySelector('#listwrap').hidden = state.view !== 'list';
        renderEntries();
      }));

      // Odak modu: adım adım
      const advanceAfter = (restSec) => {
        state.timer = null;
        if (restSec > 0) startRest(restSec, true);
        else autoTimer();
        save();
        renderEntries();
      };
      // Mobilite rutininde süreli setler kendiliğinden başlar
      const autoTimer = () => {
        const st = currentStep(state);
        if ((state.kind === 'mobility' || state.kind === 'cardio') && st && st.k === 'set') {
          const e = state.entries[st.ei];
          if (e.type === 'time') startTimer(Number(e.sets[st.si].duration ?? e.target.duration) || 30);
        }
      };
      const startTimer = (sec) => { state.timer = { until: Date.now() + sec * 1000, total: sec }; save(); };
      fbox.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.video !== undefined) return playVideo(b.dataset.video, b.dataset.vname);
        unlockAudio();
        const st = currentStep(state);
        if (!st) return;
        if (b.id === 'fx-done' || b.id === 'fx-skip') {
          const skip = b.id === 'fx-skip';
          if (st.k === 'warm' || st.k === 'cool') {
            const ph = st.k === 'warm' ? state.warmup : state.cooldown;
            ph.done = !skip; ph.skipped = skip;
            return advanceAfter(0);
          }
          const e = state.entries[st.ei];
          const set = e.sets[st.si];
          if (skip) set.skipped = true;
          else {
            set.done = true;
            if (e.type === 'time') set.duration ??= e.target.duration;
            else set.reps ??= firstNum(e.target.reps);
            set.at = new Date().toISOString();
          }
          const isLast = !currentStep(state);
          return advanceAfter(isLast ? 0 : e.rest || 0);
        }
        if (b.id === 'fx-undo') {
          const prev = previousStep(state);
          if (!prev) return;
          if (prev.k === 'warm') Object.assign(state.warmup, { done: false, skipped: false });
          else if (prev.k === 'cool') Object.assign(state.cooldown, { done: false, skipped: false });
          else Object.assign(state.entries[prev.ei].sets[prev.si], { done: false, skipped: false });
          state.rest = null; state.timer = null;
          save(); renderEntries(); return;
        }
        if (b.id === 'fx-timer') {
          if (state.timer) { state.timer = null; save(); renderFocus(); return; }
          const sec = st.k === 'set' ? Number(state.entries[st.ei].sets[st.si].duration ?? state.entries[st.ei].target.duration) || 30 : (st.k === 'warm' ? state.warmup.sec : state.cooldown.sec) || 60;
          startTimer(sec); renderFocus(); return;
        }
        if (b.dataset.step) {
          const [f, d] = b.dataset.step.split('|');
          const e = state.entries[st.ei];
          const set = e.sets[st.si];
          const base = set[f] ?? (f === 'weight' ? e.target.weight : f === 'reps' ? firstNum(e.target.reps) : e.target.duration) ?? 0;
          set[f] = Math.max(0, Math.round((Number(base) + Number(d)) * 10) / 10);
          save(); renderFocus();
        }
      });
      fbox.addEventListener('input', (ev) => {
        const inp = ev.target.closest('[data-ff]');
        const st = currentStep(state);
        if (!inp || !st || st.k !== 'set') return;
        state.entries[st.ei].sets[st.si][inp.dataset.ff] = num(inp.value);
        save();
      });

      // Girdi değişiklikleri
      box.addEventListener('input', (ev) => {
        const inp = ev.target.closest('[data-f]');
        if (!inp) return;
        const [ei, si] = inp.closest('[data-set]').dataset.set.split('|').map(Number);
        state.entries[ei].sets[si][inp.dataset.f] = num(inp.value);
        save();
      });
      box.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        unlockAudio();
        if (b.dataset.video !== undefined) return playVideo(b.dataset.video, b.dataset.vname);
        const card = b.closest('[data-ei]');
        const ei = card ? Number(card.dataset.ei) : -1;
        const e = state.entries[ei];
        if (b.dataset.check !== undefined) {
          const si = Number(b.dataset.check);
          const set = e.sets[si];
          set.done = !set.done;
          if (set.done) {
            if (e.type === 'time') set.duration ??= e.target.duration;
            else set.reps ??= firstNum(e.target.reps);
            set.at = new Date().toISOString();
            if (e.rest > 0) startRest(e.rest);
          }
          save();
          renderEntries();
        } else if (b.dataset.addset !== undefined) {
          const prev = e.sets.at(-1) || {};
          e.sets.push({ weight: prev.weight ?? null, reps: prev.reps ?? null, duration: prev.duration ?? null, done: false });
          save();
          renderEntries();
        } else if (b.dataset.rmset !== undefined) {
          if (e.sets.length > 1) e.sets.pop();
          save();
          renderEntries();
        } else if (b.dataset.rmex !== undefined) {
          confirmSheet(`${e.name}: ${t('skipExercise')}?`, t('skipExercise')).then((ok) => {
            if (!ok) return;
            state.entries.splice(ei, 1);
            save();
            renderEntries();
          });
        } else if (b.dataset.mv) {
          const to = ei + Number(b.dataset.mv);
          if (to < 0 || to >= state.entries.length) return;
          [state.entries[ei], state.entries[to]] = [state.entries[to], state.entries[ei]];
          save();
          renderEntries();
        }
      });

      // Süre sayaçları
      const elapsed = root.querySelector('#elapsed');
      const restBar = root.querySelector('#rest');
      const restTime = root.querySelector('#resttime');
      const restFill = root.querySelector('#restfill');
      const startRest = (sec, auto = false) => {
        state.rest = { until: Date.now() + sec * 1000, total: sec, auto };
        save();
        tick();
      };
      const tick = () => {
        elapsed.textContent = fmtDuration((Date.now() - new Date(state.start)) / 1000);
        if (state.rest) {
          const left = (state.rest.until - Date.now()) / 1000;
          if (left <= 0) {
            state.rest = null;
            save();
            restBar.hidden = true;
            beep(3);
            vibrate([300, 150, 300]);
            autoTimer();
            renderFocus();
          } else {
            restBar.hidden = state.view !== 'list';
            restTime.textContent = fmtDuration(left);
            restFill.style.width = `${(1 - left / state.rest.total) * 100}%`;
            const fr = root.querySelector('#fx-rest-time');
            if (fr) fr.textContent = fmtDuration(left);
          }
        } else restBar.hidden = true;
        if (state.timer) {
          const left = (state.timer.until - Date.now()) / 1000;
          const fc = root.querySelector('#fx-clock');
          if (left <= 0) {
            const st = currentStep(state);
            state.timer = null;
            beep(2);
            vibrate([200, 100, 200]);
            if (st?.k === 'set') {
              const e = state.entries[st.ei];
              e.sets[st.si].duration = e.sets[st.si].duration ?? e.target.duration;
              if ((state.kind === 'mobility' || state.kind === 'cardio')) { e.sets[st.si].done = true; e.sets[st.si].at = new Date().toISOString(); save(); return advanceAfter(currentStep(state) ? e.rest || 0 : 0); }
            }
            save();
            renderFocus();
          } else if (fc) fc.textContent = fmtDuration(left);
        }
      };
      renderEntries();
      const iv = setInterval(tick, 500);
      root.querySelectorAll('[data-rest]').forEach((b) =>
        (b.onclick = () => {
          if (!state.rest) return;
          state.rest.until += Number(b.dataset.rest) * 1000;
          state.rest.total = Math.max(1, state.rest.total + Number(b.dataset.rest));
          save();
          tick();
        })
      );
      root.querySelector('#restskip').onclick = () => {
        state.rest = null;
        save();
        tick();
      };

      // Ekranı açık tut
      let lock = null;
      const reqLock = async () => {
        try { lock = await navigator.wakeLock?.request('screen'); } catch {}
      };
      reqLock();
      const onVis = () => document.visibilityState === 'visible' && reqLock();
      document.addEventListener('visibilitychange', onVis);

      root.querySelector('#addex').onclick = () => pickExercise((ex) => {
        state.entries.push(makeEntry({ exerciseId: ex.id, name: ex.name, type: ex.type, sets: 3, rest: 90 }));
        save();
        renderEntries();
      });

      root.querySelector('#discard').onclick = async () => {
        if (!(await confirmSheet(t('confirmDiscard'), t('discardWorkout')))) return;
        store.setActive(null);
        go('#/workout');
      };

      root.querySelector('#finish').onclick = async () => {
        const doneSets = state.entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
        if (!doneSets && !(await confirmSheet(t('confirmFinishEmpty'), t('finish'), false))) return;
        finishSheet(state);
      };

      return () => {
        clearInterval(iv);
        document.removeEventListener('visibilitychange', onVis);
        try { lock?.release(); } catch {}
      };
    },
  };
}

function entryHtml(e, ei) {
  const isTime = e.type === 'time';
  const tgt = [`${e.target.sets}×${isTime ? (e.target.duration ? fmtDur(e.target.duration) : '?') : e.target.reps || '?'}`, e.target.weight ? e.target.weight + ' kg' : '', e.rest ? `${t('rest')} ${e.rest} ${t('sec')}` : ''].filter(Boolean).join(' · ');
  const allDone = e.sets.length && e.sets.every((x) => x.done);
  return `<div class="card ex-active ${allDone ? 'is-done' : ''}" data-ei="${ei}">
    <div class="row center gap-s">
      <div class="grow"><div class="item-title">${esc(e.name)}</div><div class="muted small">${esc(tgt)}</div></div>
      <button class="icon-btn small" data-video="${esc(e.video || '')}" data-vname="${esc(e.name)}" aria-label="${t('watchVideo')}">${icon('play', 15)}</button>
      <button class="icon-btn small" data-mv="-1" aria-label="${t('moveUp')}">${icon('up', 16)}</button>
      <button class="icon-btn small" data-mv="1" aria-label="${t('moveDown')}">${icon('down', 16)}</button>
      <button class="icon-btn small" data-rmex aria-label="${t('skipExercise')}">${icon('x', 16)}</button>
    </div>
    ${e.note ? `<div class="small muted">${esc(e.note)}</div>` : ''}
    <table class="sets-table live">
      <thead><tr><th>${t('set')}</th><th>${t('lastTime')}</th>${isTime ? `<th>${t('sec')}</th>` : `<th>kg</th><th>${t('reps')}</th>`}<th></th></tr></thead>
      <tbody>${e.sets.map((x, si) => {
        const p = e.last?.sets?.[si];
        const prevTxt = p ? (isTime ? fmtDur(p.duration || 0) : `${p.weight || 0}×${p.reps || 0}`) : '–';
        return `<tr data-set="${ei}|${si}" class="${x.done ? 'done' : ''}">
          <td>${si + 1}</td><td class="muted small">${prevTxt}</td>
          ${isTime
            ? `<td><input data-f="duration" type="number" inputmode="numeric" value="${x.duration ?? ''}" placeholder="${e.target.duration ?? ''}"></td>`
            : `<td><input data-f="weight" type="number" inputmode="decimal" step="0.5" value="${x.weight ?? ''}" placeholder="${e.target.weight ?? ''}"></td>
               <td><input data-f="reps" type="number" inputmode="numeric" value="${x.reps ?? ''}" placeholder="${esc(e.target.reps ?? '')}"></td>`}
          <td><button class="setcheck ${x.done ? 'on' : ''}" data-check="${si}" aria-label="${t('done')}">${icon('check', 18)}</button></td></tr>`;
      }).join('')}</tbody>
    </table>
    <div class="row gap-s"><button class="btn small ghost" data-addset>+ ${t('addSet')}</button><button class="btn small ghost" data-rmset>− ${t('removeSet')}</button></div>
  </div>`;
}

function pickExercise(onPick) {
  const exs = M.exercises();
  openSheet(
    `<h3>${t('pickExercise')}</h3>
     <input class="search" id="q" placeholder="${t('search')}…">
     <div class="pick-list">${exs.map((e) => `<button class="pick" data-id="${e.id}" data-name="${esc(e.name.toLocaleLowerCase('tr'))}">${esc(e.name)} <span class="muted small">${esc(e.muscle || '')}</span></button>`).join('')}</div>
     <button class="btn primary block" id="new">+ ${t('newExercise')}</button>`,
    (el, close) => {
      el.querySelector('#q').oninput = (ev) => {
        const q = ev.target.value.toLocaleLowerCase('tr');
        el.querySelectorAll('.pick').forEach((p) => (p.style.display = p.dataset.name.includes(q) ? '' : 'none'));
      };
      el.querySelectorAll('.pick').forEach((p) => (p.onclick = () => { close(); onPick(store.get('exercise', p.dataset.id)); }));
      el.querySelector('#new').onclick = () => { close(); exerciseSheet(null, onPick); };
    }
  );
}

function finishSheet(state) {
  const end = new Date().toISOString();
  const session = {
    id: state.id,
    workoutId: state.workoutId,
    name: state.name,
    start: state.start,
    end,
    day: state.day,
    kind: state.kind || 'strength',
    entries: state.entries.map((e) => ({ exerciseId: e.exerciseId, name: e.name, type: e.type, sets: e.sets.map(({ weight, reps, duration, done, skipped }) => ({ weight, reps, duration, done, ...(skipped ? { skipped: true } : {}) })) })),
  };
  if (state.warmup) session.warmup = { name: state.warmup.name, done: !!state.warmup.done };
  if (state.cooldown) session.cooldown = { name: state.cooldown.name, done: !!state.cooldown.done };
  // Seans tipi: tüm setler bitti → tam, yarısı → kısmi, daha azı → kısa
  const total = session.entries.reduce((a, e) => a + e.sets.length, 0);
  const done = session.entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  session.type = total && done === total ? 'full' : total && done / total >= 0.5 ? 'partial' : 'short';
  const skippedN = session.entries.reduce((a, e) => a + e.sets.filter((x) => x.skipped).length, 0);
  const st = M.sessionStats(session);
  const prs = M.sessionPRs(session);
  openSheet(
    `<h3>${t('summary')}</h3>
     ${done < total ? `<div class="ss-prog"><div class="ss-bar"><i style="width:${Math.round((done / total) * 100)}%"></i></div><span>${done}/${total} ${t('set').toLowerCase()}</span></div>` : ''}
     ${skippedN ? `<div class="small muted">${skippedN} ${t('skipped')}</div>` : ''}
     <div class="stats">
       <div><b>${fmtDuration(st.dur)}</b><span>${t('totalTime')}</span></div>
       <div><b>${st.sets}</b><span>${t('setsDone')}</span></div>
       <div><b>${st.volume} kg</b><span>${t('volume')}</span></div>
     </div>
     ${prs.length ? `<div class="card pr"><b class="row gap-s">${icon('trophy', 16)} ${t('newPRs')}</b>${prs.map((p) => `<div>${esc(p.name)}: ${p.prev} → <b>${p.value} kg</b></div>`).join('')}</div>` : ''}
     <label class="field"><span>${t('difficulty')}: <b id="rv">7</b></span><input type="range" min="1" max="10" value="7" id="rpe"></label>
     <label class="field"><span>${t('notes')}</span><textarea id="note" rows="2"></textarea></label>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('back')}</button><button class="btn primary grow" id="save">${t('save')}</button></div>`,
    (el, close) => {
      const r = el.querySelector('#rpe');
      r.oninput = () => (el.querySelector('#rv').textContent = r.value);
      el.querySelector('#save').onclick = () => {
        withFx(session.day, el.querySelector('#save'), () => store.put('session', { ...session, rpe: Number(r.value), note: el.querySelector('#note').value.trim() }), true);
        store.setActive(null);
        close();
        toast(t('workoutSaved'));
        go(`#/workout/session/${session.id}`);
      };
    }
  );
}

// ---- Odak modu yardımcıları ----
function steps(state) {
  const out = [];
  if (state.warmup) out.push({ k: 'warm', done: state.warmup.done || state.warmup.skipped });
  state.entries.forEach((e, ei) => e.sets.forEach((s, si) => out.push({ k: 'set', ei, si, done: s.done || s.skipped })));
  if (state.cooldown) out.push({ k: 'cool', done: state.cooldown.done || state.cooldown.skipped });
  return out;
}
function currentStep(state) {
  const all = steps(state);
  const i = all.findIndex((x) => !x.done);
  return i < 0 ? null : { ...all[i], i, n: all.length };
}
function previousStep(state) {
  const all = steps(state);
  const cur = all.findIndex((x) => !x.done);
  const end = cur < 0 ? all.length : cur;
  for (let i = end - 1; i >= 0; i--) if (all[i].done) return all[i];
  return null;
}
function stepLabel(state, s) {
  if (!s) return '';
  if (s.k === 'warm') return `${t('warmup')} · ${state.warmup.name}`;
  if (s.k === 'cool') return `${t('cooldown')} · ${state.cooldown.name}`;
  const e = state.entries[s.ei];
  return `${e.name} · ${t('set')} ${s.si + 1}/${e.sets.length}`;
}
const playBtn = (url, name) => `<button class="fx-play" data-video="${esc(url || '')}" data-vname="${esc(name || '')}" aria-label="${t('watchVideo')}">${icon('play', 16)}</button>`;
const stepper = (f, val, ph, d, unit) => `<div class="fx-step">
  <button class="fx-pm" data-step="${f}|-${d}" aria-label="−">−</button>
  <label><input data-ff="${f}" type="number" inputmode="decimal" value="${val ?? ''}" placeholder="${esc(ph ?? '')}"><span>${unit}</span></label>
  <button class="fx-pm" data-step="${f}|${d}" aria-label="+">+</button></div>`;

function focusHtml(state) {
  const all = steps(state);
  const doneN = all.filter((x) => x.done).length;
  const st = currentStep(state);
  const pct = all.length ? Math.round((doneN / all.length) * 100) : 0;
  const bar = `<div class="fx-prog"><div class="fx-prog-top"><span>${t('stepWord')} ${Math.min(doneN + 1, all.length)}/${all.length}</span><span>${pct}%</span></div><div class="fx-bar"><i style="width:${pct}%"></i></div></div>`;
  if (!all.length) return `<div class="empty">${t('addExercise')}</div>`;
  if (!st) {
    return `${bar}<div class="fx-card fx-end"><div class="fx-eyebrow">${t('allSetsDone')}</div><div class="fx-name">${t('greatJob')}</div>
      <button class="btn primary block" onclick="document.getElementById('finish').click()">${t('finish')}</button>
      <button class="btn ghost block" id="fx-undo">${icon('undo', 16)} ${t('undoStep')}</button></div>`;
  }
  const clock = (sec) => `<div class="fx-clockwrap"><div class="fx-clock" id="fx-clock">${fmtDuration(state.timer ? Math.max(0, (state.timer.until - Date.now()) / 1000) : sec)}</div>
    <button class="btn ghost" id="fx-timer">${state.timer ? t('stop') : t('startTimer')}</button></div>`;
  let hero;
  if (st.k !== 'set') {
    const ph = st.k === 'warm' ? state.warmup : state.cooldown;
    hero = `<div class="fx-eyebrow">${st.k === 'warm' ? t('warmup') : t('cooldown')}</div>
      <div class="fx-name">${esc(ph.name)}</div>
      ${ph.sec ? clock(ph.sec) : ''}
      ${playBtn(ph.video, ph.name)}`;
  } else {
    const e = state.entries[st.ei];
    const set = e.sets[st.si];
    const isTime = e.type === 'time';
    const tgt = isTime ? (e.target.duration ? fmtDur(e.target.duration) : '?') : `${e.target.reps || '?'} ${t('reps')}${e.target.weight ? ' · ' + e.target.weight + ' kg' : ''}`;
    const p = e.last?.sets?.[st.si];
    const lastTxt = p ? (isTime ? fmtDur(p.duration || 0) : `${p.weight || 0} kg × ${p.reps || 0}`) : '';
    hero = `<div class="fx-eyebrow">${t('set')} ${st.si + 1}/${e.sets.length}${st.si === 0 && e.target.warmupSets && e.target.warmupSets !== '0' ? ` · ${esc(e.target.warmupSets)} ${t('warmupSetsShort')}` : ''}${e.week ? ` · ${t('weekWord')} ${e.week} ${t('weekTarget')}` : ''}</div>
      <div class="fx-name">${esc(e.name)}</div>
      <div class="fx-target">${t('target')}: <b>${esc(tgt)}${e.target.rir !== '' && e.target.rir != null ? ` · RIR ${esc(e.target.rir)}` : ''}</b>${lastTxt ? ` <span class="muted">· ${t('lastTime')}: ${esc(lastTxt)}</span>` : ''}</div>
      ${isTime ? clock(Number(set.duration ?? e.target.duration) || 30)
        : `<div class="fx-steps">${stepper('weight', set.weight, e.target.weight, 2.5, 'kg')}${stepper('reps', set.reps, firstNum(e.target.reps), 1, t('reps'))}</div>`}
      ${e.note ? `<div class="fx-note">${esc(e.note)}</div>` : ''}
      ${playBtn(e.video, e.name)}`;
  }
  const rest = state.rest ? `<div class="fx-rest"><span>${t('restTimer')}</span><b id="fx-rest-time">${fmtDuration(Math.max(0, (state.rest.until - Date.now()) / 1000))}</b></div>` : '';
  const all2 = steps(state);
  const next = all2.slice(st.i + 1).find((x) => !x.done);
  return `${bar}${rest}
    <div class="fx-card">${hero}
      <div class="row gap fx-actions"><button class="btn ghost" id="fx-skip">${t('skip')}</button><button class="btn primary grow" id="fx-done">${icon('check', 18)} ${t('completeSet')}</button></div>
    </div>
    <div class="fx-foot">${next ? `<div class="fx-next"><span>${t('nextUp')}</span>${esc(stepLabel(state, next))}</div>` : '<div></div>'}
      ${doneN ? `<button class="btn small ghost" id="fx-undo">${icon('undo', 14)} ${t('undoStep')}</button>` : ''}</div>`;
}

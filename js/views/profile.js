import { icon } from '../icons.js';
import * as store from '../store.js';
import * as M from '../model.js';
import * as importer from '../importer.js';
import * as push from '../push.js';
import * as auth from '../auth.js';
import { CONFIG } from '../config.js';
import { t, setLang, getLang } from '../i18n.js';
import { esc, dayKey, addDays, num, round1, toast, download, isIOS, isStandalone } from '../util.js';
import { header, openSheet, confirmSheet, lineChart, fmtDay, dayChips, bindDayChips, readDayChips } from '../ui.js';
import { daysText } from './routines.js';
import { go } from '../app.js';
import { loadSample, addSamplePlan, relocalizeSample } from '../sample.js';
import * as social from '../social.js';
import { cropSheet } from './crop.js';
import { secLabel } from '../sections.js';

const UNITS = { weight: 'kg', bodyFat: '%' };
const unitOf = (k) => UNITS[k] || 'cm';
let chartKey = 'weight';

// Basit çizgi: son ölçümler (degrade)
function spark(points, w = 120, h = 40) {
  if (points.length < 2) return '';
  const ys = points.map((p) => p.y), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const pts = points.map((p, i) => `${((i / (points.length - 1)) * (w - 6) + 3).toFixed(1)},${(h - 4 - ((p.y - lo) / span) * (h - 8)).toFixed(1)}`);
  const last = pts.at(-1).split(',');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="spg" x1="0" x2="1"><stop offset="0" stop-color="#9a2ab6"/><stop offset=".5" stop-color="#b3308f"/><stop offset="1" stop-color="#e2450f"/></linearGradient></defs>
    <polyline fill="none" stroke="url(#spg)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(' ')}"/><circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#e2450f"/></svg>`;
}

const setRow = (ic, label, right, attrs = '') => {
  const tag = attrs.startsWith('href') ? 'a' : attrs.startsWith('data-noop') ? 'div' : 'button';
  return `<${tag} class="set-row" ${attrs}><span class="set-ic">${icon(ic, 17)}</span><span class="grow">${label}</span>${right}</${tag}>`;
};

export function profileView() {
  const prof = store.profile();
  const ms = M.measurements();
  const w = ms.filter((m) => m.weight != null).map((m) => ({ x: m.day, y: m.weight }));
  const latest = w.at(-1);
  const ago30 = addDays(dayKey(), -30);
  const base = [...w].reverse().find((p) => p.x <= ago30) || w[0];
  const delta = latest && base && latest !== base ? round1(latest.y - base.y) : null;
  const goal = prof.goals?.weight;

  const logs = store.all('log').filter((l) => l.done);
  const days30 = new Set(logs.map((l) => l.day).filter((d) => d && d >= ago30)).size;
  const notifState = push.status();

  const fr = social.state();
  const when = measureWhen(prof);
  const html = header(t('tabProfile')) + `
    <section class="pf-card">
      <div class="pf-top">
        ${social.avatar(social.me(), 'pf-av', 'button', `type="button" id="pav" aria-label="${t('editProfile')}"`)}
        <div class="grow">
          <b class="pf-name">${esc(prof.name || '–')}</b>
          <span class="pf-sub">${auth.email() ? esc(auth.email()) : `<span class="badge">${t('demoBadge')}</span>`}</span>
        </div>
        <button class="icon-btn pf-edit" id="pedit" aria-label="${t('editProfile')}">${icon('edit', 18)}</button>
      </div>
      <div class="pf-stats">
        <div><b class="lime">${M.streak()}</b><span>${t('streakLabel')}</span></div>
        <div><b>${logs.length}</b><span>${t('doneTotal')}</span></div>
        <div><b>${M.sessions().length}</b><span>${t('workoutsTotal')}</span></div>
        <div><b class="mg">${days30}</b><span>${t('activeDays')}<br>${t('last30')}</span></div>
      </div>
    </section>

    ${fr.ready ? `<a class="pf-body pf-friends" href="#/friends">
      <span class="set-ic">${icon('users', 19)}</span>
      <div class="grow"><b>${t('friends')}</b><span class="pf-delta">${social.pending() ? t('frWaiting').replace('{n}', social.pending()) : fr.friends.length ? t('frCount').replace('{n}', fr.friends.length) : t('frSub')}</span></div>
      <span class="fr-stack">${fr.friends.slice(0, 3).map((p) => social.avatar(p, 'sm')).join('')}</span>
      ${social.pending() ? `<span class="pill-on">${social.pending()}</span>` : ''}
      <span class="chev">${icon('right', 18)}</span>
    </a>` : ''}

    <a class="pf-body" href="#/body">
      <div class="grow">
        <span class="up">${t('body')}</span>
        ${latest ? `<b class="pf-w">${latest.y}<small>kg</small></b>
          <span class="pf-delta ${delta != null && delta < 0 ? 'down' : ''}">${delta == null ? fmtDay(latest.x) : `${delta > 0 ? '+' : ''}${delta} kg · ${t('last30')}`}</span>
          ${goal != null ? `<span class="pf-goal">${round1(Math.abs(latest.y - goal))} kg ${t('toGoal')}</span>` : ''}`
        : `<span class="pf-delta">${t('noBodyYet')}</span>`}
      </div>
      ${spark(w.slice(-10))}
      <span class="chev">${icon('right', 18)}</span>
    </a>
    <button class="btn ghost block pf-addm" id="addm">${icon('plus', 16)} ${t('measureNow')}</button>

    <h3 class="sub">${t('dataSec')}</h3>
    <div class="qa">
      <a class="qa-tile" href="#/import"><span class="qa-ic">${icon('download', 18)}</span><b>${t('loadPlan')}</b><small>${t('loadPlanSub')}</small></a>
      <button class="qa-tile" id="exptpl"><span class="qa-ic">${icon('upload', 18)}</span><b>${t('shareRoutines')}</b><small>${t('shareRoutinesSub')}</small></button>
      <button class="qa-tile" id="expall"><span class="qa-ic">${icon('file', 18)}</span><b>${t('backup')}</b><small>${t('backupSub')}</small></button>
      <a class="qa-tile" href="#/sections"><span class="qa-ic">${icon('list', 18)}</span><b>${t('tabSections')}</b><small>${t('addRoutine')}</small></a>
    </div>
    <button class="btn ghost block pf-sample" id="addsample">${icon('sparkle', 16)} ${t('addSample')}</button>

    <h3 class="sub">${t('general')}</h3>
    <div class="set-list">
      ${setRow('sparkle', t('language'), `<span class="lang-btn sm" id="plang"><span class="${getLang() === 'tr' ? 'on' : ''}">TR</span><span class="${getLang() === 'en' ? 'on' : ''}">EN</span></span>`, 'data-lang')}
      ${setRow('bell', t('notifications'), notifState === 'granted' ? `<span class="pill-on">${t('notifStatusOn')}</span>` : `<span class="muted small">${notifState === 'unsupported' || !CONFIG.supabaseUrl ? t('notifStatusOff') : t('enableNotifications')}</span>${icon('right', 16)}`, 'id="notif"')}
      <div class="set-row"><button class="mr-open" id="mrset"><span class="set-ic">${icon('clock', 17)}</span><span class="grow">${t('measureReminder')}<small class="set-sub">${daysText(when.days)} ${when.time} · <u>${t('mrChange')}</u></small></span></button><label class="tgl"><input type="checkbox" id="mrem" aria-label="${t('measureReminder')}" ${prof.measureReminder ? 'checked' : ''}><i></i></label></div>
      ${fr.ready && fr.progress.ready ? setRow('users', `${t('pgShare')}<small class="set-sub">${t('pgShareSub')}</small>`, `<label class="tgl"><input type="checkbox" id="pgon" aria-label="${t('pgShare')}" ${fr.progress.on ? 'checked' : ''}><i></i></label>`, 'data-noop') : ''}
      ${setRow('measure', t('goalsHeight'), `<span class="muted small">${prof.height ? prof.height + ' cm' : ''}</span>${icon('right', 16)}`, 'id="mset"')}
      ${setRow('calendar', t('timezone'), `<span class="muted small">${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}</span>`, 'data-noop')}
    </div>
    ${notifState !== 'granted' && (isIOS() && !isStandalone()) ? `<p class="small warn pf-note">${t('iosInstall')}</p>` : ''}
    ${!CONFIG.supabaseUrl ? `<p class="small muted pf-note">${t('notifNeedServer')}</p>` : ''}
    ${notifState === 'granted' ? `<button class="btn ghost block" id="testn">${t('testNotification')}</button>` : ''}

    <h3 class="sub">${t('account')}</h3>
    <div class="set-list">
      ${setRow('undo', `${t('rsTitle')}<small class="set-sub">${t('rsSub')}</small>`, icon('right', 16), 'id="restart"')}
      ${CONFIG.supabaseUrl ? setRow('user', t('signOut'), icon('right', 16), 'id="signout"') : `
      ${setRow('sparkle', t('loadSample'), icon('right', 16), 'id="sample"')}
      <button class="set-row danger" id="reset"><span class="set-ic">${icon('trash', 17)}</span><span class="grow">${t('resetDemo')}</span></button>`}
    </div>
    <p class="center-text muted small" style="margin-top:14px">GlowUp v1.0<br><span class="pf-by">created by elfcy</span></p>`;

  return {
    html,
    mount(root) {
      const tracked = prof.tracked?.length ? prof.tracked : ['weight', 'waist'];
      root.querySelector('#addm').onclick = () => measurementSheet(null, tracked);
      root.querySelector('#pedit').onclick = root.querySelector('#pav').onclick = () => nameSheet(prof);
      root.querySelector('#restart').onclick = resetSheet;
      root.querySelector('[data-lang]').onclick = () => { const l = getLang() === 'tr' ? 'en' : 'tr'; relocalizeSample(getLang(), l); setLang(l); store.saveProfile({ lang: l }); go('#/profile'); };
      root.querySelector('#mset').onclick = () => measureSettings(prof);
      root.querySelector('#notif').onclick = async () => {
        if (push.status() === 'unsupported' || !CONFIG.supabaseUrl) return;
        // İzin önceden verilmiş olsa da aboneliği sunucuya yeniden kaydeder
        const r = await push.enable();
        if (r.message) toast(r.message, 4000);
        go('#/profile');
      };
      root.querySelector('#testn')?.addEventListener('click', async () => { const r = await push.test(); if (r?.message) toast(r.message, 5000); });
      root.querySelector('#mrem').onchange = (e) => { store.saveProfile({ measureReminder: e.target.checked ? when : null, measureWhen: when }); if (e.target.checked) reminderSheet(when); };
      root.querySelector('#mrset').onclick = () => reminderSheet(when);
      root.querySelector('#pgon')?.addEventListener('change', async (e) => {
        const box = e.target, on = box.checked;
        box.disabled = true;
        try { await social.shareProgress(on); toast(t(on ? 'pgOnOk' : 'pgOffOk'), 3000); } catch { box.checked = !on; toast(t('frError'), 3000); }
        box.disabled = false;
        social.load();
      });
      root.querySelector('#exptpl').onclick = () => download(`glowup-sablon-${dayKey()}.json`, importer.exportTemplate());
      root.querySelector('#expall').onclick = () => download(`glowup-yedek-${dayKey()}.json`, importer.exportBackup());
      root.querySelector('#addsample').onclick = async () => {
        if (!(await confirmSheet(t('addSampleAsk'), t('addSampleOk'), false))) return;
        const n = addSamplePlan();
        toast(t(n ? 'sampleAdded' : 'sampleExists'));
        if (n) go('#/today');
      };
      root.querySelector('#signout')?.addEventListener('click', () => auth.signOut());
      root.querySelector('#sample')?.addEventListener('click', () => { loadSample(); toast(t('importDone')); go('#/today'); });
      root.querySelector('#reset')?.addEventListener('click', async () => {
        if (!(await confirmSheet(t('confirmReset')))) return;
        store.wipe();
        store.setActive(null);
        location.hash = '#/today';
        location.reload();
      });
    },
  };
}

// Ölçüm hatırlatıcısı: kapalıyken de son seçilen gün ve saat hatırlanır
const measureWhen = (prof) => prof.measureReminder || prof.measureWhen || { days: [1], time: '08:00' };
function reminderSheet(when) {
  openSheet(
    `<h3>${t('measureReminder')}</h3>
     <div class="field"><span>${t('mrDays')}</span>${dayChips(when.days)}</div>
     <label class="field"><span>${t('mrTime')}</span><input type="time" id="mrt" value="${esc(when.time)}" required></label>
     ${push.status() === 'granted' ? '' : `<p class="small warn">${t('mrNoPush')}</p>`}
     <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('save')}</button></div>`,
    (el, close) => {
      bindDayChips(el);
      el.querySelector('#ok').onclick = () => {
        const days = readDayChips(el), time = el.querySelector('#mrt').value;
        if (!days.length || !/^\d\d:\d\d$/.test(time)) return toast(t('mrPick'));
        store.saveProfile({ measureReminder: { days, time }, measureWhen: { days, time } });
        close();
        toast(t('mrSaved'));
      };
    }
  );
}

// Yeniden başla: seçilenleri siler. Ölçüler, arkadaşlar, bölümler ve hareket kütüphanesi kalır.
function resetSheet() {
  const box = (id, label, sub, on) => `<label class="switch fr-opt"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span class="grow">${t(label)}<small class="set-sub">${t(sub)}</small></span></label>`;
  openSheet(
    `<h3>${t('rsTitle')}</h3>
     ${box('rsi', 'rsItems', 'rsItemsSub', true)}${box('rsw', 'rsWorkouts', 'rsWorkoutsSub', true)}${box('rsh', 'rsHistory', 'rsHistorySub', false)}
     <p class="small muted">${t('rsKeeps')}</p>
     <button class="btn ghost block" id="bak">${icon('download', 16)} ${t('rsBackup')}</button>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn danger grow" id="ok">${t('rsGo')}</button></div>`,
    (el, close) => {
      el.querySelector('#bak').onclick = () => download(`glowup-yedek-${dayKey()}.json`, importer.exportBackup());
      el.querySelector('#ok').onclick = async () => {
        const [i, w, h] = ['rsi', 'rsw', 'rsh'].map((id) => el.querySelector('#' + id).checked);
        if (!i && !w && !h) return toast(t('rsPick'));
        close();
        const what = [i && t('rsItems'), w && t('rsWorkouts'), h && t('rsHistory')].filter(Boolean).join(', ');
        if (!(await confirmSheet(t('rsAsk').replace('{n}', what), t('rsYes')))) return;
        const wipe = (kind, keep = () => false) => store.removeMany(kind, store.all(kind).filter((r) => !keep(r)).map((r) => r.id));
        if (i) wipe('item');
        if (w) { wipe('workout'); store.setActive(null); store.saveProfile({ program: null }); }
        wipe('move', (m) => (m.type === 'workout' ? !w : !i));
        if (h) { wipe('log'); wipe('session'); wipe('program'); }
        toast(t('rsDone'));
        go('#/today');
      };
    }
  );
}

function nameSheet(prof) {
  const photo = social.state().ready;
  openSheet(
    `<h3>${t('editProfile')}</h3>
     ${photo ? `<div class="row center gap ph-edit">${social.avatar(social.me(), 'pf-av')}<div class="grow"><label class="btn ghost block file-btn">${icon('upload', 16)} ${t('phPick')}<input type="file" id="ph" accept="image/*" hidden></label>
       ${social.myPhoto() ? `<button class="btn small ghost danger" id="phdel">${t('phRemove')}</button>` : ''}</div></div><p class="small muted">${t('phWho')}</p>` : ''}
     <label class="field"><span>${t('username')}</span><input id="nm" maxlength="24" value="${esc(prof.name || '')}"></label>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('save')}</button></div>`,
    (el, close) => {
      const save = async (crop) => {
        if (crop) toast(t('phWait'));
        let ok = false;
        try { ok = await social.setPhoto(crop); } catch {}
        toast(t(ok ? 'saved' : 'phFail'), 3000);
        if (ok) close();
      };
      el.querySelector('#ph')?.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        e.target.value = ''; // aynı fotoğraf yeniden seçilebilsin
        if (!f) return;
        try { const crop = await cropSheet(f); if (crop) save(crop); } catch { toast(t('phFail'), 3000); }
      });
      el.querySelector('#phdel')?.addEventListener('click', () => save(null));
      el.querySelector('#ok').onclick = async () => {
        const name = el.querySelector('#nm').value.trim();
        if (!name) return;
        if (!(await auth.setUsername(name))) return toast(t('errUsername'));
        store.saveProfile({ name }); close();
      };
    }
  );
}

// ---------- Vücut: kilo ve ölçüler ----------
export function bodyView() {
  const prof = store.profile();
  const tracked = prof.tracked?.length ? prof.tracked : ['weight', 'waist'];
  const ms = M.measurements();
  if (!tracked.includes(chartKey)) chartKey = tracked[0];

  const series = ms.filter((m) => m[chartKey] != null).map((m) => ({ x: m.day, y: m[chartKey] }));
  const goal = prof.goals?.[chartKey] ?? null;
  const latest = series.at(-1);
  const first = series[0];
  const ago30 = addDays(dayKey(), -30);
  const base30 = [...series].reverse().find((p) => p.x <= ago30) || first;
  const diff = (a, b) => (a && b ? round1(a.y - b.y) : null);
  const sign = (v) => (v == null ? '–' : (v > 0 ? '+' : '') + v);
  const u = unitOf(chartKey);

  const sumCard = `<div class="card">
    <div class="chips">${tracked.map((k) => `<button class="chip ${k === chartKey ? 'on' : ''}" data-chart="${k}">${t('m_' + k)}</button>`).join('')}</div>
    ${latest ? `<div class="stats">
      <div><b>${latest.y} ${u}</b><span>${fmtDay(latest.x)}</span></div>
      <div><b>${sign(diff(latest, base30))}</b><span>${t('change30')}</span></div>
      <div><b>${sign(diff(latest, first))}</b><span>${t('changeAll')}</span></div>
      ${goal != null ? `<div><b>${round1(Math.abs(latest.y - goal))} ${u}</b><span>${t('toGoal')}</span></div>` : ''}
    </div>${lineChart([{ label: t('m_' + chartKey), color: '#c443ad', points: series }], { unit: ' ' + u, goal })}`
    : `<div class="empty small">${t('noMeasurements')}</div>`}
  </div>`;

  const list = [...ms].reverse().slice(0, 30).map((m) => `<button class="card item-card" data-m="${m.id}"><div class="grow">
      <div class="item-title">${fmtDay(m.day, true)}</div>
      <div class="muted small">${tracked.filter((k) => m[k] != null).map((k) => `${t('m_' + k)} ${m[k]}${unitOf(k) === '%' ? '%' : ' ' + unitOf(k)}`).join(' · ')}</div></div><span class="chev">${icon('right', 18)}</span></button>`).join('');

  return {
    html: header(t('body'), { back: '#/profile', right: `<button class="icon-btn" id="mset" aria-label="${t('goals')}">${icon('settings', 19)}</button>` }) + `
      ${sumCard}
      <button class="btn primary block" id="addm">+ ${t('addMeasurement')}</button>
      <div class="list">${list}</div>`,
    mount(root) {
      root.querySelectorAll('[data-chart]').forEach((b) => (b.onclick = () => { chartKey = b.dataset.chart; go('#/body'); }));
      root.querySelector('#addm').onclick = () => measurementSheet(null, tracked);
      root.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => measurementSheet(store.get('measurement', b.dataset.m), tracked)));
      root.querySelector('#mset').onclick = () => measureSettings(prof);
    },
  };
}

function measurementSheet(m, tracked) {
  const rec = m || { day: dayKey() };
  openSheet(
    `<h3>${m ? fmtDay(m.day, true) : t('addMeasurement')}</h3>
     <label class="field"><span>${t('date')}</span><input type="date" id="d" value="${rec.day}"></label>
     <div class="grid2">${tracked.map((k) => `<label class="field"><span>${t('m_' + k)} (${unitOf(k)})</span><input type="number" inputmode="decimal" step="0.1" data-k="${k}" value="${rec[k] ?? ''}"></label>`).join('')}</div>
     <label class="field"><span>${t('notes')}</span><input id="n" value="${esc(rec.note || '')}"></label>
     <div class="row gap">${m ? `<button class="btn danger ghost" id="del">${t('delete')}</button>` : ''}<button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('save')}</button></div>`,
    (el, close) => {
      el.querySelector('#ok').onclick = () => {
        const out = { ...rec, day: el.querySelector('#d').value || dayKey(), note: el.querySelector('#n').value.trim() };
        el.querySelectorAll('[data-k]').forEach((i) => (out[i.dataset.k] = num(i.value)));
        store.put('measurement', out);
        close();
        toast(t('saved'));
      };
      el.querySelector('#del')?.addEventListener('click', () => { store.remove('measurement', rec.id); close(); });
    }
  );
}

function measureSettings(prof) {
  const tracked = prof.tracked?.length ? prof.tracked : ['weight', 'waist'];
  const goals = prof.goals || {};
  openSheet(
    `<h3>${t('goals')}</h3>
     <label class="field"><span>${t('height')}</span><input type="number" inputmode="decimal" id="h" value="${prof.height ?? ''}"></label>
     <div class="field"><span>${t('trackedMeasures')} / ${t('goal')}</span>
     ${M.MEASURES.map((k) => `<div class="row gap-s center m-row"><label class="switch grow"><input type="checkbox" data-tr="${k}" ${tracked.includes(k) ? 'checked' : ''}><span>${t('m_' + k)}</span></label>
       <input class="goal-in" type="number" inputmode="decimal" step="0.1" data-goal="${k}" placeholder="${t('goal')} (${unitOf(k)})" value="${goals[k] ?? ''}"></div>`).join('')}</div>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('save')}</button></div>`,
    (el, close) => {
      el.querySelector('#ok').onclick = () => {
        const tr = [...el.querySelectorAll('[data-tr]:checked')].map((i) => i.dataset.tr);
        const g = {};
        el.querySelectorAll('[data-goal]').forEach((i) => { const v = num(i.value); if (v != null) g[i.dataset.goal] = v; });
        store.saveProfile({ height: num(el.querySelector('#h').value), tracked: tr.length ? tr : ['weight'], goals: g });
        close();
      };
    }
  );
}

// ---------- İçe aktarma ekranı ----------
export function importView() {
  const html = header(t('importTitle'), { back: '#/profile' }) + `
    <div class="card form">
      <p class="small">${t('importHint')}</p>
      <label class="btn ghost block file-btn">${icon('file', 17)} ${t('chooseFile')}<input type="file" id="file" accept=".json,application/json,text/plain" hidden></label>
      <textarea id="txt" rows="8" placeholder="${t('pasteHere')}"></textarea>
      <label class="switch"><input type="radio" name="mode" value="update" checked><span>${t('importModeUpdate')}</span></label>
      <label class="switch"><input type="radio" name="mode" value="add"><span>${t('importModeAdd')}</span></label>
      <label class="switch"><input type="radio" name="mode" value="replace"><span>${t('importModeReplace')}</span></label>
      <button class="btn ghost block" id="prev">${t('preview')}</button>
      <div id="out"></div>
    </div>`;
  return {
    html,
    mount(root) {
      const txt = root.querySelector('#txt');
      const out = root.querySelector('#out');
      let parsed = null;
      const tag = (old) => ` <span class="muted">· ${t(old ? 'tagUpdate' : 'tagNew')}</span>`;
      const preview = async (src) => {
        let input = src ?? txt.value;
        if (typeof input === 'string' && importer.SHARE_RE.test(input)) input = (await importer.decodeShare(input)) ?? '';
        parsed = importer.parse(input);
        if (parsed.error) {
          out.innerHTML = `<p class="warn">${t('importInvalid')}</p>`;
          return;
        }
        const lines = parsed.backup
          ? Object.entries(parsed.summary).map(([k, n]) => `<li>${esc(k)}: ${n}</li>`)
          : [
              ...parsed.items.map((i) => `<li>${esc(secLabel(i.section))}: <b>${esc(i.title)}</b> ${i.times.join(', ')}${tag(importer.findItem(i))}</li>`),
              ...parsed.workouts.map((w) => `<li>${esc(secLabel('workout'))}: <b>${esc(w.name)}</b> (${w.exercises.length} ${t('n_moves')})${tag(importer.findWorkout(w))}</li>`),
              ...(parsed.exercises.length ? [`<li>${t('library')}: ${parsed.exercises.length}</li>`] : []),
              ...(parsed.measurements.length ? [`<li>${t('measurements')}: ${parsed.measurements.length}</li>`] : []),
            ];
        if (parsed.mode && !parsed.backup) root.querySelector(`[name="mode"][value="${parsed.mode}"]`)?.click();
        out.innerHTML = `<h4>${t('willImport')}</h4><ul class="small">${lines.join('')}</ul><button class="btn primary block" id="go">${t('importNow')}</button>`;
        out.querySelector('#go').onclick = () => {
          importer.apply(parsed, root.querySelector('[name="mode"]:checked').value);
          toast(t('importDone'));
          go('#/today');
        };
      };
      root.querySelector('#prev').onclick = () => preview();
      root.querySelector('#file').onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        txt.value = await f.text();
        preview();
      };
      // Paylaşım linki: #/import?d=GU1....
      const code = new URLSearchParams(location.hash.split('?')[1] || '').get('d');
      if (code) { txt.value = code; preview(); }
    },
  };
}

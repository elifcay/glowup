// Yüz yogası: sade detay sayfası (hareketler + kalemle düzenleme, video, yaptım)
import { icon } from '../icons.js';
import * as store from '../store.js';
import * as M from '../model.js';
import { SECTIONS } from '../sections.js';
import { t, dayShort, DAY_ORDER } from '../i18n.js';
import { esc, dayKey, addDays, toast } from '../util.js';
import { header, openSheet, confirmSheet, dayChips, bindDayChips, readDayChips, remindBeforeField, shiftTime } from '../ui.js';
import { go, render } from '../app.js';
import { playVideo } from './video.js';
import { withFx } from '../fx.js';

const COLOR = SECTIONS.face_yoga.color;

// "3 dk" / "60 sn" / "2 min" / "45" -> saniye
export function secOf(v) {
  const s = String(v ?? '').toLowerCase().trim();
  if (!s) return 0;
  const n = parseFloat(s.replace(',', '.')) || 0;
  return /dk|min|m\b|dakika/.test(s) ? Math.round(n * 60) : Math.round(n);
}
const fmtSec = (sec) => (sec >= 60 && sec % 60 === 0 ? `${sec / 60} ${t('minShort')}` : sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} ${t('minShort')}` : `${sec} ${t('sec')}`);
const storeFmt = (sec) => (sec >= 60 && sec % 60 === 0 ? `${sec / 60} ${t('minShort')}` : `${sec} ${t('sec')}`);
const rowsOf = (item) => (item.data?.rows || []).filter((r) => r && r.name);
const totalSec = (item) => rowsOf(item).reduce((a, r) => a + secOf(r.duration), 0);
const slotOf = (item) => (item.times || [])[0] || '';

function save(item, patch) {
  const next = { ...item, ...patch, data: { ...(item.data || {}), ...(patch.data || {}) } };
  store.put('item', next);
  return next;
}

function weekDots(item) {
  const mon = M.mondayOf(dayKey());
  const days = (item.days?.length ? item.days : [0, 1, 2, 3, 4, 5, 6]);
  const list = DAY_ORDER.filter((d) => days.includes(d)).map((d) => {
    const day = addDays(mon, (d + 6) % 7);
    const done = M.getLog(item.id, day, slotOf(item))?.done;
    return `<span class="fy-day ${done ? 'on' : ''} ${day === dayKey() ? 'today' : ''}"><i>${done ? icon('check', 12) : ''}</i>${dayShort(d)}</span>`;
  });
  const doneN = list.filter((x) => x.includes('fy-day on')).length;
  return `<div class="fy-week"><div class="fy-week-top"><span>${t('thisWeek')}</span><b>${doneN}/${list.length}</b></div><div class="fy-days">${list.join('')}</div></div>`;
}

export function faceView(id) {
  const item = store.get('item', id);
  if (!item) return { html: header(t('sec_face_yoga'), { back: '#/sections' }) + `<div class="empty">—</div>` };
  const rows = rowsOf(item);
  const doneToday = !!M.getLog(item.id, dayKey(), slotOf(item))?.done;
  const days = (item.days || []).length && item.days.length < 7 ? DAY_ORDER.filter((d) => item.days.includes(d)).map(dayShort).join(' · ') : t('everyDay');
  const time = slotOf(item);
  const bell = item.remind !== false && time ? `${icon('bell', 12)} ${item.remindBefore ? shiftTime(time, item.remindBefore) : time}` : '';
  const sub = [days, time, totalSec(item) ? `${Math.round(totalSec(item) / 60)} ${t('minShort')}` : ''].filter(Boolean).map(esc).join(' · ');
  const vid = (url, label, attr = '') => `<button class="wd-vid" data-video="${esc(url || '')}" data-vname="${esc(label)}" ${attr} aria-label="${t('watchVideo')}">${icon('play', 13)}</button>`;
  const list = rows.map((r, i) => `<div class="wd-ex">
      <span class="wd-n">${i + 1}</span>
      <div class="grow"><div class="wd-name">${esc(r.name)}</div>
        <div class="wd-tgt"><b>${esc(fmtSec(secOf(r.duration)) || '')}</b></div>
        ${r.note ? `<div class="wd-note">${esc(r.note)}</div>` : ''}</div>
      <div class="wd-btns">${r.video ? vid(r.video, r.name) : ''}<button class="wd-vid wd-edit" data-edr="${i}" aria-label="${t('edit')}">${icon('edit', 14)}</button></div>
    </div>`).join('');
  return {
    html: header(t('sec_face_yoga'), { back: '#/sections' }) + `
      <section class="wd fy" style="--c:${COLOR}">
        <div class="wd-head"><h2>${esc(item.title)}</h2><small>${sub}${bell ? ` · <span class="fy-bell">${bell}</span>` : ''}</small></div>
        <div class="row gap wd-actions">
          ${doneToday
            ? `<button class="btn ghost grow fy-done on" id="fydone">${icon('check', 16)} ${t('doneToday')}</button>`
            : `<button class="btn primary grow fy-done" id="fydone">${icon('check', 16)} ${t('iDidIt')}</button>`}
          ${item.data?.video ? `<button class="btn ghost" data-video="${esc(item.data.video)}" data-vname="${esc(item.title)}">${icon('play', 15)} Video</button>` : ''}
          <button class="btn ghost icon-only" id="fyset" aria-label="${t('edit')}">${icon('settings', 17)}</button>
        </div>
        ${weekDots(item)}
        <div class="wd-list">${list || `<div class="empty small">${t('noMoves')}</div>`}</div>
        <button class="btn ghost block wd-add" id="fyadd">${icon('plus', 15)} ${t('addMove')}</button>
        ${item.notes ? `<div class="fy-notes small muted pre">${esc(item.notes)}</div>` : ''}
      </section>`,
    mount(root) {
      root.querySelectorAll('[data-video]').forEach((b) => (b.onclick = () => playVideo(b.dataset.video, b.dataset.vname)));
      root.querySelectorAll('[data-edr]').forEach((b) => (b.onclick = () => moveSheet(item, Number(b.dataset.edr))));
      root.querySelector('#fyadd').onclick = () => moveSheet(item, -1);
      root.querySelector('#fyset').onclick = () => settingsSheet(item);
      root.querySelector('#fydone').onclick = (e) => { withFx(dayKey(), e.currentTarget, () => M.toggleDone(item, dayKey(), slotOf(item))); render({ keepScroll: true }); };
    },
  };
}

function moveSheet(item, idx) {
  const rows = [...rowsOf(item)];
  const isNew = idx < 0;
  const r = isNew ? { name: '', duration: '60' } : rows[idx];
  let sec = secOf(r.duration) || 60;
  openSheet(
    `<h3>${isNew ? t('addMove') : esc(r.name)}</h3>
     <label class="field"><span>${t('moveName')}</span><input id="mn" value="${esc(r.name)}" placeholder="${t('moveNamePh')}"></label>
     <label class="es-field"><span>${t('duration')}</span><div class="es-step">
       <button type="button" data-d="-15">−</button><output id="md">${fmtSec(sec)}</output><button type="button" data-d="15">+</button></div></label>
     <div class="row gap-s fy-quick">${[30, 60, 120, 180].map((s) => `<button type="button" class="btn small ghost grow" data-set="${s}">${fmtSec(s)}</button>`).join('')}</div>
     <details class="es-more" ${r.video || r.note ? 'open' : ''}><summary>Video · ${t('formNote')}</summary>
       <label class="field"><span>Video</span><input id="mv" type="url" placeholder="${t('videoPh')}" value="${esc(r.video || '')}"></label>
       <label class="field"><span>${t('formNote')}</span><textarea id="mt" rows="2">${esc(r.note || '')}</textarea></label>
     </details>
     <button class="btn primary block" id="ok">${t('save')}</button>
     ${isNew ? '' : `<div class="row gap-s"><button class="btn ghost grow" id="up" ${idx === 0 ? 'disabled' : ''}>${icon('up', 15)} ${t('moveUp')}</button><button class="btn ghost grow" id="down" ${idx === rows.length - 1 ? 'disabled' : ''}>${icon('down', 15)} ${t('moveDown')}</button></div>
       <button class="btn danger ghost block" id="del">${icon('trash', 15)} ${t('removeMove')}</button>`}`,
    (el, close) => {
      const out = el.querySelector('#md');
      const set = (v) => { sec = Math.max(5, v); out.textContent = fmtSec(sec); };
      el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => set(sec + Number(b.dataset.d))));
      el.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => set(Number(b.dataset.set))));
      const done = (list) => { save(item, { data: { rows: list } }); close(); render({ keepScroll: true }); };
      el.querySelector('#ok').onclick = () => {
        const name = el.querySelector('#mn').value.trim();
        if (!name) { el.querySelector('#mn').focus(); return; }
        const row = { ...r, name, duration: storeFmt(sec), video: el.querySelector('#mv').value.trim(), note: el.querySelector('#mt').value.trim() };
        for (const k of ['video', 'note']) if (!row[k]) delete row[k];
        if (isNew) rows.push(row); else rows[idx] = row;
        done(rows);
      };
      if (!isNew) {
        const swap = (j) => { [rows[idx], rows[j]] = [rows[j], rows[idx]]; done(rows); };
        el.querySelector('#up').onclick = () => swap(idx - 1);
        el.querySelector('#down').onclick = () => swap(idx + 1);
        el.querySelector('#del').onclick = () => { rows.splice(idx, 1); done(rows); };
      }
    }
  );
}

function settingsSheet(item) {
  openSheet(
    `<h3>${t('routineSettings')}</h3>
     <label class="field"><span>${t('title')}</span><input id="st" value="${esc(item.title)}"></label>
     <div class="field"><span>${t('days')}</span>${dayChips(item.days || [])}</div>
     <div class="grid2">
       <label class="field"><span>${t('times')}</span><input type="time" id="sti" value="${esc(slotOf(item))}"></label>
       ${remindBeforeField(item.remindBefore, 'id="srb"')}
     </div>
     <label class="switch"><input type="checkbox" id="srm" ${item.remind !== false ? 'checked' : ''}><span>${t('remind')}</span></label>
     <label class="field"><span>${t('routineVideo')}</span><input id="sv" type="url" placeholder="${t('videoPh')}" value="${esc(item.data?.video || '')}"></label>
     <label class="field"><span>${t('notes')}</span><textarea id="sn" rows="2">${esc(item.notes || '')}</textarea></label>
     <button class="btn primary block" id="ok">${t('save')}</button>
     <button class="btn danger ghost block" id="del">${icon('trash', 15)} ${t('delete')}</button>`,
    (el, close) => {
      bindDayChips(el);
      el.querySelector('#ok').onclick = () => {
        const days = readDayChips(el);
        const tm = el.querySelector('#sti').value;
        const times = [tm, ...(item.times || []).slice(1)].filter(Boolean);
        save(item, {
          title: el.querySelector('#st').value.trim() || item.title,
          days: days.length ? days : [0, 1, 2, 3, 4, 5, 6],
          times,
          remind: el.querySelector('#srm').checked,
          remindBefore: Number(el.querySelector('#srb').value) || 0,
          notes: el.querySelector('#sn').value,
          data: { video: el.querySelector('#sv').value.trim() },
        });
        close();
        render({ keepScroll: true });
      };
      el.querySelector('#del').onclick = () => {
        close();
        confirmSheet(t('confirmDelete')).then((ok) => { if (ok) { store.remove('item', item.id); go('#/sections'); } });
      };
    }
  );
}

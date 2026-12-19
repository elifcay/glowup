import { icon } from '../icons.js';
import * as store from '../store.js';
import * as M from '../model.js';
import { secMeta, visibleSections, removedSections, isRemoved, removeSection, restoreSection, editSection, customSections, BUILTIN_COLORS, CUSTOM_COLORS, CUSTOM_ICONS } from '../sections.js';
import { t, dayShort, DAY_ORDER } from '../i18n.js';
import { esc, toast, num } from '../util.js';
import { header, dayChips, bindDayChips, readDayChips, confirmSheet, remindBeforeField, shiftTime, openSheet } from '../ui.js';
import { go } from '../app.js';
import { playVideo } from './video.js';
import * as social from '../social.js';
import { sendSheet } from './friends.js';

export function daysText(days) {
  if (!days?.length || days.length === 7) return t('everyDay');
  return DAY_ORDER.filter((d) => days.includes(d)).map(dayShort).join(' ');
}

// Rutine dokununca açılan detay: adımlar, doz, not, günler. Bugün ve Rutinler sayfası aynı içeriği kullanır.
export function itemDetails(item, when = true) {
  const sec = secMeta(item.section) || { cols: [], fields: [] };
  const d = item.data || {};
  const parts = [];
  const rows = (d.rows || []).filter((r) => r && Object.values(r).some(Boolean));
  if (rows.length) {
    parts.push(`<ol class="steps">${rows.map((r) => {
      const [first, ...rest] = [...sec.cols.map((c) => r[c.k]), ...(sec.cols.some((c) => c.k === 'note') ? [] : [r.note])].filter(Boolean);
      return `<li>${esc(first)}${rest.map((x) => `<span class="muted"> · ${esc(x)}</span>`).join('')}</li>`;
    }).join('')}</ol>`);
  }
  if (item.section === 'supplement') for (const f of sec.fields) if (d[f.k]) parts.push(`<div class="dl"><span>${t(f.l)}</span><b>${esc(d[f.k])}</b></div>`);
  if (item.section === 'skill' && d.target) parts.push(`<div class="dl"><span>${t('f_target')}</span><b>${esc(d.target)} ${esc(d.unit || '')}</b></div>`);
  if (item.notes) parts.push(`<div class="dl-note pre">${esc(item.notes)}</div>`);
  const bell = item.remind !== false && item.active !== false && item.times?.length ? ` · ${icon('bell', 12)} ${item.times.map((x) => esc(shiftTime(x, item.remindBefore))).join(', ')}` : '';
  if (when) parts.push(`<div class="dl-when">${icon('calendar', 12)} ${daysText(item.days)}${bell}</div>`);
  if (d.video) parts.push(`<button class="btn small primary" data-fyvid="${esc(d.video)}" data-vname="${esc(item.title)}">${icon('play', 13)} ${t('watchVideo')}</button>`);
  return parts.join('');
}

// Karta dokununca detay açılır, düzenleme kalem ikonunda
const openCards = new Set();
function bindCards(root) {
  root.querySelectorAll('[data-card]').forEach((c) => {
    const head = c.querySelector('.ritem-main');
    head.onclick = () => {
      const on = c.classList.toggle('open');
      c.classList.add('opening');
      head.setAttribute('aria-expanded', on);
      openCards[on ? 'add' : 'delete'](c.dataset.card);
    };
  });
  root.querySelectorAll('[data-fyvid]').forEach((b) => (b.onclick = () => playVideo(b.dataset.fyvid, b.dataset.vname)));
  root.querySelectorAll('[data-sendit]').forEach((b) => (b.onclick = () => sendSheet({ item: store.get('item', b.dataset.sendit) })));
}

function itemCard(i) {
  const key = i.section;
  const sub = [daysText(i.days), key === 'skill' && i.data?.target ? `${i.data.target} ${i.data.unit || ''}` : '', key === 'supplement' ? i.data?.dose : '']
    .filter(Boolean).map(esc).join(' · ');
  const times = key === 'skill' ? (i.times || []).slice(0, 1) : i.times || [];
  const on = openCards.has(i.id);
  return `<div class="ritem ${i.active === false ? 'inactive' : ''} ${on ? 'open' : ''}" data-card="${i.id}">
    <span class="rbar"></span>
    <div class="ritem-body"><div class="ritem-row"><button type="button" class="ritem-main" aria-expanded="${on}">
    <div class="grow"><div class="item-title">${esc(i.title)}<span class="caret">${icon('down', 14)}</span></div><div class="rmeta">${sub}${i.active === false ? ' · ' + t('inactive') : ''}</div></div>
    <div class="rtimes">${times.map((x) => `<span>${esc(x)}</span>`).join('')}${i.remind !== false && i.active !== false && times.length ? `<span class="rbell">${icon('bell', 12)}${i.remindBefore ? ` ${times.map((x) => shiftTime(x, i.remindBefore)).join(', ')}` : ''}</span>` : ''}</div>
    </button><a class="redit" href="${key === 'face_yoga' ? '#/face/' : '#/item/'}${i.id}" aria-label="${t('edit')}: ${esc(i.title)}">${icon('edit', 15)}</a></div>
    <div class="ritem-details">${itemDetails(i, false) || itemDetails(i)}${social.state().friends.length && social.canShare(i) ? `<button class="btn small ghost fr-send" data-sendit="${i.id}">${icon('send', 14)} ${t('frGiveOne')}</button>` : ''}</div></div></div>`;
}

export function sectionsView() {
  const groups = visibleSections().map((key) => {
    const sec = secMeta(key);
    const list = M.items(key);
    return `<section class="rgroup" style="--c:${sec.color}">
      <div class="rg-head"><span class="cap-ic">${icon(sec.icon, 18)}</span>
        <div class="grow"><h2>${esc(sec.label)}</h2><small>${list.length} ${t('nRoutines')}</small></div>
        <button class="rg-add ghosty" data-secedit="${key}" aria-label="${t('editSection')}: ${esc(sec.label)}">${icon('edit', 16)}</button>
        <a class="rg-add" href="#/item/new/${key}" aria-label="${t('addRoutine')}">${icon('plus', 18)}</a></div>
      <div class="rg-list">${list.map(itemCard).join('') || `<a class="ritem empty-row" href="#/item/new/${key}"><span class="rbar"></span><div class="grow rmeta">${t('noRoutines')} ${t('addRoutine')}</div></a>`}</div>
    </section>`;
  }).join('');
  const wo = secMeta('workout');
  const woHtml = isRemoved('workout') ? '' : `<section class="rgroup" style="--c:${wo.color}"><div class="rg-head"><span class="cap-ic">${icon(wo.icon, 18)}</span>
      <a class="grow" href="#/workout"><h2>${esc(wo.label)}</h2><small>${M.workouts().length} ${t('workoutsCount')} · ${t('secOwnTab')}</small></a>
      <button class="rg-add ghosty" data-secedit="workout" aria-label="${t('editSection')}: ${esc(wo.label)}">${icon('edit', 16)}</button></div></section>`;
  const gone = removedSections();
  const goneHtml = gone.length ? `<div class="rg-gone"><small>${t('secRemoved')}</small><div class="chips">${gone.map((k) => `<button class="chip" data-secback="${k}">${icon('plus', 14)} ${esc(secMeta(k).label)}</button>`).join('')}</div></div>` : '';
  return {
    html: header(t('tabSections')) + groups + woHtml +
      `<button class="rg-new" id="newsec"><span class="rg-new-ic">${icon('plus', 22)}</span><span><b>${t('newSection')}</b><small>${t('newSectionHint')}</small></span></button>` + goneHtml,
    mount(root) {
      bindCards(root);
      root.querySelector('#newsec').onclick = () => sectionSheet();
      root.querySelectorAll('[data-secedit]').forEach((b) => (b.onclick = () => { const own = store.get('section', b.dataset.secedit); sectionSheet(own, own ? null : b.dataset.secedit); }));
      root.querySelectorAll('[data-secback]').forEach((b) => (b.onclick = () => { restoreSection(b.dataset.secback); toast(t('secBack')); }));
    },
  };
}

// Yeni bölüm oluştur / düzenle: ad, renk, ikon. key verilirse hazır bölüm düzenlenir.
export function sectionSheet(existing, key = null) {
  const own = key ? secMeta(key) : existing;
  let color = own?.color || CUSTOM_COLORS[customSections().length % CUSTOM_COLORS.length];
  let ic = own?.icon || 'sparkle';
  const colors = key ? [...new Set([BUILTIN_COLORS[key], ...CUSTOM_COLORS])] : CUSTOM_COLORS;
  const icons = key ? [key, ...CUSTOM_ICONS] : CUSTOM_ICONS;
  const ph = key ? t('sec_' + key) : t('sectionNamePh');
  openSheet(
    `<h3>${own ? t('editSection') : t('newSection')}</h3>
     <label class="field"><span>${t('sectionName')}</span><input id="sname" maxlength="28" value="${esc(key ? own.label : existing?.name || '')}" placeholder="${ph}"></label>
     <div class="field"><span>${t('color')}</span><div class="sw-row">${colors.map((c) => `<button type="button" class="sw ${c === color ? 'on' : ''}" data-c="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')}</div></div>
     <div class="field"><span>${t('iconLabel')}</span><div class="ic-row">${icons.map((k) => `<button type="button" class="icb ${k === ic ? 'on' : ''}" data-i="${k}" aria-label="${k}">${icon(k, 20)}</button>`).join('')}</div></div>
     <div class="sec-prev" id="sprev"></div>
     <button class="btn primary block" id="ok">${t('save')}</button>
     ${own ? `<button class="btn danger ghost block" id="sdel">${icon('trash', 15)} ${t('deleteSection')}</button>` : ''}`,
    (el, close) => {
      const prev = () => {
        el.querySelector('#sprev').innerHTML = `<div class="rgroup" style="--c:${color}"><div class="rg-head"><span class="cap-ic">${icon(ic, 18)}</span><div class="grow"><h2>${esc(el.querySelector('#sname').value || ph)}</h2></div></div></div>`;
      };
      el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { color = b.dataset.c; el.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('on', x === b)); prev(); }));
      el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { ic = b.dataset.i; el.querySelectorAll('[data-i]').forEach((x) => x.classList.toggle('on', x === b)); prev(); }));
      el.querySelector('#sname').oninput = prev;
      prev();
      el.querySelector('#ok').onclick = () => {
        const name = el.querySelector('#sname').value.trim();
        if (key) {
          close();
          editSection(key, { name, color, icon: ic });
          return toast(t('saved'));
        }
        if (!name) return el.querySelector('#sname').focus();
        const rec = store.put('section', { ...(existing || { sort: customSections().length }), name, color, icon: ic });
        close();
        toast(t('saved'));
        if (!existing) go(`#/item/new/${rec.id}`);
      };
      el.querySelector('#sdel')?.addEventListener('click', async () => {
        if (key) {
          const n = key === 'workout' ? M.workouts().length : M.items(key).length;
          const what = key === 'workout' ? t('secRemoveWorkout') : n ? t('secRemoveN').replace('{n}', n) : t('secRemoveEmpty');
          if (!(await confirmSheet(`${what.replace('{s}', own.label)} ${t('secRemoveBack')}`))) return;
          close();
          removeSection(key);
          return toast(t('secGone'));
        }
        const n = M.items(existing.id).length;
        if (!(await confirmSheet(t(n ? 'deleteSectionConfirmN' : 'deleteSectionConfirm').replace('{n}', n).replace('{s}', existing.name)))) return;
        M.items(existing.id).forEach((i) => store.remove('item', i.id));
        store.remove('section', existing.id);
        close();
        go('#/sections');
      });
    }
  );
}

export function sectionView(key) {
  const sec = secMeta(key);
  if (!sec) return { html: '' };
  return {
    html: header(sec.label, { back: '#/sections' }) +
      `<section class="rgroup" style="--c:${sec.color}"><div class="rg-list">${M.items(key).map(itemCard).join('') || `<div class="empty">${t('noRoutines')}</div>`}</div></section>
       <a class="btn primary block" href="#/item/new/${key}">${icon('plus', 17)} ${t('newRoutine')}</a>`,
    mount: bindCards,
  };
}

export function itemEditView(id, sectionKey) {
  const isNew = id === 'new';
  const existing = isNew ? null : store.get('item', id);
  const key = existing?.section || sectionKey;
  const sec = secMeta(key);
  if (!sec) return { html: '' };
  const item = existing || { section: key, title: '', notes: '', days: [0, 1, 2, 3, 4, 5, 6], times: [...(sec.defaults.times || [])], remind: true, active: true, data: { rows: [] } };
  const data = item.data || {};

  const rowsHtml = (rows) => rows.map((r, idx) => `<div class="row-edit" data-row="${idx}">
      ${sec.cols.map((c) => `<input class="grow-${c.k === 'name' ? 2 : 1}" data-col="${c.k}" placeholder="${esc(c.ph || t(c.l))}" value="${esc(r[c.k] || '')}">`).join('')}
      <button type="button" class="icon-btn small" data-delrow aria-label="${t('delete')}">${icon('x', 16)}</button></div>`).join('');

  const html = header(isNew ? sec.label : item.title, { back: '#/sections' }) + `
    <form class="form" id="f">
      <label class="field"><span>${t('title')}</span><input name="title" required value="${esc(item.title)}" placeholder="${esc(sec.label)}"></label>
      ${sec.fields.map((f) => `<label class="field"><span>${t(f.l)}</span>
        <input name="f_${f.k}" ${f.type === 'number' ? 'type="number" inputmode="decimal"' : ''} value="${esc(data[f.k] ?? '')}" placeholder="${esc(f.ph ? (f.ph.startsWith('ph_') ? t(f.ph) : f.ph) : '')}" ${f.list ? `list="dl_${f.k}"` : ''}>
        ${f.list ? `<datalist id="dl_${f.k}">${f.list.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>` : ''}</label>`).join('')}
      ${sec.rowsKey ? `<div class="field"><span>${t(sec.rowsKey)}</span>
        <div class="row-head">${sec.cols.map((c) => `<span class="grow-${c.k === 'name' ? 2 : 1}">${t(c.l)}</span>`).join('')}<span class="icon-spacer small"></span></div>
        <div id="rows">${rowsHtml(data.rows?.length ? data.rows : [{}])}</div>
        <button type="button" class="btn small ghost" id="addrow">+ ${t('addRow')}</button></div>` : ''}
      <div class="field"><span>${t('days')}</span>${dayChips(item.days || [])}</div>
      <div class="field"><span>${t('times')}</span>
        <div id="times" class="times">${(item.times || []).map(timeInput).join('')}</div>
        <button type="button" class="btn small ghost" id="addtime">+ ${t('addTime')}</button></div>
      <label class="switch"><input type="checkbox" name="remind" ${item.remind !== false ? 'checked' : ''}><span>${t('remind')}</span></label>
      ${remindBeforeField(item.remindBefore)}
      <label class="switch"><input type="checkbox" name="active" ${item.active !== false ? 'checked' : ''}><span>${t('active')}</span></label>
      <label class="field"><span>${t('notes')}</span><textarea name="notes" rows="3">${esc(item.notes || '')}</textarea></label>
      <button class="btn primary block" type="submit">${t('save')}</button>
      ${isNew ? '' : `<button class="btn danger ghost block" type="button" id="del">${t('delete')}</button>`}
    </form>`;

  return {
    html,
    mount(root) {
      const f = root.querySelector('#f');
      bindDayChips(root);
      const bindRows = () => root.querySelectorAll('[data-delrow]').forEach((b) => (b.onclick = () => b.closest('.row-edit').remove()));
      bindRows();
      root.querySelector('#addrow')?.addEventListener('click', () => {
        root.querySelector('#rows').insertAdjacentHTML('beforeend', rowsHtml([{}]));
        bindRows();
        root.querySelector('#rows .row-edit:last-child input')?.focus();
      });
      const bindTimes = () => root.querySelectorAll('[data-deltime]').forEach((b) => (b.onclick = () => b.closest('.time').remove()));
      bindTimes();
      root.querySelector('#addtime').onclick = () => {
        root.querySelector('#times').insertAdjacentHTML('beforeend', timeInput('12:00'));
        bindTimes();
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(f);
        const nd = { ...data };
        for (const fl of sec.fields) {
          const v = fd.get('f_' + fl.k);
          nd[fl.k] = fl.type === 'number' ? num(v) : String(v || '').trim();
        }
        if (sec.rowsKey) {
          nd.rows = [...root.querySelectorAll('#rows .row-edit')]
            .map((r) => Object.fromEntries([...r.querySelectorAll('input')].map((i) => [i.dataset.col, i.value.trim()])))
            .filter((r) => Object.values(r).some(Boolean));
        }
        const times = [...root.querySelectorAll('#times input')].map((i) => i.value).filter(Boolean);
        const days = readDayChips(root);
        store.put('item', {
          ...item,
          title: String(fd.get('title')).trim() || sec.label,
          notes: String(fd.get('notes') || ''),
          days: days.length ? days : [0, 1, 2, 3, 4, 5, 6],
          times: [...new Set(times)].sort(),
          remind: !!fd.get('remind'),
          remindBefore: Number(fd.get('remindBefore')) || 0,
          active: !!fd.get('active'),
          data: nd,
          sort: item.sort ?? M.items(key).length,
        });
        toast(t('saved'));
        go('#/sections');
      };
      root.querySelector('#del')?.addEventListener('click', async () => {
        if (!(await confirmSheet(t('confirmDelete')))) return;
        store.remove('item', item.id);
        toast(t('deleted'));
        go('#/sections');
      });
    },
  };
}

const timeInput = (v) => `<span class="time"><input type="time" value="${esc(v)}"><button type="button" class="icon-btn small" data-deltime aria-label="${t('delete')}">${icon('x', 16)}</button></span>`;

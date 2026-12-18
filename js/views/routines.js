import { icon } from '../icons.js';
import * as store from '../store.js';
import * as M from '../model.js';
import { SECTIONS, SECTION_KEYS } from '../sections.js';
import { t, dayShort, DAY_ORDER } from '../i18n.js';
import { esc, toast, num } from '../util.js';
import { header, dayChips, bindDayChips, readDayChips, confirmSheet, remindBeforeField, shiftTime } from '../ui.js';
import { go } from '../app.js';

export function daysText(days) {
  if (!days?.length || days.length === 7) return t('everyDay');
  return DAY_ORDER.filter((d) => days.includes(d)).map(dayShort).join(' ');
}

function itemCard(i) {
  const key = i.section;
  const sub = [daysText(i.days), key === 'skill' && i.data?.target ? `${i.data.target} ${i.data.unit || ''}` : '', key === 'supplement' ? i.data?.dose : '']
    .filter(Boolean).map(esc).join(' · ');
  const times = key === 'skill' ? (i.times || []).slice(0, 1) : i.times || [];
  return `<a class="ritem ${i.active === false ? 'inactive' : ''}" href="${key === 'face_yoga' ? '#/face/' : '#/item/'}${i.id}">
    <span class="rbar"></span>
    <div class="grow"><div class="item-title">${esc(i.title)}</div><div class="rmeta">${sub}${i.active === false ? ' · ' + t('inactive') : ''}</div></div>
    <div class="rtimes">${times.map((x) => `<span>${esc(x)}</span>`).join('')}${i.remind !== false && i.active !== false && times.length ? `<span class="rbell">${icon('bell', 12)}${i.remindBefore ? ` ${times.map((x) => shiftTime(x, i.remindBefore)).join(', ')}` : ''}</span>` : ''}</div>
    <span class="chev">${icon('right', 16)}</span></a>`;
}

export function sectionsView() {
  const groups = SECTION_KEYS.map((key) => {
    const sec = SECTIONS[key];
    const list = M.items(key);
    return `<section class="rgroup" style="--c:${sec.color}">
      <div class="rg-head"><span class="cap-ic">${icon(key, 18)}</span>
        <div class="grow"><h2>${t('sec_' + key)}</h2><small>${list.length} ${t('nRoutines')}</small></div>
        <a class="rg-add" href="#/item/new/${key}" aria-label="${t('addRoutine')}">${icon('plus', 18)}</a></div>
      <div class="rg-list">${list.map(itemCard).join('') || `<a class="ritem empty-row" href="#/item/new/${key}"><span class="rbar"></span><div class="grow rmeta">${t('noRoutines')} ${t('addRoutine')}</div></a>`}</div>
    </section>`;
  }).join('');
  return { html: header(t('tabSections')) + groups };
}

export function sectionView(key) {
  const sec = SECTIONS[key];
  if (!sec) return { html: '' };
  return {
    html: header(t('sec_' + key), { back: '#/sections' }) +
      `<section class="rgroup" style="--c:${sec.color}"><div class="rg-list">${M.items(key).map(itemCard).join('') || `<div class="empty">${t('noRoutines')}</div>`}</div></section>
       <a class="btn primary block" href="#/item/new/${key}">${icon('plus', 17)} ${t('newRoutine')}</a>`,
  };
}

export function itemEditView(id, sectionKey) {
  const isNew = id === 'new';
  const existing = isNew ? null : store.get('item', id);
  const key = existing?.section || sectionKey;
  const sec = SECTIONS[key];
  if (!sec) return { html: '' };
  const item = existing || { section: key, title: '', notes: '', days: [0, 1, 2, 3, 4, 5, 6], times: [...(sec.defaults.times || [])], remind: true, active: true, data: { rows: [] } };
  const data = item.data || {};

  const rowsHtml = (rows) => rows.map((r, idx) => `<div class="row-edit" data-row="${idx}">
      ${sec.cols.map((c) => `<input class="grow-${c.k === 'name' ? 2 : 1}" data-col="${c.k}" placeholder="${esc(c.ph || t(c.l))}" value="${esc(r[c.k] || '')}">`).join('')}
      <button type="button" class="icon-btn small" data-delrow aria-label="${t('delete')}">${icon('x', 16)}</button></div>`).join('');

  const html = header(isNew ? t('newRoutine') : item.title, { back: '#/sections' }) + `
    <form class="form" id="f">
      <label class="field"><span>${t('title')}</span><input name="title" required value="${esc(item.title)}" placeholder="${t('sec_' + key)}"></label>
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
          title: String(fd.get('title')).trim() || t('sec_' + key),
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

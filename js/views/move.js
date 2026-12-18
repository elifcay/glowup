// Bir rutini veya antrenmanı başka güne taşıma, ekstra antrenman ekleme
import * as M from '../model.js';
import { t, dayShort } from '../i18n.js';
import { esc, dayKey, addDays, weekday, parseDay, toast } from '../util.js';
import { openSheet } from '../ui.js';
import { icon } from '../icons.js';
import { startWorkout } from './active.js';

// Bir tekrarın seçenekleri: başka güne taşı, düzenle, başlat
export function occSheet(e, day, today = dayKey()) {
  if (!e) return;
  const isW = e.kind === 'workout';
  const title = isW ? e.w.name : e.item.title;
  const ref = isW ? e.w.id : e.item.id;
  if (isW && !ref) return;
  const slot = isW ? '' : e.slot;
  const opts = Array.from({ length: 8 }, (_, i) => addDays(day, i - 1)).filter((d) => d !== day && d >= addDays(today, -7));
  const origin = isW ? e.w._move?.from : e.moved ? String(e.slot).split('@')[1] : null;
  const dayLabel = (d) => (d === today ? t('today') : d === addDays(today, 1) ? t('tomorrow') : d === addDays(today, -1) ? t('yesterday') : `${dayShort(weekday(d))} ${parseDay(d).getDate()}`);
  openSheet(
    `<h3>${esc(title)}</h3>
     <p class="small muted">${t('moveTo')}</p>
     <div class="move-days">${opts.map((d) => `<button class="chip" data-to="${d}">${dayLabel(d)}</button>`).join('')}</div>
     <label class="field"><span>${t('otherDay')}</span><input type="date" id="md" value="${addDays(day, 1)}"></label>
     <div id="warn"></div>
     <button class="btn primary block" id="mv">${icon('right', 15)} ${t('moveBtn')}</button>
     ${origin ? `<button class="btn ghost block" id="back">${t('moveBack')} (${dayLabel(origin)})</button>` : ''}
     ${isW && e.w._move && !e.w._move.from ? `<button class="btn danger ghost block" id="rmx">${t('removeExtra')}</button>` : ''}
     ${isW ? (day === today && !e.session ? `<button class="btn ghost block" id="start">${icon('play', 14)} ${t('startWorkout')}</button>` : '') + `<a class="btn ghost block" href="#/workout/edit/${ref}">${icon('edit', 15)} ${t('edit')}</a>`
       : `<a class="btn ghost block" href="#/item/${ref}">${icon('edit', 15)} ${t('edit')}</a>`}`,
    (el, close) => {
      const inp = el.querySelector('#md');
      const warn = () => {
        el.querySelector('#warn').innerHTML = isW && M.isStrength(e.w) && M.strengthNeighbours(inp.value, ref) ? `<p class="warn-box">${icon('flame', 14)} ${t('restWarn')}</p>` : '';
      };
      el.querySelectorAll('[data-to]').forEach((b) => (b.onclick = () => { inp.value = b.dataset.to; el.querySelectorAll('[data-to]').forEach((x) => x.classList.toggle('on', x === b)); warn(); }));
      inp.onchange = warn;
      warn();
      el.querySelector('#mv').onclick = () => {
        if (!inp.value || inp.value === day) return close();
        M.moveOccurrence(isW ? 'workout' : 'item', ref, day, slot, inp.value);
        close();
        toast(`${t('moved')}: ${dayLabel(inp.value)}`);
      };
      el.querySelector('#back')?.addEventListener('click', () => { M.moveOccurrence(isW ? 'workout' : 'item', ref, day, slot, origin); close(); });
      el.querySelector('#rmx')?.addEventListener('click', () => { M.removeMove(e.w._move.id); close(); });
      el.querySelector('#start')?.addEventListener('click', () => { close(); startWorkout(e.w); });
      el.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
    }
  );
}

// Boş bir güne ekstra antrenman ekle
export function extraSheet(day) {
  const ws = M.workouts().filter((w) => w.active !== false);
  openSheet(
    `<h3>${t('addExtra')}</h3><p class="small muted">${parseDay(day).getDate()} · ${dayShort(weekday(day))}</p>
     <div id="warn"></div>
     <div class="pick-list">${ws.map((w) => `<button class="pick" data-w="${w.id}"><b>${esc(w.name)}</b> <span class="muted small">${(w.exercises || []).length} ${t('n_moves')}</span></button>`).join('') || `<div class="empty">${t('noWorkouts')}</div>`}</div>`,
    (el, close) => {
      if (M.strengthNeighbours(day)) el.querySelector('#warn').innerHTML = `<p class="warn-box">${icon('flame', 14)} ${t('restWarn')}</p>`;
      el.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => { M.addExtraWorkout(b.dataset.w, day); close(); toast(t('saved')); }));
    }
  );
}

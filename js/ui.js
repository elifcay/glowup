import { icon } from './icons.js';
// Ortak arayüz parçaları: alt sayfa (sheet), grafik, gün seçici
import { esc, parseDay } from './util.js';
import { t, dayShort, DAY_ORDER, monthName } from './i18n.js';

export function openSheet(html, mount, onClose) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-backdrop"></div><div class="sheet" role="dialog">${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    removeEventListener('hashchange', close);
    removeEventListener('keydown', onKey);
    onClose && onClose();
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 220);
  };
  // Sayfa değişince ya da Esc ile kapan
  const onKey = (e) => e.key === 'Escape' && close();
  addEventListener('hashchange', close);
  addEventListener('keydown', onKey);
  wrap.querySelector('.sheet-backdrop').addEventListener('click', close);
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });
  mount && mount(wrap.querySelector('.sheet'), close);
  return close;
}

export function confirmSheet(message, okLabel = t('delete'), danger = true) {
  return new Promise((resolve) => {
    let result = false;
    openSheet(
      `<p class="sheet-msg">${esc(message)}</p>
       <div class="row gap">
         <button class="btn ghost grow" data-close>${t('cancel')}</button>
         <button class="btn grow ${danger ? 'danger' : 'primary'}" data-yes>${esc(okLabel)}</button>
       </div>`,
      (el, close) => {
        el.querySelector('[data-yes]').onclick = () => { result = true; close(); };
      },
      () => resolve(result)
    );
  });
}

export function dayChips(selected = [], name = 'days') {
  return `<div class="chips" data-days="${name}">${DAY_ORDER.map(
    (d) => `<button type="button" class="chip ${selected.includes(d) ? 'on' : ''}" data-day="${d}">${dayShort(d)}</button>`
  ).join('')}</div>`;
}
export function bindDayChips(root) {
  root.querySelectorAll('[data-days] .chip').forEach((b) => (b.onclick = () => b.classList.toggle('on')));
}
export function readDayChips(root, name = 'days') {
  return [...root.querySelectorAll(`[data-days="${name}"] .chip.on`)].map((b) => Number(b.dataset.day));
}

// Antrenman: programın çift haftalarında farklı günler (isteğe bağlı)
export function evenDaysField(w) {
  const on = !!w.daysEven?.length;
  return `<label class="switch"><input type="checkbox" data-even ${on ? 'checked' : ''}><span>${t('evenWeeks')}</span></label>
    <div class="field" data-evenbox ${on ? '' : 'hidden'}><span>${t('evenWeeksDays')}</span>${dayChips(w.daysEven || [], 'daysEven')}<small class="muted">${t('evenWeeksHint')}</small></div>`;
}
export function bindEvenDays(root) {
  const c = root.querySelector('[data-even]');
  c.onchange = () => { root.querySelector('[data-evenbox]').hidden = !c.checked; };
}
export function readEvenDays(root) {
  const d = root.querySelector('[data-even]').checked ? readDayChips(root, 'daysEven') : [];
  return d.length ? d : null;
}
const shortDays = (days) => days?.length === 7 ? t('everyDay') : DAY_ORDER.filter((d) => days?.includes(d)).map(dayShort).join(' ');
export const workoutDaysText = (w) => [shortDays(w.days), w.daysEven?.length ? `${t('evenWeeksShort')}: ${shortDays(w.daysEven)}` : ''].filter(Boolean).join(' · ');

export function header(title, { back, right = '' } = {}) {
  return `<header class="top">
    ${back ? `<a class="icon-btn" href="${back}" aria-label="${t('back')}">${icon('left', 22)}</a>` : '<span class="icon-spacer"></span>'}
    <h1>${esc(title)}</h1>
    <div class="top-right">${right}</div>
  </header>`;
}

export function ring(ratio, size = 56, color = 'var(--accent)') {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const v = ratio == null ? 0 : ratio;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="50%" dy=".35em" text-anchor="middle" font-size="${size / 4}" font-weight="700" fill="currentColor">${ratio == null ? '–' : Math.round(v * 100) + '%'}</text>
  </svg>`;
}

export function fmtDay(key, long = false) {
  const d = parseDay(key);
  return long ? `${d.getDate()} ${monthName(d.getMonth())} ${d.getFullYear()}` : `${d.getDate()} ${monthName(d.getMonth()).slice(0, 3)}`;
}

// Basit çizgi grafik. series: [{label, color, points:[{x:'YYYY-MM-DD', y:number}]}]
export function lineChart(series, { height = 180, unit = '', goal = null } = {}) {
  const pts = series.flatMap((s) => s.points);
  if (pts.length === 0) return '';
  const W = 340, H = height, L = 36, R = 10, T = 12, B = 24;
  const xs = pts.map((p) => parseDay(p.x).getTime());
  let ys = pts.map((p) => p.y);
  if (goal != null) ys = [...ys, goal];
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const padY = (y1 - y0) * 0.1; y0 -= padY; y1 += padY;
  const X = (d) => L + ((parseDay(d).getTime() - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const ticks = [y0 + padY, (y0 + y1) / 2, y1 - padY];
  const fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
  const first = pts.reduce((a, b) => (a.x < b.x ? a : b)).x;
  const last = pts.reduce((a, b) => (a.x > b.x ? a : b)).x;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="axis">${fmt(v)}</text>`).join('')}
    ${goal != null ? `<line x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}" class="goal"/><text x="${W - R}" y="${Y(goal) - 4}" text-anchor="end" class="axis">${t('goal')} ${fmt(goal)}${unit}</text>` : ''}
    ${series.map((s) => {
      const p = [...s.points].sort((a, b) => a.x.localeCompare(b.x));
      return `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" points="${p.map((q) => `${X(q.x)},${Y(q.y)}`).join(' ')}"/>
        ${p.map((q) => `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="3.5" fill="${s.color}"><title>${fmtDay(q.x)}: ${q.y}${unit}</title></circle>`).join('')}`;
    }).join('')}
    <text x="${L}" y="${H - 6}" class="axis">${fmtDay(first)}</text>
    <text x="${W - R}" y="${H - 6}" text-anchor="end" class="axis">${fmtDay(last)}</text>
  </svg>
  ${series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`).join('')}</div>` : ''}`;
}

// Hatırlatma zamanı: tam saatinde ya da X dk önce
export const REMIND_OPTS = [0, 5, 10, 15, 30, 60];
export function remindBeforeField(val = 0, attr = 'name="remindBefore"') {
  return `<label class="field"><span>${t('remindWhen')}</span><select ${attr}>${REMIND_OPTS.map((m) => `<option value="${m}" ${Number(val || 0) === m ? 'selected' : ''}>${m ? t('minBefore').replace('{n}', m) : t('onTime')}</option>`).join('')}</select></label>`;
}
// "21:00" ve 30 dk -> "20:30"
export function shiftTime(time, before) {
  const [h, m] = String(time).split(':').map(Number);
  const x = (((h * 60 + m - (Number(before) || 0)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}

// Süre: 45 -> "45 sn", 2700 -> "45 dk", 90 -> "1:30 dk"
export function fmtDur(sec) {
  const n = Math.round(Number(sec) || 0);
  if (n < 60) return `${n} ${t('sec')}`;
  return n % 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} ${t('minShort')}` : `${n / 60} ${t('minShort')}`;
}

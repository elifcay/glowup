import { icon } from '../icons.js';
import * as M from '../model.js';
import { SECTIONS, secMeta } from '../sections.js';
import { t, dayShort, DAY_ORDER } from '../i18n.js';
import { esc, dayKey, addDays, weekday } from '../util.js';
import { header } from '../ui.js';
import { gradRing } from './today.js';

const meta = (k) => secMeta(k) || { color: '#888', icon: 'sparkle', label: k };

export function progressView() {
  const today = dayKey();
  // Son 4 hafta: bu haftanın pazartesisinden 3 hafta geriye
  const mondayOffset = (weekday(today) + 6) % 7;
  const start = addDays(today, -mondayOffset - 21);
  const days = Array.from({ length: 28 }, (_, i) => addDays(start, i));

  const overall = days.filter((d) => d <= today).map((d) => M.dayRatio(d)).filter((r) => r != null);
  const avg = overall.length ? overall.reduce((a, b) => a + b, 0) / overall.length : null;

  const secs = M.allSections().map((key) => {
    const ratios = days.map((d) => (d > today ? undefined : M.dayRatio(d, key)));
    const past = ratios.filter((r) => r != null);
    if (!past.length) return null;
    return { key, m: meta(key), ratios, avg: past.reduce((a, b) => a + b, 0) / past.length, streak: M.streak(key) };
  }).filter(Boolean);
  const best = secs.length ? secs.reduce((a, b) => (b.avg > a.avg ? b : a)) : null;

  // Her bölüm: başlık satırı + ince çubuk + 28 günlük nokta matrisi (nokta boyutu = tamamlanma)
  const cards = secs.map((g) => `<div class="pcard" style="--c:${g.m.color}">
      <div class="pc-head"><span class="cap-ic sm">${icon(meta(g.key).icon, 15)}</span><b>${esc(meta(g.key).label)}</b>
        <span class="pc-streak">${icon('flame', 12)} ${g.streak}</span><span class="pc-pct">${Math.round(g.avg * 100)}<small>%</small></span></div>
      <div class="pc-bar"><i style="width:${g.avg * 100}%"></i></div>
      <div class="pmx">${DAY_ORDER.map((d) => `<small>${dayShort(d).slice(0, 2)}</small>`).join('')}
        ${g.ratios.map((r, k) => `<span class="${days[k] === today ? 'today' : ''} ${r == null ? 'none' : r === 0 ? 'zero' : ''}" title="${days[k]}"><i style="--s:${r == null ? 4 : r === 0 ? 5 : Math.round(6 + r * 10)}px"></i></span>`).join('')}
      </div></div>`).join('');

  const skills = M.items('skill').filter((i) => i.active !== false);
  const skillHtml = skills.length ? `<h3 class="sub">${t('sec_skill')} · ${t('thisWeek')}</h3><div class="pcard" style="--c:${SECTIONS.skill.color}">${skills.map((s) => {
    const total = M.skillWeekTotal(s);
    const target = (Number(s.data?.target) || 0) * (s.days?.length || 7);
    const r = target ? Math.min(1, total / target) : 0;
    return `<div class="sk-row"><div class="row between"><b>${esc(s.title)}</b><span class="small muted">${total} / ${target || '–'} ${esc(s.data?.unit || '')}</span></div>
      <div class="pc-bar"><i style="width:${r * 100}%"></i></div></div>`;
  }).join('')}</div>` : '';

  return {
    html: header(t('tabProgress')) + `
      <section class="glow">
        <div class="glow-body">
          <div class="glow-ring">${gradRing(avg || 0)}<span class="gdisc ${avg >= 1 ? 'full' : ''}"></span><div class="glow-pct"><b class="${avg >= 1 ? 'long' : ''}">${avg == null ? '–' : Math.round(avg * 100)}<small>%</small></b></div></div>
          <div class="glow-stats">
            <div class="glow-label">${t('last4weeks')}</div>
            <div class="lime">${M.streak()}<small>${t('streakLabel')}</small></div>
            ${best ? `<div class="best" style="color:${best.m.color}">${Math.round(best.avg * 100)}<small>% ${esc(meta(best.key).label)}</small></div>` : ''}
          </div>
        </div>
      </section>
      <div class="pgrid">${cards || `<div class="empty">${t('nothingToday')}</div>`}</div>
      ${skillHtml}`,
  };
}

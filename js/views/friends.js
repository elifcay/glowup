// Arkadaşlarım: ekle, kabul et, rutin gönder / al
import * as store from '../store.js';
import * as M from '../model.js';
import * as social from '../social.js';
import { icon } from '../icons.js';
import { t, getLang } from '../i18n.js';
import { esc, toast, dayKey, addDays } from '../util.js';
import { header, openSheet, confirmSheet, workoutDaysText, fmtDur } from '../ui.js';
import { secMeta } from '../sections.js';
import { daysText } from './routines.js';
import { go } from '../app.js';

const REQ_MSG = { sent: 'frSent', accepted: 'frNowFriends', already: 'frAlready', pending: 'frPending', not_found: 'frNotFound', self: 'frSelf', you_blocked: 'frYouBlocked', limit: 'frLimit' };
// Sunucu çağrısı: düğmeyi kilitle, hata olursa söyle, sonra listeyi tazele. Hata: undefined
async function run(btn, fn) {
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    await social.load();
    return r ?? null;
  } catch {
    toast(t('frError'));
    return undefined;
  } finally {
    if (btn) btn.disabled = false;
  }
}
const named = (key, n) => t(key).replace('{n}', n);
const summary = (p) => [...p.items.map((i) => i.title), ...p.workouts.map((w) => w.name)];

// Arkadaşın bugünkü halkası, serisi ve alkış düğmesi; dokununca haftanın 7 noktası açılır
const RX = social.REACTIONS;
const kindOf = (k) => (Object.hasOwn(RX, k) ? k : 'clap');
// Ekranda yukarı süzülen emojiler
function burst(emojis, from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  const wrap = document.createElement('div');
  wrap.className = 'rx-burst';
  wrap.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.textContent = emojis[i % emojis.length];
    s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top}px;--x:${Math.round(Math.random() * 180 - 90)}px;--y:${-Math.round(120 + Math.random() * 220)}px;--r:${Math.round(Math.random() * 80 - 40)}deg;font-size:${18 + Math.round(Math.random() * 18)}px;animation-delay:${i * 35}ms`;
    wrap.append(s);
  }
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 2200);
}

function progressRow(p, g, open, tray) {
  const x = g.friends.find((f) => f.id === p.id);
  if (!x) return '';
  const today = dayKey(), fresh = x.day === today;
  const ratio = fresh && x.total ? x.done / x.total : 0;
  const C = 2 * Math.PI * 11;
  const text = !fresh ? t('pgNotYet') : x.total ? t('pgToday').replace('{d}', x.done).replace('{n}', x.total) : t('pgNoPlan');
  const streak = x.day >= addDays(today, -1) ? x.streak : 0;
  const sent = (k) => (g.sent ? g.sent.includes(`${p.id}:${k}`) : k !== 'clap' || g.clapped.includes(p.id));
  const clapped = Object.keys(RX).every(sent);
  const monday = M.mondayOf(today), sameWeek = x.day && M.mondayOf(x.day) === monday;
  const dots = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = addDays(monday, i), v = sameWeek ? String(x.week)[i] : '-';
    const name = new Date(`${d}T12:00`).toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-GB', { weekday: 'short' });
    return `<span class="pg-day ${d === today ? 'now' : ''}" aria-label="${name}: ${t(v === '1' ? 'pgDone' : v === '0' ? 'pgNot' : 'pgNone')}"><i class="${v === '1' ? 'on' : v === '0' ? 'off' : ''}"></i>${name}</span>`;
  }).join('');
  return `<div class="pg-row"><button class="pg-main" data-week="${p.id}" aria-expanded="${open}">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="4"/>${ratio ? `<circle cx="14" cy="14" r="11" fill="none" stroke="var(--lime)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ratio)}" transform="rotate(-90 14 14)"/>` : ''}</svg>
      <span>${text}</span>${streak ? `<span class="pg-streak">🔥 ${t('pgStreak').replace('{n}', streak)}</span>` : ''}</button>
    <button class="pg-clap" data-clap="${p.id}" ${clapped ? 'disabled' : ''} ${g.sent ? `aria-expanded="${tray}"` : ''} aria-label="${esc(named(clapped ? 'pgClapped' : 'pgClap', p.name))}">👏</button></div>
    ${tray && g.sent ? `<div class="rx-tray">${Object.entries(RX).map(([k, e]) => `<button class="rx rx-${k}" data-rx="${p.id}:${k}" ${sent(k) ? 'disabled' : ''}><span>${e}</span>${t('rx_' + k)}</button>`).join('')}</div>` : ''}
    ${open ? `<div class="pg-week">${dots}</div>` : ''}`;
}

export function friendsView() {
  return {
    html: header(t('friends'), { back: '#/profile' }) + '<div id="fr"></div>',
    mount(root) {
      const box = root.querySelector('#fr');
      const opened = new Set();
      let tray = null; // tepki tepsisi açık olan arkadaş
      const person = (p, right, more = '') => `<div class="set-row fr-row">${social.avatar(p, 'sm')}<span class="grow fr-name">${esc(p.name)}</span><span class="fr-act">${right}</span>${more}</div>`;
      const block = (title, rows) => (rows.length ? `<h3 class="sub">${title}</h3><div class="set-list">${rows.join('')}</div>` : '');
      const btn = (cls, attr, id, label) => `<button class="btn small ${cls}" data-${attr}="${id}">${t(label)}</button>`;
      const draw = () => {
        const S = social.state(), G = S.progress;
        if (!S.ready) { box.innerHTML = `<div class="empty">${t('frOffline')}</div>`; return; }
        const old = box.querySelector('#fu');
        const typed = old?.value || '', focused = old && document.activeElement === old;
        const shares = S.shares.map((s) => {
          const names = summary(social.cleanPayload(s.payload));
          return `<div class="card fr-share"><div class="row center gap-s">${social.avatar({ id: s.from, name: s.name }, 'sm')}<div class="grow"><b>${esc(named('frSentYou', s.name))}</b><div class="muted small">${esc(names.slice(0, 4).join(', '))}${names.length > 4 ? ` +${names.length - 4}` : ''}</div></div></div>
            <div class="row gap"><button class="btn ghost grow" data-drop="${s.id}">${t('frDrop')}</button><button class="btn primary grow" data-look="${s.id}">${t('frLook')}</button></div></div>`;
        }).join('');
        box.innerHTML = `
          ${G.claps.length ? `<div class="card pg-claps"><div class="grow">${G.claps.map((c) => `<div class="rx-got"><span class="pg-hands">${RX[kindOf(c.kind)]}</span><span><b>${esc(c.name)}</b> ${t('rxg_' + kindOf(c.kind))}</span></div>`).join('')}</div><button class="btn small ghost" data-seen="1">${t('pgOk')}</button></div>` : ''}
          ${shares ? `<h3 class="sub">${t('frShares')}</h3>${shares}` : ''}
          ${block(t('frIncoming'), S.incoming.map((p) => person(p, btn('ghost', 'no', p.id, 'frReject') + btn('primary', 'yes', p.id, 'frAccept'))))}
          ${block(t('friends'), S.friends.map((p) => person(p, `${btn('primary', 'give', p.id, 'frGive')}<button class="icon-btn small" data-more="${p.id}" aria-label="${t('options')}: ${esc(p.name)}">${icon('more', 18)}</button>`, progressRow(p, G, opened.has(p.id), tray === p.id))))}
          ${S.friends.length ? '' : `<div class="empty">${t('frNone')}</div>`}
          ${S.me.name ? '' : `<a class="card fr-noname" href="#/profile"><b>${t('frNoName')}</b></a>`}
          <h3 class="sub">${t('frAdd')}</h3>
          <form class="card form" id="fadd"><input id="fu" maxlength="24" aria-label="${t('username')}" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="${t('frNamePh')}" value="${esc(typed)}">
            <button class="btn primary block" type="submit">${t('frSend')}</button>
            <p class="small muted">${t('frMyName')} <b>${esc(S.me.name || '–')}</b></p></form>
          ${block(t('frOutgoing'), S.outgoing.map((p) => person(p, btn('ghost', 'cancel', p.id, 'frCancel'))))}
          ${block(t('frBlocked'), S.blocked.map((p) => person(p, btn('ghost', 'unblock', p.id, 'frUnblock'))))}
          <p class="small muted pf-note">${t(G.on ? 'frPrivacyOn' : 'frPrivacy')}</p>`;
        if (focused) box.querySelector('#fu').focus();
        const on = (k, fn) => box.querySelectorAll(`[data-${k}]`).forEach((b) => (b.onclick = () => fn(b.dataset[k], b)));
        on('yes', (id, b) => run(b, () => social.respond(id, true)));
        on('no', (id, b) => choices(S.incoming.find((x) => x.id === id).name, [
          ['frReject', '', () => run(b, () => social.respond(id, false))],
          ['frRejectBlock', 'danger', () => run(b, () => social.block(id))],
        ]));
        on('cancel', (id, b) => run(b, () => social.remove(id)));
        on('unblock', (id, b) => run(b, () => social.unblock(id)));
        on('seen', (_, b) => { burst(G.claps.map((c) => RX[kindOf(c.kind)]), b); run(b, () => social.clapsSeen()); });
        on('week', (id) => { if (!opened.delete(id)) opened.add(id); draw(); box.querySelector(`[data-week="${id}"]`)?.focus(); });
        const sendRx = async (id, kind, b) => {
          const at = b.getBoundingClientRect();
          const r = await run(b, () => social.react(id, kind));
          if (r === undefined) return;
          if (r) burst([RX[kind]], { getBoundingClientRect: () => at });
          toast(named(r ? 'pgClapped' : 'pgClapWait', S.friends.find((x) => x.id === id).name));
        };
        on('clap', (id, b) => {
          if (!G.sent) return sendRx(id, 'clap', b);
          tray = tray === id ? null : id;
          draw();
          box.querySelector(`[data-clap="${id}"]`)?.focus();
        });
        on('rx', (v, b) => { const [id, kind] = v.split(':'); sendRx(id, kind, b); });
        on('give', (id) => sendSheet({ to: [id] }));
        on('look', (id) => receiveSheet(S.shares.find((s) => s.id === id)));
        on('drop', async (id, b) => { if (await confirmSheet(t('frDropAsk'), t('frDrop'))) run(b, () => social.dismiss(id)); });
        on('more', (id, b) => {
          const p = S.friends.find((x) => x.id === id);
          choices(p.name, [
            ['frRemove', '', async () => { if (await confirmSheet(named('frRemoveAsk', p.name), t('frRemove'))) run(b, () => social.remove(id)); }],
            ['frBlock', 'danger', async () => { if (await confirmSheet(named('frBlockAsk', p.name), t('frBlock'))) run(b, () => social.block(id)); }],
          ]);
        });
        box.querySelector('#fadd').onsubmit = async (e) => {
          e.preventDefault();
          const inp = box.querySelector('#fu'), name = inp.value.trim();
          if (!name) return inp.focus();
          if (!social.state().me.name) return toast(t('frNoName'), 4000);
          const r = await run(e.target.querySelector('[type=submit]'), () => social.request(name));
          if (r === undefined) return;
          toast(named(REQ_MSG[r] || 'frError', name), 3500);
          if (r === 'sent' || r === 'accepted') box.querySelector('#fu').value = '';
        };
      };
      draw();
      const off = social.onChange(draw);
      social.load();
      // Sayfa açıkken yeni istek, rutin ve alkış kendiliğinden düşsün
      const timer = setInterval(() => document.visibilityState === 'visible' && social.load(), 15000);
      return () => { clearInterval(timer); off(); };
    },
  };
}

function choices(title, opts) {
  openSheet(
    `<h3>${esc(title)}</h3>${opts.map(([label, cls], i) => `<button class="btn ${cls} ghost block fr-choice" data-ch="${i}">${t(label)}</button>`).join('')}<button class="btn ghost block" data-close>${t('cancel')}</button>`,
    (el, close) => el.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => { close(); opts[b.dataset.ch][2](); }))
  );
}

// Gönder: arkadaştan gelindiyse rutin seç, rutinden gelindiyse arkadaş seç
export function sendSheet({ to = [], item = null, workout = null }) {
  const friends = social.state().friends;
  const fixed = item || workout;
  const items = M.items().filter((i) => i.active !== false && social.canShare(i));
  const wos = M.workouts().filter((w) => w.active !== false);
  const opt = (kind, r, sub) => `<label class="switch fr-opt"><input type="checkbox" data-${kind}="${r.id}"><span class="grow">${esc(r.title || r.name)}<small class="set-sub">${esc(sub)}</small></span></label>`;
  openSheet(
    `<h3>${fixed ? esc(fixed.title || fixed.name) : t('frGive')}</h3>
     ${fixed
      ? `<p class="small muted">${t('frWho')}</p><div class="fr-list">${friends.map((f) => `<label class="switch fr-opt"><input type="checkbox" data-f="${f.id}" ${friends.length === 1 ? 'checked' : ''}>${social.avatar(f, 'sm')}<span class="grow">${esc(f.name)}</span></label>`).join('')}</div>`
      : `<p class="small muted">${esc(named('frTo', friends.find((f) => f.id === to[0])?.name || ''))}</p>
         <div class="fr-list">${items.map((i) => opt('i', i, `${secMeta(i.section)?.label || ''} · ${daysText(i.days)}`)).join('')}${wos.map((w) => opt('w', w, `${t('sec_workout')} · ${workoutDaysText(w)}`)).join('')}${items.length + wos.length ? '' : `<div class="empty">${t('noRoutines')}</div>`}</div>`}
     <label class="switch"><input type="checkbox" id="nts"><span>${t('frWithNotes')}</span></label>
     <p class="small muted">${t('frWhatGoes')}</p>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="ok">${t('frSendBtn')}</button></div>`,
    (el, close) => {
      const ok = el.querySelector('#ok');
      ok.onclick = async () => {
        const picked = (k) => [...el.querySelectorAll(`[data-${k}]:checked`)].map((x) => x.dataset[k]);
        const ids = fixed ? picked('f') : to;
        const is = fixed ? [item].filter(Boolean) : items.filter((i) => picked('i').includes(i.id));
        const ws = fixed ? [workout].filter(Boolean) : wos.filter((w) => picked('w').includes(w.id));
        if (!ids.length) return toast(t('frPickFriend'));
        if (!is.length && !ws.length) return toast(t('frPickRoutine'));
        ok.disabled = true;
        try {
          const n = await social.send(ids, social.buildPayload(is, ws, el.querySelector('#nts').checked));
          if (n) close();
          toast(t(!n ? 'frSendFail' : n < ids.length ? 'frSentSome' : 'frShared'), 3000);
        } catch {
          toast(t('frError'));
        }
        ok.disabled = false;
      };
    }
  );
}

// Gelen paket: içinde ne varsa göster, sonra ekle
function receiveSheet(s) {
  const p = social.cleanPayload(s.payload);
  const any = p.items.length + p.workouts.length; // birden fazlaysa her birinin kutucuğu olur
  const when = (days, time) => [days, time].filter(Boolean).map(esc).join(' · ');
  const li = (name, rest) => `<li>${esc(name)}${rest.filter(Boolean).map((x) => `<span class="muted"> · ${esc(x)}</span>`).join('')}</li>`;
  const card = (kind, n, title, sub, rows, notes) => `<div class="fr-prev">${any > 1
    ? `<label class="switch fr-opt"><input type="checkbox" data-${kind}="${n}" checked><span class="grow"><b>${esc(title)}</b><small class="set-sub">${sub}</small></span></label>`
    : `<b>${esc(title)}</b><div class="muted small">${sub}</div>`}${rows.length ? `<ol class="steps">${rows.join('')}</ol>` : ''}${notes ? `<div class="dl-note pre">${esc(notes)}</div>` : ''}</div>`;
  openSheet(
    `<h3>${esc(named('frSentYou', s.name))}</h3>
     ${p.items.map((i, n) => card('i', n, i.title, when(daysText(i.days), i.times.join(', ')), i.data.rows.map((r) => li(r.name || '', [r.duration, r.note])), i.notes)).join('')}
     ${p.workouts.map((w, n) => card('w', n, w.name, when(workoutDaysText(w), w.time), w.exercises.map((e) => li(e.name, [`${e.sets} ${t('set').toLowerCase()}`, e.type === 'time' ? fmtDur(e.duration || 0) : e.reps, e.weight ? `${e.weight} kg` : ''])), w.notes)).join('')}
     <p class="small muted">${t(any ? 'frAddNote' : 'importInvalid')}${any > 1 ? ` ${t('frAddPick')}` : ''}</p>
     <div class="row gap"><button class="btn ghost grow" data-close>${t('close')}</button>${any ? `<button class="btn primary grow" id="ok">${t('frAddPlan')}</button>` : ''}</div>`,
    (el, close) => {
      const ok = el.querySelector('#ok');
      if (!ok) return;
      ok.onclick = async () => {
        const on = (kind) => (_, n) => any === 1 || el.querySelector(`[data-${kind}="${n}"]`).checked;
        const pick = { ...p, items: p.items.filter(on('i')), workouts: p.workouts.filter(on('w')) };
        if (!pick.items.length && !pick.workouts.length) return toast(t('frPickRoutine'));
        if (!pick.workouts.some((w) => w.daysEven.length || w.exercises.some((e) => e.prog))) pick.program = null;
        // Önce sunucudan düş: iki cihazda ya da iki dokunuşta aynı paket iki kez eklenmesin
        const r = await run(ok, () => social.dismiss(s.id));
        if (r === undefined) return;
        close();
        if (!r) return;
        social.addToPlan(pick);
        toast(t('frAdded'));
        go(pick.items.length ? '#/sections' : '#/workout/workouts');
      };
    }
  );
}

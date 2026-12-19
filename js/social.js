// Arkadaşlar: istekler, rutin gönderme, profil fotoğrafı. Sunucu tarafı: supabase/friends.sql
// friends.sql çalıştırılmamışsa ready false kalır ve uygulama bu bölümü hiç göstermez.
import { CONFIG } from './config.js';
import * as auth from './auth.js';
import * as store from './store.js';
import * as M from './model.js';
import * as importer from './importer.js';
import { SECTION_KEYS, CUSTOM_COLORS, CUSTOM_ICONS, customSections } from './sections.js';
import { esc, dayKey, addDays } from './util.js';

// progress.sql çalıştırılmamışsa ready false kalır; ilerleme ve alkış hiç görünmez
const NO_PROGRESS = { ready: false, on: false, friends: [], claps: [], clapped: [], sent: null };
let S = { ready: false, me: {}, friends: [], incoming: [], outgoing: [], blocked: [], shares: [], progress: NO_PROGRESS };
const photos = new Map(); // id -> { at, img }
const listeners = new Set();
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export const state = () => S;
export const pending = () => S.incoming.length + S.shares.length + S.progress.claps.length;
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function rpc(name, args) {
  const sb = auth.client();
  if (!sb || !auth.currentUser()) throw new Error('offline');
  const { data, error } = await sb.rpc(name, args);
  if (error) throw error;
  return data;
}

let triedName = '';
const myKey = () => `glowup:av:${auth.currentUser()?.id}`;
export async function load() {
  if (!auth.client() || !auth.currentUser()) return false;
  if (!photos.size) try { const c = JSON.parse(localStorage.getItem(myKey())); if (IMG_RE.test(c?.img)) photos.set(auth.currentUser().id, c); } catch {}
  let next;
  try {
    let [o, p] = await Promise.all([rpc('social_overview'), rpc('progress_overview').catch(() => null)]);
    // Sunucuda kullanıcı adı yoksa gönderdiğim istek karşı tarafta görünmez: profildeki adı kaydet
    const mine = store.profile().name;
    if (!o.me.name && mine && triedName !== mine) {
      triedName = mine;
      await auth.setUsername(mine);
      o = await rpc('social_overview');
    }
    next = { ...o, ready: true, progress: p ? { ...NO_PROGRESS, ...p, ready: true } : S.progress };
  } catch { return false; }
  const want = [next.me, ...next.friends];
  for (const p of want) if (!p.avatar_at) photos.delete(p.id);
  const ids = want.filter((p) => p.avatar_at && photos.get(p.id)?.at !== p.avatar_at).map((p) => p.id);
  let fresh = false;
  try {
    for (let i = 0; i < ids.length; i += 40) {
      for (const r of (await rpc('friend_avatars', { p_ids: ids.slice(i, i + 40) })) || []) {
        if (!IMG_RE.test(r.img)) continue;
        photos.set(r.user_id, { at: want.find((p) => p.id === r.user_id).avatar_at, img: r.img });
        fresh = true;
      }
    }
  } catch {}
  try { const mine = photos.get(next.me.id); if (mine) localStorage.setItem(myKey(), JSON.stringify(mine)); else localStorage.removeItem(myKey()); } catch {}
  const changed = fresh || JSON.stringify(next) !== JSON.stringify(S);
  S = next;
  if (changed) listeners.forEach((fn) => fn());
  progressSoon();
  return true;
}

// Fotoğraf varsa fotoğraf, yoksa adın baş harfi
export function avatar(p, cls = '', tag = 'span', attrs = '') {
  const img = photos.get(p?.id)?.img;
  return `<${tag} class="avatar ${cls}" ${attrs}>${img ? `<img src="${img}" alt="">` : esc((p?.name || '?').slice(0, 1).toUpperCase())}</${tag}>`;
}
export const me = () => ({ id: auth.currentUser()?.id, name: store.profile().name });
export const myPhoto = () => photos.get(auth.currentUser()?.id)?.img || null;

// Karşı tarafa bildirim hemen gitsin diye sunucuyu dürter. İçinde kimlik ya da içerik yoktur; kaçarsa zamanlayıcı 5 dk içinde yollar.
const nudge = (r) => {
  if (r) fetch(`${CONFIG.supabaseUrl}/functions/v1/reminders`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabaseKey }, body: '{"action":"social"}' }).catch(() => {});
  return r;
};
export const request = (name) => rpc('friend_request', { p_username: name }).then((r) => { nudge(r === 'sent' || r === 'accepted'); return r; });
export const respond = (id, ok) => rpc('friend_respond', { p_user: id, p_accept: ok }).then((r) => { nudge(r && ok); return r; });
export const remove = (id) => rpc('friend_remove', { p_user: id });
export const block = (id) => rpc('friend_block', { p_user: id });
export const unblock = (id) => rpc('friend_unblock', { p_user: id });
export const send = (ids, payload) => rpc('share_send', { p_to: ids, p_payload: payload }).then(nudge);
export const dismiss = (id) => rpc('share_dismiss', { p_id: id });

// ---------- İlerleme ----------
// Giden tek şey bu: gün, biten sayısı, toplam, seri ve haftanın 7 işareti. Rutin adı, ölçü, not gitmez.
export function daySummary(today = dayKey()) {
  const u = M.dayUnits(today);
  const monday = M.mondayOf(today);
  let week = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    const r = d > today ? null : M.dayRatio(d);
    week += r === null ? '-' : r === 1 ? '1' : '0';
  }
  return { p_day: today, p_done: u.filter((x) => x.done).length, p_total: u.length, p_streak: M.streak(), p_week: week };
}
let pushTimer = null, lastPush = '';
// Her işaretlemede çağrılır; arka arkaya işaretlemeler tek istekte toplanır. Paylaşım kapalıysa hiçbir şey gönderilmez.
export function progressSoon() {
  if (!S.progress.on) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    if (!S.progress.on) return;
    const sum = daySummary(), key = JSON.stringify(sum);
    if (key === lastPush) return;
    try { if (await rpc('progress_push', sum)) lastPush = key; } catch {}
  }, 1500);
}
export async function shareProgress(on) {
  clearTimeout(pushTimer);
  if (!(await rpc('progress_share', { p_on: on }))) throw new Error('progress');
  lastPush = '';
  S = { ...S, progress: { ...S.progress, on } };
  if (on) { const sum = daySummary(); if (await rpc('progress_push', sum)) lastPush = JSON.stringify(sum); }
}
// Tepkiler. progress.sql'in eski hali kuruluysa (sent yok) sadece alkış gönderilebilir.
export const REACTIONS = { clap: '👏', fire: '🔥', go: '💃', cheer: '💪', glow: '✨', crown: '👑' };
export const react = (id, kind) => rpc('clap_send', S.progress.sent ? { p_user: id, p_kind: kind } : { p_user: id }).then(nudge);
export const clapsSeen = () => rpc('claps_seen');

// Ayarlanan kareyi (views/crop.js) küçültüp yükler; null = fotoğrafı kaldır. Yeniden çizildiği için konum gibi gizli bilgiler (EXIF) gitmez.
export async function setPhoto(crop) {
  let img = null;
  if (crop) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1f1f1f';
    g.fillRect(0, 0, 256, 256);
    g.imageSmoothingQuality = 'high';
    g.drawImage(crop.im, crop.sx, crop.sy, crop.s, crop.s, 0, 0, 256, 256);
    for (const q of [0.85, 0.7, 0.5]) { img = c.toDataURL('image/jpeg', q); if (img.length < 78000) break; }
  }
  const ok = await rpc('set_avatar', { p_img: img });
  if (ok) await load();
  return ok;
}

// ---------- Gönderilecek paket ----------
// Sadece seçilen rutinlerin planı gider: geçmiş, seri, ölçü ve (istenmedikçe) kişisel notlar gitmez.
export const canShare = (item) => item.section !== 'supplement';
export function buildPayload(items, workouts, withNotes) {
  const sections = {};
  const out = {
    items: items.filter(canShare).map((i) => {
      const c = customSections().find((s) => s.id === i.section);
      if (c) sections[c.id] = { name: c.name, color: c.color, icon: c.icon };
      return { section: i.section, title: i.title, days: i.days, times: i.times, notes: withNotes ? i.notes : '', data: i.data };
    }),
    workouts: workouts.map(({ name, days, daysEven, time, notes, kind, warmup, cooldown, exercises }) => ({
      name, days, daysEven, time, notes: withNotes ? notes : '', kind, warmup, cooldown,
      exercises: (exercises || []).map((e) => ({ ...e, muscle: e.muscle || store.get('exercise', e.exerciseId)?.muscle || '' })),
    })),
    sections,
  };
  const p = M.program();
  if (p && workouts.some((w) => w.daysEven?.length || w.exercises?.some((e) => e.prog))) out.program = { name: p.name, weeks: p.weeks };
  return cleanPayload(out);
}

// Başkasından gelen veriye güvenme: sadece bilinen alanlar, sınırlı uzunluk, sadece http(s) video
const str = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
const numOf = (v) => (v == null || v === '' || typeof v === 'object' || !Number.isFinite(Number(v)) ? null : Number(v));
const url = (v) => (/^https?:\/\//i.test(str(v, 500)) ? str(v, 500) : '');
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === 'object') : []);
const dayList = (v) => (Array.isArray(v) ? v.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : []);
const timeList = (v) => (Array.isArray(v) ? v : [v]).map((x) => str(x, 5)).filter((x) => /^\d\d:\d\d$/.test(x)).slice(0, 12);
const phase = (v) => (v && str(v.name) ? { name: str(v.name), sec: numOf(v.sec) || 300, video: url(v.video) } : null);
export function cleanPayload(p) {
  const sections = {};
  for (const [k, s] of Object.entries(p?.sections || {}).slice(0, 20)) {
    if (str(s?.name)) sections[str(k, 60)] = { name: str(s.name, 28), color: CUSTOM_COLORS.includes(s.color) ? s.color : CUSTOM_COLORS[0], icon: CUSTOM_ICONS.includes(s.icon) ? s.icon : CUSTOM_ICONS[0] };
  }
  return {
    sections,
    program: p?.program ? { name: str(p.program.name, 60), weeks: Math.min(104, Math.max(1, numOf(p.program.weeks) || 8)) } : null,
    items: list(p?.items, 60).filter((i) => str(i.title) && i.section !== 'supplement' && (SECTION_KEYS.includes(i.section) || Object.hasOwn(sections, i.section))).map((i) => ({
      section: i.section, title: str(i.title), days: dayList(i.days), times: timeList(i.times), notes: str(i.notes, 2000),
      data: {
        ...(numOf(i.data?.target) ? { target: numOf(i.data.target) } : {}),
        ...(str(i.data?.unit) ? { unit: str(i.data.unit, 20) } : {}),
        ...(url(i.data?.video) ? { video: url(i.data.video) } : {}),
        rows: list(i.data?.rows, 60).map((r) => Object.fromEntries([['name', str(r.name)], ['duration', str(r.duration, 20)], ['note', str(r.note, 500)], ['video', url(r.video)]].filter(([, v]) => v))),
      },
    })),
    workouts: list(p?.workouts, 30).filter((w) => str(w.name)).map((w) => ({
      name: str(w.name), days: dayList(w.days), daysEven: dayList(w.daysEven), time: timeList(w.time)[0] || '', notes: str(w.notes, 2000),
      kind: ['mobility', 'cardio'].includes(w.kind) ? w.kind : 'strength', warmup: phase(w.warmup), cooldown: phase(w.cooldown),
      exercises: list(w.exercises, 60).filter((e) => str(e.name)).map((e) => ({
        name: str(e.name), muscle: str(e.muscle, 40), type: e.type === 'time' ? 'time' : 'reps', sets: Math.min(20, Math.max(1, Math.round(numOf(e.sets) || 3))), reps: str(e.reps, 20),
        weight: numOf(e.weight), duration: numOf(e.duration), rest: numOf(e.rest) ?? 90, ...(numOf(e.restMax) ? { restMax: numOf(e.restMax) } : {}),
        rir: str(e.rir, 2), warmupSets: str(e.warmupSets, 8), note: str(e.note, 500), video: url(e.video), prog: str(e.prog, 200),
      })),
    })),
  };
}

// Gelen paketi kendi planıma ekle. Var olan hiçbir şeyi değiştirmez.
export function addToPlan(raw) {
  const p = cleanPayload(raw);
  const map = {};
  for (const key of new Set(p.items.map((i) => i.section).filter((k) => !SECTION_KEYS.includes(k)))) {
    const s = p.sections[key];
    const own = customSections().find((c) => String(c.name).toLocaleLowerCase('tr') === s.name.toLocaleLowerCase('tr'));
    map[key] = (own || store.put('section', { ...s, sort: customSections().length }, { silent: true })).id;
  }
  const parsed = importer.parse({
    items: p.items.map((i) => ({ ...i, section: map[i.section] || i.section })),
    workouts: p.workouts,
    ...(p.program && !M.program() ? { program: p.program } : {}),
  });
  if (parsed.error) return false;
  importer.apply(parsed, 'add');
  return true;
}

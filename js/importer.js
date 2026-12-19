// İçe / dışa aktarma. Format: docs/ICE_AKTARMA.md
import * as store from './store.js';
import * as M from './model.js';
import { SECTION_KEYS, sectionKeys, customSections } from './sections.js';
import { dayKey } from './util.js';

const DAY_NAMES = {
  0: ['0', '7', 'paz', 'pazar', 'sun', 'sunday', 'su'],
  1: ['1', 'pzt', 'pts', 'pazartesi', 'mon', 'monday', 'mo'],
  2: ['2', 'sal', 'salı', 'sali', 'tue', 'tuesday', 'tu'],
  3: ['3', 'çar', 'car', 'çarşamba', 'carsamba', 'wed', 'wednesday', 'we'],
  4: ['4', 'per', 'perşembe', 'persembe', 'thu', 'thursday', 'th'],
  5: ['5', 'cum', 'cuma', 'fri', 'friday', 'fr'],
  6: ['6', 'cmt', 'cumartesi', 'sat', 'saturday', 'sa'],
};
function normDays(days) {
  if (days === 'all' || days === 'everyday' || days === 'her gün') return [0, 1, 2, 3, 4, 5, 6];
  if (!Array.isArray(days)) return null;
  const out = new Set();
  for (const d of days) {
    const s = String(d).trim().toLocaleLowerCase('tr');
    for (const [n, names] of Object.entries(DAY_NAMES)) if (names.includes(s)) out.add(Number(n));
  }
  return [...out].sort();
}
const normTimes = (times) =>
  (Array.isArray(times) ? times : times ? [times] : [])
    .map((x) => String(x).trim().replace('.', ':'))
    .map((x) => (/^\d:\d\d$/.test(x) ? '0' + x : x))
    .filter((x) => /^\d\d:\d\d$/.test(x));

// Isınma / soğuma: "5 dk koşu bandı" veya { name, sec | min, video }
function normPhase(v) {
  if (!v) return null;
  if (typeof v === 'string') {
    const m = v.match(/(\d+)\s*(dk|min|sn|sec|s)\b/i);
    const sec = m ? Number(m[1]) * (/^(sn|sec|s)$/i.test(m[2]) ? 1 : 60) : 300;
    return { name: v.replace(m?.[0] || '', '').replace(/^[\s,·-]+|[\s,·-]+$/g, '') || v, sec, video: '' };
  }
  if (!v.name) return null;
  return { name: String(v.name), sec: Number(v.sec) || (Number(v.min) ? Number(v.min) * 60 : 300), video: v.video || '' };
}
// Haftalık hedefler: "8,8,10,10,12" ya da [8,8,10,10,12]
const normProg = (p) => (Array.isArray(p) ? p.join(',') : p != null ? String(p) : '').replace(/[;|/]/g, ',').replace(/\s+/g, '');
const normKind = (k) => (/kardiyo|cardio|zone|koşu|run|yürüyüş|walk|bisiklet|bike|hiit/i.test(String(k || '')) ? 'cardio' : /mob|esnek|stretch|yoga|flex/i.test(String(k || '')) ? 'mobility' : 'strength');

const SECTION_ALIASES = {
  face_yoga: ['face_yoga', 'faceyoga', 'yuz_yogasi', 'yüz yogası', 'face yoga'],
  skincare: ['skincare', 'skin_care', 'cilt', 'cilt bakımı', 'cilt_bakimi'],
  supplement: ['supplement', 'supplements', 'takviye', 'takviyeler', 'vitamin'],
  skill: ['skill', 'skills', 'beceri', 'yeni beceri', 'habit'],
};
function normSection(s) {
  const v = String(s || '').toLocaleLowerCase('tr').trim();
  for (const [k, al] of Object.entries(SECTION_ALIASES)) if (al.includes(v)) return k;
  if (SECTION_KEYS.includes(v)) return v;
  // Kullanıcının kendi bölümü: kimliği ya da adıyla eşleşir
  const c = customSections().find((x) => x.id === String(s || '').trim() || String(x.name || '').toLocaleLowerCase('tr').trim() === v);
  return c ? c.id : null;
}

// Yapay zekâ cevabı açıklamasıyla birlikte yapıştırılabilir: ilk { ile son } arası okunur.
// Son çare olarak kıvrık tırnak ve sondaki fazla virgül düzeltilir.
function readJson(text) {
  const s = text.trim(), cut = s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1);
  for (const x of [s, cut, cut.replace(/[“”„]/g, '"').replace(/,(\s*[}\]])/g, '$1')]) {
    try { return JSON.parse(x); } catch {}
  }
  return null;
}

export function parse(text) {
  const obj = typeof text === 'string' ? readJson(text) : text;
  if (!obj || typeof obj !== 'object') return { error: true };
  if (obj.backup && obj.records) return { backup: obj.records, summary: Object.fromEntries(Object.entries(obj.records).map(([k, v]) => [k, v.length])) };

  const items = (obj.items || []).map((i) => {
    const section = normSection(i.section);
    if (!section || !i.title) return null;
    const data = { ...(i.data || {}) };
    for (const k of ['dose', 'usage', 'target', 'unit', 'rows', 'video']) if (i[k] !== undefined && data[k] === undefined) data[k] = i[k];
    if (data.target !== undefined) data.target = Number(data.target) || null;
    return {
      section,
      title: String(i.title),
      notes: i.notes || '',
      days: normDays(i.days) || [0, 1, 2, 3, 4, 5, 6],
      times: normTimes(i.times ?? i.time),
      remind: i.remind !== false,
      remindBefore: Number(i.remindBefore) || 0,
      active: i.active !== false,
      data,
    };
  }).filter(Boolean);

  const workouts = (obj.workouts || []).map((w) => (w && w.name ? {
    name: String(w.name),
    days: normDays(w.days) || [],
    daysEven: w.daysEven?.length ? normDays(w.daysEven) : null,
    time: normTimes(w.time)[0] || '',
    remind: w.remind !== false,
    remindBefore: Number(w.remindBefore) || 0,
    notes: w.notes || '',
    kind: normKind(w.kind ?? w.type),
    warmup: normPhase(w.warmup),
    cooldown: normPhase(w.cooldown),
    exercises: (w.exercises || []).filter((e) => e && e.name).map((e) => ({
      name: String(e.name),
      muscle: e.muscle || '',
      type: e.type === 'time' || (e.duration && !e.reps) ? 'time' : 'reps',
      sets: Number(e.sets) || 3,
      reps: e.reps != null ? String(e.reps) : '',
      weight: e.weight != null && e.weight !== '' ? Number(e.weight) : null,
      duration: e.duration != null ? Number(e.duration) : null,
      rest: e.rest != null ? (Number(String(e.rest).match(/\d+/)?.[0]) || 0) : 90,
      ...(e.restMax || /\d\s*[-–]\s*\d/.test(String(e.rest ?? '')) ? { restMax: Number(e.restMax) || Number(String(e.rest).match(/[-–]\s*(\d+)/)?.[1]) || undefined } : {}),
      ...(e.rir != null && e.rir !== '' ? { rir: String(e.rir).match(/\d/)?.[0] ?? '' } : {}),
      ...(e.warmupSets != null && e.warmupSets !== '' ? { warmupSets: String(e.warmupSets) } : {}),
      note: e.note || '',
      video: e.video || '',
      prog: normProg(e.prog ?? e.weekly),
    })),
  } : null)).filter(Boolean);

  const exercises = (obj.exercises || []).filter((e) => e && e.name);
  const measurements = (obj.measurements || []).filter((m) => m && m.day);

  const p = obj.program;
  const program = p && (p.name || p.weeks) ? { name: String(p.name || ''), weeks: Number(p.weeks) || 8, start: /^\d{4}-\d\d-\d\d$/.test(p.start || '') ? p.start : M.mondayOf(dayKey()) } : null;
  if (!items.length && !workouts.length && !exercises.length && !measurements.length) return { error: true };
  return { items, workouts, exercises, measurements, program, mode: obj.mode };
}

const same = (a, b) => String(a || '').trim().toLocaleLowerCase('tr') === String(b || '').trim().toLocaleLowerCase('tr');
export const findItem = (i) => M.items(i.section).find((x) => same(x.title, i.title));
export const findWorkout = (w) => M.workouts().find((x) => same(x.name, w.name));

export function apply(parsed, mode = 'update') {
  if (parsed.backup) {
    for (const [kind, recs] of Object.entries(parsed.backup)) store.putMany(kind, recs);
    return;
  }
  if (mode === 'replace') {
    const secs = new Set(parsed.items.map((i) => i.section));
    M.items().filter((i) => secs.has(i.section)).forEach((i) => store.remove('item', i.id));
    if (parsed.workouts.length) M.workouts().forEach((w) => store.remove('workout', w.id));
  }
  // 'update': aynı isimli rutin/antrenman varsa onun yerine geçer (id ve geçmiş korunur), yoksa eklenir
  const upd = mode === 'update';
  const base = Object.fromEntries(sectionKeys().map((k) => [k, M.items(k).length]));
  store.putMany('item', parsed.items.map((i) => {
    const old = upd && findItem(i);
    return old ? { ...i, id: old.id, sort: old.sort, createdAt: old.createdAt, active: old.active } : { ...i, sort: base[i.section]++ };
  }));
  for (const e of parsed.exercises) M.findOrCreateExercise(e.name, e);
  let wbase = M.workouts().length;
  store.putMany('workout', parsed.workouts.map((w) => {
    const old = upd && findWorkout(w);
    return {
    ...w,
    ...(old ? { id: old.id, createdAt: old.createdAt } : {}),
    active: true,
    sort: old ? old.sort : wbase++,
    exercises: w.exercises.map((e) => {
      const ex = M.findOrCreateExercise(e.name, e);
      const { muscle, ...rest } = e;
      return { ...rest, exerciseId: ex.id, name: ex.name };
    }),
  };
  }));
  if (parsed.measurements.length) store.putMany('measurement', parsed.measurements);
  if (parsed.program) store.saveProfile({ ...store.profile(), program: parsed.program });
}

export function exportBackup() {
  return JSON.stringify({ glowup: 1, backup: true, exportedAt: new Date().toISOString(), records: store.exportAll() }, null, 2);
}

// Paylaşılabilir şablon: rutinler + antrenman programı (kayıtlar hariç)
export function exportTemplate() {
  const items = M.items().map(({ section, title, notes, days, times, remind, remindBefore, data }) => ({ section, title, notes, days, times, remind, remindBefore, data }));
  const workouts = M.workouts().map(({ name, days, daysEven, time, remind, remindBefore, notes, kind, warmup, cooldown, exercises }) => ({
    name, days, ...(daysEven?.length ? { daysEven } : {}), time, remind, remindBefore, notes, kind: kind || 'strength',
    ...(warmup ? { warmup } : {}), ...(cooldown ? { cooldown } : {}),
    exercises: (exercises || []).map(({ exerciseId, ...e }) => ({ ...e, muscle: store.get('exercise', exerciseId)?.muscle || '' })),
  }));
  const program = M.program();
  return JSON.stringify({ glowup: 1, exportedAt: dayKey(), ...(program ? { program: { name: program.name, weeks: program.weeks } } : {}), items, workouts }, null, 2);
}

// ---------- Paylaşım kodu: "GU1." + base64url(deflate-raw(JSON)) ----------
const b64u = {
  enc: (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)),
};
async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}
export async function encodeShare(obj) {
  const json = new TextEncoder().encode(typeof obj === 'string' ? obj : JSON.stringify(obj));
  return 'GU1.' + b64u.enc(await pipe(json, new CompressionStream('deflate-raw')));
}
export const SHARE_RE = /GU1\.[A-Za-z0-9_-]{8,}/;
export async function decodeShare(text) {
  const m = String(text || '').match(SHARE_RE);
  if (!m) return null;
  try {
    return new TextDecoder().decode(await pipe(b64u.dec(m[0].slice(4)), new DecompressionStream('deflate-raw')));
  } catch {
    return null;
  }
}

// Uygulama mantığı: günün planı, kayıtlar, istatistikler, antrenman yardımcıları
import * as store from './store.js';
import { weekday, addDays, dayKey, e1rm, parseDay } from './util.js';
import { sectionKeys } from './sections.js';

const created = (r) => (r.createdAt || '0000').slice(0, 10);

// ---------- Rutinler ----------
export function items(section) {
  return store
    .all('item')
    .filter((i) => !section || i.section === section)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || (a.times?.[0] || '').localeCompare(b.times?.[0] || ''));
}

export function isScheduled(rec, day) {
  if (rec.active === false) return false;
  if (created(rec) > day) return false;
  const days = rec.days?.length ? rec.days : [0, 1, 2, 3, 4, 5, 6];
  return days.includes(weekday(day));
}

export function slotsOf(item) {
  if (item.section === 'skill') return [''];
  return item.times?.length ? [...item.times].sort() : [''];
}

export const logId = (itemId, day, slot) => `${itemId}|${day}|${slot || ''}`;
export function getLog(itemId, day, slot) {
  return store.get('log', logId(itemId, day, slot));
}
export function toggleDone(item, day, slot) {
  const id = logId(item.id, day, slot);
  const cur = store.get('log', id);
  if (cur?.done) store.remove('log', id);
  else store.put('log', { id, itemId: item.id, day, slot: slot || '', done: true, amount: 1, at: new Date().toISOString() });
}
export function addAmount(item, day, delta, slot = '') {
  const cur = store.get('log', logId(item.id, day, slot));
  const amount = Math.max(0, (cur?.amount || 0) + delta);
  setAmount(item, day, amount, slot);
}
export function setAmount(item, day, amount, slot = '') {
  const id = logId(item.id, day, slot);
  const target = Number(item.data?.target) || 0;
  if (!amount) return store.remove('log', id);
  store.put('log', { id, itemId: item.id, day, slot: slot || '', amount, done: target ? amount >= target : amount > 0, at: new Date().toISOString() });
}

// ---------- Başka güne taşıma ----------
// move kaydı: { id, type: 'item'|'workout', ref, from (gün, ekstra için ''), to, slot }
// Taşınıp gelen tekrarın slot anahtarı "08:30@2026-12-17" biçimindedir; böylece hedef gündeki
// kendi tekrarıyla çakışmaz, kaydı ayrı tutulur.
export const moves = (type) => store.all('move').filter((m) => !type || m.type === type);
export const slotTime = (slot) => String(slot || '').split('@')[0];
export const dayDiff = (a, b) => Math.round((parseDay(a) - parseDay(b)) / 864e5);

export function occurrences(item, day) {
  if (item.active === false) return [];
  const mv = moves('item').filter((m) => m.ref === item.id);
  const out = [];
  if (isScheduled(item, day)) for (const slot of slotsOf(item)) if (!mv.some((m) => m.from === day && m.slot === slot)) out.push(slot);
  for (const m of mv) if (m.to === day) out.push(`${m.slot}@${m.from}`);
  return out;
}

// Bir tekrarı başka güne taşı. Zaten taşınmış bir tekrarsa kaydı güncellenir; asıl gününe dönerse kayıt silinir.
export function moveOccurrence(type, ref, day, slot, to) {
  let m;
  if (type === 'item' && String(slot).includes('@')) {
    const [base, from] = String(slot).split('@');
    m = moves('item').find((x) => x.ref === ref && x.from === from && x.slot === base && x.to === day);
  } else if (type === 'workout') {
    m = moves('workout').find((x) => x.ref === ref && x.to === day);
  }
  if (m) {
    if (m.from && to === m.from) return store.remove('move', m.id);
    return store.put('move', { ...m, to });
  }
  const base = type === 'item' ? slot || '' : '';
  store.put('move', { id: `${type}|${ref}|${day}|${base}`, type, ref, from: day, to, slot: base });
}
export function addExtraWorkout(workoutId, day) {
  const id = `workout|${workoutId}|extra|${day}`;
  store.put('move', { id, type: 'workout', ref: workoutId, from: '', to: day, slot: day });
}
export function removeMove(id) { store.remove('move', id); }

// Kuvvet antrenmanları arka arkaya gelirse uyarı
export const isStrength = (w) => (w?.kind || 'strength') === 'strength';
export function strengthNeighbours(day, excludeRef) {
  return [-1, 1].some((n) => workoutsForDay(addDays(day, n)).some((w) => w.id !== excludeRef && isStrength(w)));
}

// ---------- Program: hafta sayısı, başlangıç, haftalık hedef ----------
export function program() { return store.profile().program || null; }
export function programWeek(day = dayKey()) {
  const p = program();
  if (!p?.start) return null;
  const n = Math.floor(dayDiff(day, p.start) / 7) + 1;
  return n < 1 ? null : n;
}
// "8,8,10,10,12" gibi haftalık hedef listesinden o haftanın hedefi
export function weekTarget(e, week) {
  if (!e?.prog || !week) return null;
  const arr = String(e.prog).split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
  return arr.length ? arr[Math.min(week, arr.length) - 1] : null;
}
export function programs() { return store.all('program').sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || '')); }

// ---------- Antrenman programı ----------
export function workouts() {
  return store.all('workout').sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || (a.name || '').localeCompare(b.name || ''));
}
// Programın çift haftalarında (2, 4, 6…) daysEven varsa o günler geçerli; aynı kural supabase/functions/reminders içinde de var
export function workoutDays(w, day = dayKey()) {
  const n = w?.daysEven?.length ? programWeek(day) : null;
  return (n && n % 2 === 0 ? w.daysEven : w?.days) || [];
}
export function workoutsForDay(day) {
  const mv = moves('workout');
  const base = workouts().filter((w) => w.active !== false && workoutDays(w, day).includes(weekday(day)) && created(w) <= day && !mv.some((m) => m.ref === w.id && m.from === day));
  const moved = mv.filter((m) => m.to === day).map((m) => { const w = store.get('workout', m.ref); return w && w.active !== false ? { ...w, _move: m } : null; }).filter(Boolean);
  return [...base, ...moved];
}

// Haftalık devamlılık: planlı tekrarlar ve yapılanlar (pazartesiden başlayan hafta)
export function weekAdherence(monday) {
  let planned = 0, done = 0, minutes = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    const ss = sessionsOn(d);
    for (const w of workoutsForDay(d)) { planned++; if (ss.some((s) => s.workoutId === w.id)) done++; }
    for (const s of ss) if (s.end && s.start) minutes += (new Date(s.end) - new Date(s.start)) / 60000;
  }
  return { planned, done, minutes: Math.round(minutes), sessions: [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + sessionsOn(addDays(monday, i)).length, 0) };
}
export function sessions() {
  return store.all('session').sort((a, b) => (b.start || '').localeCompare(a.start || ''));
}
export function sessionsOn(day) {
  return sessions().filter((s) => s.day === day);
}
export function exercises() {
  return store.all('exercise').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));
}
export function exerciseName(id) {
  return store.get('exercise', id)?.name || '?';
}
export function findOrCreateExercise(name, extra = {}) {
  const n = name.trim();
  const ex = exercises().find((e) => e.name.toLocaleLowerCase('tr') === n.toLocaleLowerCase('tr'));
  if (ex) return ex;
  return store.put('exercise', { name: n, muscle: extra.muscle || '', type: extra.type || 'reps', ...(extra.video ? { video: extra.video } : {}), ...(extra.formNote || extra.note ? { note: extra.formNote || extra.note } : {}), createdAt: new Date().toISOString() });
}

// Bir hareketin son yapıldığı antrenmandaki setler
export function lastPerformance(exerciseId, beforeSessionId) {
  for (const s of sessions()) {
    if (s.id === beforeSessionId) continue;
    const e = s.entries?.find((x) => x.exerciseId === exerciseId);
    const sets = e?.sets?.filter((x) => x.done);
    if (sets?.length) return { day: s.day, sets };
  }
  return null;
}

// Hareket başına tarih sıralı en iyi değerler
export function exerciseHistory(exerciseId) {
  const out = [];
  for (const s of [...sessions()].reverse()) {
    const e = s.entries?.find((x) => x.exerciseId === exerciseId);
    const sets = e?.sets?.filter((x) => x.done) || [];
    if (!sets.length) continue;
    const best = Math.max(...sets.map((x) => Number(x.weight) || 0));
    const rm = Math.max(...sets.map((x) => e1rm(Number(x.weight) || 0, Number(x.reps) || 0)));
    const reps = Math.max(...sets.map((x) => Number(x.reps) || 0));
    const dur = Math.max(...sets.map((x) => Number(x.duration) || 0));
    const vol = sets.reduce((a, x) => a + (Number(x.weight) || 0) * (Number(x.reps) || 0), 0);
    out.push({ day: s.day, best, rm, reps, dur, vol, sessionId: s.id });
  }
  return out;
}

export function personalRecords() {
  const recs = [];
  for (const ex of exercises()) {
    const h = exerciseHistory(ex.id);
    if (!h.length) continue;
    const best = h.reduce((a, b) => (b.best > a.best ? b : a));
    const rm = h.reduce((a, b) => (b.rm > a.rm ? b : a));
    recs.push({ ex, best, rm, count: h.length });
  }
  return recs.sort((a, b) => b.rm.rm - a.rm.rm);
}

// Bir oturumda kırılan rekorlar (önceki tüm oturumlara göre)
export function sessionPRs(session) {
  const prs = [];
  for (const e of session.entries || []) {
    const sets = e.sets?.filter((x) => x.done && Number(x.weight) > 0) || [];
    if (!sets.length) continue;
    const prevBest = Math.max(
      0,
      ...sessions()
        .filter((s) => s.id !== session.id && (s.start || '') < (session.start || ''))
        .flatMap((s) => s.entries?.filter((x) => x.exerciseId === e.exerciseId).flatMap((x) => x.sets?.filter((y) => y.done) || []) || [])
        .map((x) => Number(x.weight) || 0)
    );
    const best = Math.max(...sets.map((x) => Number(x.weight) || 0));
    if (prevBest > 0 && best > prevBest) prs.push({ name: e.name, value: best, prev: prevBest });
  }
  return prs;
}

export function sessionStats(session) {
  let sets = 0, volume = 0;
  for (const e of session.entries || []) {
    for (const s of e.sets || []) {
      if (!s.done) continue;
      sets++;
      volume += (Number(s.weight) || 0) * (Number(s.reps) || 0);
    }
  }
  const dur = session.end && session.start ? (new Date(session.end) - new Date(session.start)) / 1000 : 0;
  return { sets, volume: Math.round(volume), dur };
}

// ---------- Günlük tamamlanma ----------
export function dayUnits(day) {
  const units = [];
  for (const item of items()) {
    for (const slot of occurrences(item, day)) {
      const log = getLog(item.id, day, slot);
      units.push({ section: item.section, done: !!log?.done });
    }
  }
  const doneSessions = sessionsOn(day);
  for (const w of workoutsForDay(day)) {
    units.push({ section: 'workout', done: doneSessions.some((s) => s.workoutId === w.id) });
  }
  return units;
}
export function dayRatio(day, section) {
  const u = dayUnits(day).filter((x) => !section || x.section === section);
  if (!u.length) return null;
  return u.filter((x) => x.done).length / u.length;
}

// Seri: bugünden geriye, planlı her şeyin yapıldığı ardışık gün sayısı (bugün bitmediyse dünden say)
export function streak(section) {
  let day = dayKey();
  let n = 0;
  const r0 = dayRatio(day, section);
  if (r0 !== 1) day = addDays(day, -1);
  for (let i = 0; i < 400; i++) {
    const r = dayRatio(day, section);
    if (r === null) {
      day = addDays(day, -1);
      if (section === 'workout') continue; // antrenmansız günler seriyi bozmaz
      if (n === 0 && i > 7) break;
      continue;
    }
    if (r < 1) break;
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function skillWeekTotal(item, endDay = dayKey()) {
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += getLog(item.id, addDays(endDay, -i), '')?.amount || 0;
  return sum;
}

export const allSections = () => { const k = sectionKeys(); return [k[0], 'workout', ...k.slice(1)]; };

// ---------- Ölçüler ----------
export const MEASURES = ['weight', 'bodyFat', 'waist', 'hip', 'chest', 'arm', 'thigh', 'neck'];
export function measurements() {
  return store.all('measurement').sort((a, b) => (a.day || '').localeCompare(b.day || ''));
}

// Haftanın pazartesisi
export const mondayOf = (day) => addDays(day, -((weekday(day) + 6) % 7));

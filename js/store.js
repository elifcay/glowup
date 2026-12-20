// Veri katmanı: tüm kayıtlar cihazda (localStorage) tutulur.
// Supabase bağlıysa remote adaptörü değişiklikleri buluta yollar ve buluttan çeker.
// Koleksiyonlar (kind): item, log, exercise, workout, session, measurement, profile
import { uid } from './util.js';

const listeners = new Set();
let ns = 'local';
let db = { records: {}, dirty: {}, lastPull: null };
let remote = null; // { push(records[]), pull(since) -> records[] }

const key = () => `glowup:data:${ns}`;

function load() {
  try {
    db = JSON.parse(localStorage.getItem(key())) || { records: {}, dirty: {}, lastPull: null };
  } catch {
    db = { records: {}, dirty: {}, lastPull: null };
  }
  db.records ||= {};
  db.dirty ||= {};
}
function persist() {
  try {
    localStorage.setItem(key(), JSON.stringify(db));
  } catch (e) {
    console.error('Kaydedilemedi', e);
  }
}
function emit(kind) {
  listeners.forEach((fn) => fn(kind));
}

export function openNamespace(name) {
  ns = name || 'local';
  load();
}
export function namespace() {
  return ns;
}
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function bucket(kind) {
  return (db.records[kind] ||= {});
}

export function all(kind) {
  return Object.values(bucket(kind)).filter((r) => !r.deleted);
}
export function get(kind, id) {
  const r = bucket(kind)[id];
  return r && !r.deleted ? r : null;
}

export function put(kind, rec, { silent = false } = {}) {
  const now = new Date().toISOString();
  const r = { ...rec, id: rec.id || uid(), createdAt: rec.createdAt || now, updatedAt: now };
  delete r.deleted;
  bucket(kind)[r.id] = r;
  db.dirty[`${kind}|${r.id}`] = true;
  persist();
  if (!silent) emit(kind);
  scheduleSync();
  return r;
}

export function remove(kind, id) {
  const r = bucket(kind)[id];
  if (!r) return;
  bucket(kind)[id] = { id, deleted: true, updatedAt: new Date().toISOString() };
  db.dirty[`${kind}|${id}`] = true;
  persist();
  emit(kind);
  scheduleSync();
}

export function removeMany(kind, ids) {
  const now = new Date().toISOString();
  for (const id of ids) {
    if (!bucket(kind)[id]) continue;
    bucket(kind)[id] = { id, deleted: true, updatedAt: now };
    db.dirty[`${kind}|${id}`] = true;
  }
  persist();
  emit(kind);
  scheduleSync();
}

export function putMany(kind, recs) {
  recs.forEach((r) => put(kind, r, { silent: true }));
  emit(kind);
}

// Profil tekil kayıttır
export function profile() {
  return get('profile', 'me') || { id: 'me' };
}
export function saveProfile(patch) {
  return put('profile', { ...profile(), ...patch, id: 'me' });
}

export function exportAll() {
  const out = {};
  for (const [kind, recs] of Object.entries(db.records)) {
    out[kind] = Object.values(recs).filter((r) => !r.deleted);
  }
  return out;
}

export function wipe() {
  db = { records: {}, dirty: {}, lastPull: null };
  persist();
  emit('*');
}

// ---------- Bulut eşitleme ----------
let syncTimer = null;
let syncing = false;
export function setRemote(adapter) {
  remote = adapter;
}
function scheduleSync() {
  if (!remote) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 800);
}

let again = false; // eşitleme sürerken gelen değişiklik: bitince bir tur daha
export async function sync() {
  if (!remote) return;
  if (syncing) { again = true; return; }
  syncing = true;
  try {
    // 1) Çek: önce buluttaki yenilikler, böylece eski bir cihaz yeni kaydın üstüne yazmaz
    const since = db.lastPull;
    const rows = await remote.pull(since);
    const kinds = new Set();
    let cursor = since;
    for (const row of rows) {
      if (!cursor || row.updated_at > cursor) cursor = row.updated_at;
      const local = bucket(row.kind)[row.id];
      const dk = `${row.kind}|${row.id}`;
      if (db.dirty[dk] && !(local?.updatedAt && row.data?.updatedAt > local.updatedAt)) continue; // yereldeki değişiklik henüz gitmedi
      if (local && local.updatedAt && row.data?.updatedAt && local.updatedAt > row.data.updatedAt) continue;
      bucket(row.kind)[row.id] = row.data;
      delete db.dirty[dk];
      kinds.add(row.kind);
    }
    db.lastPull = cursor;
    persist();
    if (kinds.size) emit('*');
    // 2) Gönder. Anahtar "tür|kimlik"; kimliğin içinde de | olabilir (kimlik|gün|saat), sadece ilkinden bölünür
    const batch = Object.keys(db.dirty).map((k) => {
      const at = k.indexOf('|'), kind = k.slice(0, at), id = k.slice(at + 1);
      return { k, kind, id, data: bucket(kind)[id] };
    });
    for (const b of batch) if (!b.data) delete db.dirty[b.k]; // kaydı olmayan anahtar bütün gönderimi durdurmasın
    const full = batch.filter((b) => b.data);
    for (let i = 0; i < full.length; i += 200) {
      const part = full.slice(i, i + 200);
      await remote.push(part);
      for (const b of part) if (bucket(b.kind)[b.id] === b.data) delete db.dirty[b.k]; // gönderilirken değişen kayıt sırada kalır
      persist();
    }
  } catch (e) {
    console.warn('Eşitleme hatası', e);
  } finally {
    syncing = false;
    if (again) { again = false; scheduleSync(); }
  }
}

// ---------- Devam eden antrenman (sadece cihazda) ----------
const activeKey = () => `glowup:active:${ns}`;
export function getActive() {
  try {
    return JSON.parse(localStorage.getItem(activeKey()));
  } catch {
    return null;
  }
}
export function setActive(s) {
  try {
    if (s) localStorage.setItem(activeKey(), JSON.stringify(s));
    else localStorage.removeItem(activeKey());
  } catch {}
}

// Excel / CSV şablonunu GlowUp içe aktarma nesnesine çevirir.
// Sayfalar: Rutinler, Antrenmanlar, Program (TR ya da EN başlıklar kabul edilir).

let xlsxReady = null;
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  xlsxReady ||= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'vendor/xlsx.mini.min.js';
    s.onload = () => ok(window.XLSX);
    s.onerror = () => { xlsxReady = null; fail(new Error('xlsx')); };
    document.head.appendChild(s);
  });
  return xlsxReady;
}

const norm = (s) => String(s ?? '').trim().toLocaleLowerCase('tr').replace(/[()*:]/g, '').replace(/\s+/g, ' ');
// Sütun adları: alan -> kabul edilen başlıklar
const COLS = {
  section: ['bölüm', 'bolum', 'section'],
  title: ['başlık', 'baslik', 'rutin', 'title', 'routine', 'ad', 'isim', 'name'],
  days: ['günler', 'gunler', 'gün', 'days', 'day'],
  times: ['saatler', 'saat', 'times', 'time'],
  step: ['adım', 'adim', 'hareket / adım', 'step', 'adım / hareket'],
  detail: ['süre / not', 'süre/not', 'detay', 'detail', 'duration / note', 'süre', 'not ', 'duration'],
  dose: ['doz', 'dose'],
  usage: ['kullanım', 'kullanim', 'usage', 'nasıl', 'how'],
  target: ['hedef', 'target', 'günlük hedef', 'daily target'],
  unit: ['birim', 'unit'],
  remindBefore: ['hatırlatma dk önce', 'hatırlatma', 'hatırlatıcı', 'reminder', 'remind', 'reminder min before'],
  notes: ['notlar', 'notes', 'açıklama', 'description'],
  workout: ['antrenman', 'workout', 'gün adı'],
  kind: ['tür', 'tur', 'type', 'kind'],
  exercise: ['hareket', 'exercise', 'egzersiz', 'egzersiz videoyu izlemek için üzerine tıklayın'],
  muscle: ['kas', 'kas grubu', 'kategori', 'muscle', 'muscle group', 'category'],
  sets: ['set', 'sets', 'set sayısı'],
  reps: ['tekrar', 'tekrar sayısı', 'reps', 'rep'],
  weight: ['ağırlık', 'agirlik', 'ağırlık kg', 'weight', 'weight kg', 'kg'],
  duration: ['süre sn', 'süre', 'sure', 'duration', 'duration s', 'sn'],
  rest: ['dinlenme', 'dinlenme sn', 'dinlenme süresi', 'set arası dinlenme', 'rest', 'rest s'],
  rir: ['rir', 'efor', 'efor derecesi', 'tükenişe yakınlık', 'effort'],
  warmupSets: ['ısınma seti', 'isinma seti', 'ısınma setleri', 'warm-up sets', 'warmup sets'],
  prog: ['haftalık hedef', 'haftalik hedef', 'weekly targets', 'weekly', 'progression'],
  video: ['video', 'video linki', 'video link', 'link'],
  note: ['not', 'note', 'ipucu', 'tip'],
  pname: ['program adı', 'program', 'program name'],
  weeks: ['hafta', 'hafta sayısı', 'weeks'],
  start: ['başlangıç', 'baslangic', 'start', 'başlangıç tarihi', 'start date'],
};

function rowsOf(XLSX, sheet) {
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
  // Başlık satırını bul: en az iki tanınan sütun içeren ilk satır
  let hi = raw.findIndex((r) => r.filter((c) => Object.values(COLS).some((al) => al.includes(norm(c)))).length >= 2);
  if (hi < 0) return [];
  const head = raw[hi].map(norm);
  const map = {};
  for (const [field, al] of Object.entries(COLS)) {
    const i = head.findIndex((h) => al.includes(h));
    if (i >= 0 && !Object.values(map).includes(i)) map[field] = i;
  }
  return raw.slice(hi + 1)
    .map((r) => Object.fromEntries(Object.entries(map).map(([f, i]) => [f, r[i]])))
    .filter((o) => Object.values(o).some((v) => String(v ?? '').trim() !== ''));
}

const str = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').trim());
const list = (v) => str(v).split(/[,;/\n]+/).map((x) => x.trim()).filter(Boolean);
const timeStr = (v) => {
  if (typeof v === 'number' && v < 1) { const m = Math.round(v * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  return str(v);
};
const timesOf = (v) => (typeof v === 'number' ? [timeStr(v)] : list(v).map((x) => x.replace('.', ':')));
const daysOf = (v) => { const s = norm(v); if (!s || /her ?gün|hergün|every ?day|daily|all/.test(s)) return 'all'; return list(v); };
const numOr = (v) => (str(v) === '' ? undefined : Number(String(v).replace(',', '.')) || str(v));
const secOf = (v) => {
  const s = str(v).toLowerCase();
  if (!s) return undefined;
  const m = s.match(/([\d.,]+)\s*(dk|min|m\b)/);
  return m ? Math.round(parseFloat(m[1].replace(',', '.')) * 60) : Number(s.replace(/[^\d.]/g, '')) || undefined;
};
// Hatırlatma sütunu: "yok" -> kapalı, "30" ya da "30 dk önce" -> 30 dk önce
const remindOf = (v) => (/yok|hayır|no|off|kapalı/i.test(str(v)) ? { remind: false } : { remind: true, remindBefore: Number(str(v).replace(/[^\d]/g, '')) || 0 });
const WARM = /^(ısınma|isinma|warm[- ]?up)\b[:\s-]*/i;
const COOL = /^(soğuma|soguma|cool[- ]?down|esneme)\b[:\s-]*/i;

function sheetByName(wb, names) {
  const n = wb.SheetNames.find((s) => names.some((x) => norm(s).startsWith(x)));
  return n ? wb.Sheets[n] : null;
}

export async function parseWorkbook(buf) {
  const XLSX = await loadXlsx();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const out = { glowup: 1, items: [], workouts: [] };

  const rs = sheetByName(wb, ['rutin', 'routine']) || (wb.SheetNames.length === 1 ? wb.Sheets[wb.SheetNames[0]] : null);
  const items = new Map();
  let lastSec = '', lastTitle = '';
  for (const r of rs ? rowsOf(XLSX, rs) : []) {
    const sec = str(r.section) || lastSec;
    const title = str(r.title) || lastTitle;
    if (!sec || !title || r.exercise !== undefined && !r.section) continue;
    lastSec = sec; lastTitle = title;
    const key = `${norm(sec)}|${norm(title)}`;
    let it = items.get(key);
    if (!it) { it = { section: sec, title, days: 'all', times: [], notes: '', data: { rows: [] } }; items.set(key, it); }
    if (str(r.days)) it.days = daysOf(r.days);
    if (str(r.times)) it.times = timesOf(r.times);
    if (str(r.remindBefore)) Object.assign(it, remindOf(r.remindBefore));
    if (str(r.notes)) it.notes = [it.notes, str(r.notes)].filter(Boolean).join('\n');
    if (str(r.dose)) it.data.dose = str(r.dose);
    if (str(r.usage)) it.data.usage = str(r.usage);
    if (str(r.target)) it.data.target = numOr(r.target);
    if (str(r.unit)) it.data.unit = str(r.unit);
    if (str(r.step)) {
      const d = str(r.detail);
      const face = /yüz|yuz|face/.test(norm(sec));
      it.data.rows.push(face ? { name: str(r.step), duration: d } : { name: str(r.step), note: d });
    }
  }
  out.items = [...items.values()].map((i) => { if (!i.data.rows.length) delete i.data.rows; if (!i.times.length) delete i.times; return i; });

  const ws = sheetByName(wb, ['antrenman', 'workout']);
  const wos = new Map();
  let lastW = '';
  for (const r of ws ? rowsOf(XLSX, ws) : []) {
    const name = str(r.workout) || lastW;
    if (!name) continue;
    lastW = name;
    let w = wos.get(norm(name));
    if (!w) { w = { name, days: [], time: '', kind: 'strength', exercises: [] }; wos.set(norm(name), w); }
    if (str(r.days)) w.days = daysOf(r.days);
    if (str(r.times)) w.time = timesOf(r.times)[0] || '';
    if (str(r.kind)) w.kind = str(r.kind);
    if (str(r.remindBefore)) Object.assign(w, remindOf(r.remindBefore));
    const ex = str(r.exercise);
    if (!ex) continue;
    const dur = secOf(r.duration);
    if (WARM.test(ex)) { w.warmup = { name: ex.replace(WARM, '') || ex, sec: dur || 300 }; continue; }
    if (COOL.test(ex)) { w.cooldown = { name: ex.replace(COOL, '') || ex, sec: dur || 240 }; continue; }
    const reps = str(r.reps).replace(/\s*(tekrar|reps?)\s*$/i, '');
    const rs = str(r.rest).match(/(\d+)\s*(?:[-–]\s*(\d+))?/);
    const e = { name: ex, sets: Number(String(r.sets).match(/\d+/)?.[0]) || 3, rest: rs ? Number(rs[1]) : 90 };
    if (rs?.[2]) e.restMax = Number(rs[2]);
    if (str(r.rir)) e.rir = str(r.rir).match(/\d/)?.[0] ?? '';
    if (str(r.warmupSets)) e.warmupSets = str(r.warmupSets);
    if (str(r.muscle)) e.muscle = str(r.muscle);
    if (!reps && dur) { e.type = 'time'; e.duration = dur; } else e.reps = reps || '10';
    if (str(r.weight)) e.weight = numOr(r.weight);
    if (str(r.prog)) e.prog = str(r.prog);
    if (str(r.video)) e.video = str(r.video);
    if (str(r.note)) e.note = str(r.note);
    w.exercises.push(e);
  }
  out.workouts = [...wos.values()];

  const ps = sheetByName(wb, ['program']);
  const pr = ps ? rowsOf(XLSX, ps)[0] : null;
  if (pr && (str(pr.pname) || str(pr.weeks))) out.program = { name: str(pr.pname), weeks: Number(pr.weeks) || 8, ...(str(pr.start) ? { start: str(pr.start) } : {}) };
  return out;
}

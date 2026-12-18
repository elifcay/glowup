// Örnek veriler: uygulamayı denemek için
import * as store from './store.js';
import * as M from './model.js';
import * as importer from './importer.js';
import { getLang } from './i18n.js';
import { dayKey, addDays, uid, weekday, round1 } from './util.js';

export function sampleData(lang = getLang()) {
  const tr = lang === 'tr';
  const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  const L = (a, b) => (tr ? a : b);
  return {
    glowup: 1,
    items: [
      // Yüz yogası: haftada 3 gün, 20 dk, 21:00 (hatırlatma 20:30)
      { section: 'face_yoga', title: L('Yüz yogası', 'Face yoga'), days: [2, 4, 5], times: ['21:00'], remindBefore: 30,
        notes: L('Temiz yüzle, birkaç damla yüz yağıyla. Hareketler yavaş, nefes burundan.', 'On a clean face with a little facial oil. Slow moves, breathe through the nose.'),
        data: { video: 'https://www.youtube.com/watch?v=ANNkbALrUmE', rows: [
          { name: L('Isınma: yüze hafif tapping', 'Warm-up: light face tapping'), duration: L('2 dk', '2 min') },
          { name: L('Alın düzleştirme', 'Forehead smoother'), duration: L('3 dk', '3 min') },
          { name: L('Göz çevresi daireleri', 'Eye circles'), duration: L('3 dk', '3 min') },
          { name: L('Elmacık kemiği kaldırma', 'Cheekbone lift'), duration: L('3 dk', '3 min') },
          { name: L('Çene hattı germe', 'Jawline lift'), duration: L('3 dk', '3 min') },
          { name: L('Boyun germe', 'Neck stretch'), duration: L('3 dk', '3 min') },
          { name: L('Rahatlatıcı yüz masajı', 'Relaxing face massage'), duration: L('3 dk', '3 min') },
        ] } },
      // Cilt bakımı: her gün sabah ve akşam, hatırlatıcı yok
      { section: 'skincare', title: L('Sabah cilt bakımı', 'Morning skincare'), days: 'all', times: ['08:00'], remind: false,
        data: { rows: [{ name: L('Temizleyici', 'Cleanser') }, { name: L('Nemlendirici', 'Moisturizer') }, { name: L('Güneş kremi', 'Sunscreen'), note: 'SPF 50' }] } },
      { section: 'skincare', title: L('Akşam cilt bakımı', 'Evening skincare'), days: 'all', times: ['22:00'], remind: false,
        data: { rows: [{ name: L('Temizleyici', 'Cleanser') }, { name: L('Nemlendirici', 'Moisturizer') }] } },
      // Takviyeler
      { section: 'supplement', title: L('D vitamini', 'Vitamin D'), days: 'all', times: ['07:30'], data: { dose: '1000 IU', usage: L('Sabah, kahvaltıyla', 'Morning, with breakfast') } },
      { section: 'supplement', title: L('Magnezyum', 'Magnesium'), days: 'all', times: ['21:30'], data: { dose: '200 mg', usage: L('Akşam, yatmadan önce', 'Evening, before bed') } },
      // Yeni beceri
      { section: 'skill', title: L('Kitap okuma', 'Reading'), days: 'all', times: ['22:15'], data: { target: 20, unit: L('sayfa', 'pages') } },
    ],
    workouts: [
      // Haftada 3 gün tempolu yürüyüş, 45 dk
      { name: L('Tempolu yürüyüş', 'Brisk walk'), days: [1, 3, 5], time: '18:30', kind: 'cardio',
        exercises: [
        { name: L('Tempolu yürüyüş', 'Brisk walk'), muscle: L('Kardiyo', 'Cardio'), type: 'time', sets: 1, duration: 2700, rest: 0, note: L('Konuşabileceğin ama şarkı söyleyemeyeceğin tempo.', 'A pace where you can talk but not sing.') },
      ] },
      // Haftada 2 gün mobilite, 30 dk, videolu
      { name: L('Mobilite', 'Mobility'), days: [6, 0], time: '10:00', kind: 'mobility',
        notes: L('30 dakikalık videoyu takip et.', 'Follow the 30-minute video.'),
        exercises: [
        { name: L('Mobilite videosu', 'Mobility follow-along'), muscle: L('Tüm vücut', 'Full body'), type: 'time', sets: 1, duration: 1800, rest: 0, video: 'https://www.youtube.com/watch?v=ovUtlbbKb_4', note: L('Videoyu aç, birlikte yap.', 'Open the video and follow along.') },
      ] },
    ],
  };
}

// Sadece planı ekler: geçmiş kayıt, ölçü ya da hedef üretmez. Aynı isimli olanlara dokunmaz.
// Eklenen rutin + antrenman sayısını döndürür.
export function addSamplePlan() {
  const parsed = importer.parse(sampleData());
  parsed.items = parsed.items.filter((i) => !importer.findItem(i));
  parsed.workouts = parsed.workouts.filter((w) => !importer.findWorkout(w));
  const n = parsed.items.length + parsed.workouts.length;
  if (n) importer.apply(parsed, 'add');
  return n;
}

export function loadSample() {
  const past = new Date(Date.now() - 35 * 864e5).toISOString();
  const parsed = importer.parse(sampleData());
  importer.apply(parsed, 'add');
  // Geçmişe dönük oluşturulmuş gibi göster
  for (const kind of ['item', 'workout']) for (const r of store.all(kind)) if (!r.createdAt || r.createdAt > past) store.put(kind, { ...r, createdAt: past }, { silent: true });

  // Son 3 haftanın kayıtları (rastgele ama tekrarlanabilir)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const today = dayKey();
  for (let i = 35; i >= 1; i--) {
    const day = addDays(today, -i);
    for (const item of M.items()) {
      if (!M.isScheduled(item, day)) continue;
      if (item.section === 'skill') {
        const tgt = Number(item.data.target) || 10;
        const amt = Math.round(tgt * (0.5 + rnd() * 0.8));
        if (rnd() > 0.15) store.put('log', { id: M.logId(item.id, day, ''), itemId: item.id, day, slot: '', amount: amt, done: amt >= tgt }, { silent: true });
      } else {
        for (const slot of M.slotsOf(item)) if (rnd() > 0.2) store.put('log', { id: M.logId(item.id, day, slot), itemId: item.id, day, slot, done: true, amount: 1 }, { silent: true });
      }
    }
    for (const w of M.workoutsForDay(day)) {
      if (rnd() < 0.15) continue;
      const prog = (35 - i) / 35;
      const start = new Date(`${day}T${w.time || '18:00'}:05`);
      const entries = w.exercises.map((e) => ({
        exerciseId: e.exerciseId, name: e.name, type: e.type,
        sets: Array.from({ length: e.sets }, () => e.type === 'time'
          ? { duration: Math.round((e.duration || 45) + prog * 15), done: true }
          : { weight: Math.round(((e.weight || 10) * (0.9 + prog * 0.15)) / 2.5) * 2.5 || 1, reps: Number(String(e.reps).match(/\d+/)?.[0] || 8) + (rnd() > 0.5 ? 1 : 0), done: true }),
      }));
      // Bazen kısa kesilmiş seanslar: son hareketin setleri atlanmış
      if (rnd() < 0.18 && entries.length > 2) entries.at(-1).sets.forEach((x) => { x.done = false; x.skipped = true; });
      const tot = entries.reduce((a, e) => a + e.sets.length, 0);
      const dn = entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
      store.put('session', { id: uid(), workoutId: w.id, name: w.name, day, kind: w.kind || 'strength', type: dn === tot ? 'full' : dn / tot >= 0.5 ? 'partial' : 'short', start: start.toISOString(), end: new Date(start.getTime() + (w.kind === "mobility" ? 29 + rnd() * 4 : w.kind === "cardio" ? 44 + rnd() * 5 : 55 + rnd() * 25) * 60000).toISOString(), entries, rpe: 6 + Math.round(rnd() * 3) }, { silent: true });
    }
    if (weekday(day) === 1) {
      const k = (35 - i) / 7;
      store.put('measurement', { day, weight: round1(72.4 - k * 0.6 + rnd() * 0.3), waist: round1(81 - k * 0.7), bodyFat: round1(24 - k * 0.4) }, { silent: true });
    }
  }
  store.saveProfile({ tracked: ['weight', 'waist', 'bodyFat'], goals: { weight: 68, waist: 76 }, height: 168 });
}

// Dil değişince örnek planın değiştirilmemiş metinlerini yeni dile çevirir.
// Kullanıcının kendi yazdığı metinlere dokunmaz: sadece örnekteki metinle birebir aynı olanlar değişir.
export function relocalizeSample(from, to) {
  if (!from || !to || from === to) return;
  const map = new Map();
  const walk = (a, b) => {
    if (typeof a === 'string' && typeof b === 'string') { if (a !== b && !map.has(a)) map.set(a, b); return; }
    if (a && b && typeof a === 'object') for (const k of Object.keys(a)) walk(a[k], b[k]);
  };
  walk(sampleData(from), sampleData(to));
  if (!map.size) return;
  const swap = (v) => {
    if (typeof v === 'string') return map.has(v) ? map.get(v) : v;
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' || k === 'exerciseId' ? x : swap(x)]));
    return v;
  };
  for (const kind of ['item', 'workout', 'exercise']) {
    for (const r of store.all(kind)) {
      const n = swap(r);
      if (JSON.stringify(n) !== JSON.stringify(r)) store.put(kind, n, { silent: true });
    }
  }
}

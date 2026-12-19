// GlowUp hatırlatıcı fonksiyonu (Supabase Edge Function, adı: reminders)
// - GET            → bildirim aboneliği için herkese açık VAPID anahtarını döner
// - POST {action:'test', endpoint} → o cihaza test bildirimi yollar
// - POST {action:'login', username, password} → kullanıcı adıyla giriş (e-posta sunucuda bulunur, dışarı verilmez)
// - POST {action:'social'} → yeni arkadaşlık isteği, kabul, gelen rutin ve ifade bildirimlerini hemen gönderir
// - POST {}        → (5 dakikada bir zamanlayıcı çağırır) saati gelen hatırlatmaları gönderir
// VAPID anahtarları ilk çalışmada otomatik üretilip app_secrets tablosunda saklanır.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

// Yeni projelerde anahtarlar SUPABASE_SECRET_KEYS / SUPABASE_PUBLISHABLE_KEYS içinde; eski projelerde legacy değişkenler
const keyOf = (dict: string, legacy: string) => {
  try { const d = JSON.parse(Deno.env.get(dict) || '{}'); if (d.default) return d.default as string; } catch { /* yok */ }
  return Deno.env.get(legacy) || '';
};
const SECRET_KEY = keyOf('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const PUBLIC_KEY = keyOf('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const sb = createClient(Deno.env.get('SUPABASE_URL')!, SECRET_KEY, {
  auth: { persistSession: false },
});

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const WINDOW_MIN = 10; // zamanlayıcı 5 dk'da bir; 10 dk pencere kaçırmayı önler

async function vapidKeys() {
  const { data } = await sb.from('app_secrets').select('key,value').in('key', ['vapid_public', 'vapid_private']);
  const m = Object.fromEntries((data || []).map((r: any) => [r.key, r.value]));
  if (m.vapid_public && m.vapid_private) return { publicKey: m.vapid_public, privateKey: m.vapid_private };
  const k = webpush.generateVAPIDKeys();
  await sb.from('app_secrets').upsert([
    { key: 'vapid_public', value: k.publicKey },
    { key: 'vapid_private', value: k.privateKey },
  ]);
  // Aynı anda iki çağrı üretmiş olabilir: kayıtlı olanı oku
  const again = await sb.from('app_secrets').select('key,value').in('key', ['vapid_public', 'vapid_private']);
  const m2 = Object.fromEntries((again.data || []).map((r: any) => [r.key, r.value]));
  return { publicKey: m2.vapid_public, privateKey: m2.vapid_private };
}

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string };

async function send(sub: Sub, payload: Record<string, unknown>) {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 3600, urgency: 'high' },
    );
    return true;
  } catch (e: any) {
    if (e?.statusCode === 404 || e?.statusCode === 410) {
      await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    } else console.error('push error', e?.statusCode, e?.body || e?.message);
    return false;
  }
}

function localNow(tz: string) {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
      }).formatToParts(new Date()).map((p) => [p.type, p.value]),
    );
  } catch {
    return localNow('Europe/Istanbul');
  }
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { day: `${parts.year}-${parts.month}-${parts.day}`, weekday: wd, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
const toMin = (hm: string) => {
  const [h, m] = String(hm).split(':').map(Number);
  return h * 60 + m;
};

const TXT: Record<string, Record<string, string>> = {
  tr: { face_yoga: 'Yüz yogası zamanı', skincare: 'Cilt bakımı zamanı', supplement: 'Takviye zamanı', skill: 'Bugünkü hedef', workout: 'Antrenman günü', measure: 'Ölçüm zamanı', measureBody: 'Kilonu ve ölçülerini kaydet', test: 'Bildirimler çalışıyor ✨', goal: 'Hedef' },
  en: { face_yoga: 'Face yoga time', skincare: 'Skincare time', supplement: 'Supplement time', skill: 'Today\'s goal', workout: 'Workout day', measure: 'Measurement time', measureBody: 'Log your weight and measurements', test: 'Notifications are working ✨', goal: 'Goal' },
};
const ICON_EMOJI: Record<string, string> = { sparkle: '✨', heart: '💖', book: '📖', leaf: '🌿', drop: '💧', music: '🎵', sun: '☀️', moon: '🌙', flame: '🔥', coffee: '☕' };
const EMOJI: Record<string, string> = { face_yoga: '🧘‍♀️', skincare: '🧴', supplement: '💊', skill: '🎯', workout: '🏋️', measure: '⚖️' };

async function runReminders() {
  const { data: subs } = await sb.from('push_subscriptions').select('*');
  if (!subs?.length) return { users: 0, sent: 0 };
  const byUser = new Map<string, Sub[]>();
  for (const s of subs as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) || []), s]);
  const userIds = [...byUser.keys()];

  const { data: recs } = await sb.from('records').select('user_id,kind,id,data').in('user_id', userIds).in('kind', ['item', 'workout', 'profile', 'move', 'section']);
  const since = new Date(Date.now() - 2 * 864e5).toISOString();
  const { data: recent } = await sb.from('records').select('user_id,kind,id,data').in('user_id', userIds).in('kind', ['log', 'session']).gt('updated_at', since);

  let sent = 0;
  for (const uid of userIds) {
    const mine = (recs || []).filter((r: any) => r.user_id === uid && !r.data?.deleted);
    const profile = mine.find((r: any) => r.kind === 'profile')?.data || {};
    const lang = profile.lang === 'en' ? 'en' : 'tr';
    const T = TXT[lang];
    const now = localNow(profile.tz || 'Europe/Istanbul');
    const logs = new Map<string, any>();
    const sessions: any[] = [];
    for (const r of recent || []) {
      if (r.user_id !== uid || r.data?.deleted) continue;
      if (r.kind === 'log') logs.set(r.id, r.data);
      else sessions.push(r.data);
    }

    const due: { ref: string; slot: string; title: string; body: string; url: string }[] = [];
    const inWindow = (time: string, before = 0) => {
      if (!time) return false;
      const diff = now.minutes - ((toMin(time) - (Number(before) || 0) + 1440) % 1440);
      return diff >= 0 && diff < WINDOW_MIN;
    };
    const isDue = (days: number[] | undefined, time: string, createdAt?: string, before = 0) => {
      if (!time) return false;
      if (createdAt && createdAt.slice(0, 10) > now.day) return false;
      const d = days?.length ? days : [0, 1, 2, 3, 4, 5, 6];
      if (!d.includes(now.weekday)) return false;
      return inWindow(time, before);
    };
    // Başka güne taşınan tekrarlar: bugünden taşınanlar atlanır, bugüne gelenler eklenir
    const moves = mine.filter((r: any) => r.kind === 'move').map((r: any) => r.data);
    // Kullanıcının kendi bölümleri: bildirim başlığı bölüm adı + ikonuna uygun emoji
    const customSec = new Map(mine.filter((r: any) => r.kind === 'section').map((r: any) => [r.id, r.data]));
    const movedAway = (type: string, ref: string, slot: string) => moves.some((m: any) => m.type === type && m.ref === ref && m.from === now.day && (type === 'workout' || m.slot === slot));
    const movedIn = (type: string, ref: string) => moves.filter((m: any) => m.type === type && m.ref === ref && m.to === now.day);

    for (const r of mine) {
      const x = r.data;
      if (r.kind === 'item') {
        if (x.active === false || x.remind === false) continue;
        const occ: { time: string; slot: string }[] = [];
        for (const time of x.times || []) {
          const slot = x.section === 'skill' ? '' : time;
          if (isDue(x.days, time, x.createdAt, x.remindBefore) && !movedAway('item', x.id, slot)) occ.push({ time, slot });
        }
        for (const m of movedIn('item', x.id)) {
          const time = m.slot || (x.times || [])[0];
          if (inWindow(time, x.remindBefore)) occ.push({ time: `${time}@${m.from}`, slot: `${m.slot}@${m.from}` });
        }
        for (const { time, slot } of occ) {
          if (logs.get(`${x.id}|${now.day}|${slot}`)?.done) continue;
          let body = x.title;
          if (x.section === 'supplement') body = [x.title, x.data?.dose, x.data?.usage].filter(Boolean).join(' · ');
          else if (x.section === 'skill' && x.data?.target) body = `${x.title} · ${T.goal}: ${x.data.target} ${x.data.unit || ''}`;
          else if (x.data?.rows?.length) body = `${x.title}: ${x.data.rows.map((y: any) => y.name).filter(Boolean).slice(0, 4).join(', ')}`;
          const url = x.section === 'face_yoga' ? `./#/face/${x.id}` : `./#/today?focus=${x.id}`;
          const cs: any = customSec.get(x.section);
          const ed: any = profile.secEdits?.[x.section]; // hazır bölüme verilen ad ve ikon
          const em = ICON_EMOJI[ed?.icon] || EMOJI[x.section] || '✨';
          const title = cs ? `${ICON_EMOJI[cs.icon] || '✨'} ${cs.name}` : `${em} ${ed?.name || T[x.section] || 'GlowUp'}`;
          due.push({ ref: x.id, slot: time, title, body, url });
        }
      } else if (r.kind === 'workout') {
        if (x.active === false || x.remind === false) continue;
        // js/model.js workoutDays ile aynı kural: programın çift haftalarında daysEven geçerli
        const start = profile.program?.start;
        const week = x.daysEven?.length && start ? Math.floor(Math.round((Date.parse(now.day) - Date.parse(start)) / 864e5) / 7) + 1 : 0;
        const days = week > 0 && week % 2 === 0 ? x.daysEven : x.days;
        const dueToday = (isDue(days, x.time, x.createdAt, x.remindBefore) && !movedAway('workout', x.id, '')) || (movedIn('workout', x.id).length > 0 && inWindow(x.time, x.remindBefore));
        if (!dueToday) continue;
        if (sessions.some((s) => s.workoutId === x.id && s.day === now.day)) continue;
        const names = (x.exercises || []).map((e: any) => e.name).slice(0, 4).join(', ');
        due.push({ ref: x.id, slot: x.time, title: `${ICON_EMOJI[profile.secEdits?.workout?.icon] || EMOJI.workout} ${profile.secEdits?.workout?.name || T.workout}: ${x.name}`, body: names, url: `./#/workout/workouts?w=${x.id}` });
      }
    }
    const mr = profile.measureReminder;
    if (mr && isDue(mr.days, mr.time)) due.push({ ref: 'measure', slot: mr.time, title: `${EMOJI.measure} ${T.measure}`, body: T.measureBody, url: './#/body' });

    for (const d of due) {
      // Önce kaydet: kayıt yeni oluştuysa gönder (çift gönderimi önler)
      const { data: ins } = await sb
        .from('notification_log')
        .upsert({ user_id: uid, ref: d.ref, day: now.day, slot: d.slot }, { onConflict: 'user_id,ref,day,slot', ignoreDuplicates: true })
        .select();
      if (!ins?.length) continue;
      for (const s of byUser.get(uid)!) if (await send(s, { title: d.title, body: d.body, tag: `${d.ref}-${d.slot}`, url: d.url })) sent++;
    }
  }
  // Eski kayıtları temizle
  await sb.from('notification_log').delete().lt('day', new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10));
  return { users: userIds.length, sent };
}

// ---------- Arkadaş bildirimleri ----------
// Kime ne gideceği sadece veritabanından okunur; çağıranın gönderdiği hiçbir bilgi kullanılmaz.
// Her olay notification_log'a bir kez yazılır, bu yüzden uygulama ve zamanlayıcı aynı anda çağırsa da tek bildirim gider.
const RX: Record<string, string> = { clap: '👏', fire: '🔥', go: '💃', cheer: '💪', glow: '✨', crown: '👑' };
const STXT: Record<string, Record<string, string>> = {
  tr: { fr: '👋 Yeni arkadaşlık isteği', frB: '% seninle arkadaş olmak istiyor', fa: '🎉 Artık arkadaşsınız', faB: '% isteğini kabul etti', sh: '🎁 Sana bir rutin geldi', shB: '% sana rutin gönderdi. Bak, beğenirsen planına ekle', clap: '% seni alkışladı', fire: '%: “Alev alevsin!”', go: '%: “Go girl!”', cheer: '%: “Hadi, sen yaparsın!”', glow: '%: “Bugün parlıyorsun!”', crown: '%: “Bugün taç senin!”' },
  en: { fr: '👋 New friend request', frB: '% wants to be your friend', fa: '🎉 You are friends now', faB: '% accepted your request', sh: '🎁 You got a routine', shB: '% sent you a routine. Take a look and add it to your plan', clap: '% applauded you', fire: '%: “You are on fire!”', go: '%: “Go girl!”', cheer: '%: “Come on, you can do it!”', glow: '%: “You are glowing today!”', crown: '%: “The crown is yours today!”' },
};
// #social
async function runSocial() {
  const hour = new Date(Date.now() - 36e5).toISOString();
  const week = new Date(Date.now() - 6 * 864e5).toISOString();
  const [fr, sh, cl] = await Promise.all([
    sb.from('friendships').select('requester,addressee,accepted,created_at').gt('created_at', week),
    sb.from('routine_shares').select('id,sender,recipient,created_at').gt('created_at', hour),
    sb.from('friend_claps').select('sender,recipient,kind,created_at').eq('seen', false).gt('created_at', hour),
  ]);
  for (const q of [fr, sh, cl]) if (q.error) console.error('social', q.error.message); // tablo henüz kurulmamış olabilir
  const day = (at: string) => new Date(at).toISOString().slice(0, 10);
  const ev: { to: string; from: string; key: string; ref: string; day: string; slot: string }[] = [];
  const accepted = (fr.data || []).filter((f: any) => f.accepted);
  for (const f of (fr.data || []) as any[]) if (!f.accepted && f.created_at > hour) ev.push({ to: f.addressee, from: f.requester, key: 'fr', ref: `fr:${f.requester}`, day: day(f.created_at), slot: '' });
  // Kabul: sadece isteği daha önce kaydedilmiş olanlar (eski arkadaşlıklar için bildirim gitmez)
  if (accepted.length) {
    const { data: asked } = await sb.from('notification_log').select('user_id,ref,day').in('user_id', accepted.map((f: any) => f.addressee)).like('ref', 'fr:%');
    const seen = new Set((asked || []).map((r: any) => `${r.user_id}|${r.ref}|${r.day}`));
    for (const f of accepted as any[]) if (seen.has(`${f.addressee}|fr:${f.requester}|${day(f.created_at)}`)) ev.push({ to: f.requester, from: f.addressee, key: 'fa', ref: `fa:${f.addressee}`, day: day(f.created_at), slot: '' });
  }
  for (const s of (sh.data || []) as any[]) ev.push({ to: s.recipient, from: s.sender, key: 'sh', ref: `sh:${s.id}`, day: day(s.created_at), slot: '' });
  for (const c of (cl.data || []) as any[]) if (RX[c.kind]) ev.push({ to: c.recipient, from: c.sender, key: c.kind, ref: `cl:${c.sender}:${c.kind}`, day: day(c.created_at), slot: c.created_at });
  if (!ev.length) return 0;

  // Önce kaydet: sadece yeni yazılan satırlar için gönder
  const { data: ins } = await sb
    .from('notification_log')
    .upsert(ev.map((e) => ({ user_id: e.to, ref: e.ref, day: e.day, slot: e.slot })), { onConflict: 'user_id,ref,day,slot', ignoreDuplicates: true })
    .select('user_id,ref');
  const fresh = new Set((ins || []).map((r: any) => `${r.user_id}|${r.ref}`));
  const todo = ev.filter((e) => fresh.has(`${e.to}|${e.ref}`));
  if (!todo.length) return 0;

  const to = [...new Set(todo.map((e) => e.to))];
  const [subs, names, profs] = await Promise.all([
    sb.from('push_subscriptions').select('*').in('user_id', to),
    sb.from('usernames').select('user_id,username').in('user_id', [...new Set(todo.map((e) => e.from))]),
    sb.from('records').select('user_id,data').eq('kind', 'profile').eq('id', 'me').in('user_id', to),
  ]);
  const nameOf = new Map((names.data || []).map((r: any) => [r.user_id, String(r.username).slice(0, 40)]));
  const langOf = new Map((profs.data || []).map((r: any) => [r.user_id, r.data?.lang === 'en' ? 'en' : 'tr']));
  // Aynı kişiden aynı anda birkaç rutin gelirse tek bildirim
  const uniq = new Map(todo.map((e) => [`${e.to}|${e.from}|${e.key}`, e]));
  const jobs: Promise<boolean>[] = [];
  for (const e of uniq.values()) {
    const name = nameOf.get(e.from);
    if (!name) continue;
    const L = STXT[langOf.get(e.to) || 'tr'];
    const msg = RX[e.key] ? { title: `${RX[e.key]} GlowUp`, body: L[e.key] } : { title: L[e.key], body: L[e.key + 'B'] };
    for (const s of (subs.data || []) as Sub[]) if (s.user_id === e.to) jobs.push(send(s, { title: msg.title, body: msg.body.replace('%', () => name), tag: `${e.key}-${e.from}`, url: './#/friends' }));
  }
  return (await Promise.all(jobs)).filter(Boolean).length;
}
// #/social

// Kullanıcı adı + şifre → oturum. Bilinmeyen ad ile yanlış şifre aynı hatayı verir.
// Şifre kontrolü, uygulamanın kendi gönderdiği publishable/anon anahtarla Supabase Auth'a yapılır.
async function login(username: string, password: string, apikey: string) {
  const u = username.trim();
  if (!u || !password) return { error: 'invalid' };
  const { data: row, error: e1 } = await sb.from('usernames').select('user_id').ilike('username', u.replace(/[\\%_]/g, (c) => '\\' + c)).maybeSingle();
  if (e1) { console.error('lookup', e1); return { error: 'lookup_failed' }; }
  if (!row) return { error: 'invalid' };
  const { data: au, error: e2 } = await sb.auth.admin.getUserById(row.user_id);
  if (e2) { console.error('admin', e2); return { error: 'lookup_failed' }; }
  const email = au?.user?.email;
  if (!email) return { error: 'invalid' };
  const key = PUBLIC_KEY || apikey;
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = String(d.error_description || d.msg || d.message || d.error_code || '');
    if (/confirm/i.test(msg)) return { error: 'not_confirmed' };
    if (/invalid.*(grant|credentials)/i.test(msg) || d.error_code === 'invalid_credentials') return { error: 'invalid' };
    console.error('auth', r.status, msg);
    return { error: 'auth_failed', status: r.status };
  }
  return { access_token: d.access_token, refresh_token: d.refresh_token };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (req.method === 'POST') {
      const peek = await req.clone().json().catch(() => ({}));
      if (peek.action === 'login') return json(await login(String(peek.username || ''), String(peek.password || ''), req.headers.get('apikey') || ''));
    }
    const keys = await vapidKeys();
    if (req.method === 'GET') return json({ publicKey: keys.publicKey });
    webpush.setVapidDetails('mailto:glowup@example.com', keys.publicKey, keys.privateKey);
    const body = await req.json().catch(() => ({}));
    if (body.action === 'test' && body.endpoint) {
      const { data: sub } = await sb.from('push_subscriptions').select('*').eq('endpoint', body.endpoint).maybeSingle();
      if (!sub) return json({ ok: false, error: 'subscription not found' }, 404);
      const { data: prof } = await sb.from('records').select('data').eq('user_id', sub.user_id).eq('kind', 'profile').eq('id', 'me').maybeSingle();
      const T = TXT[prof?.data?.lang === 'en' ? 'en' : 'tr'];
      const ok = await send(sub, { title: 'GlowUp ✨', body: T.test, tag: 'test', url: './#/today' });
      return json({ ok });
    }
    // Gecici teshis: sadece sayi ve hata metni doner, kimlik ya da ad yok
    if (body.action === 'social-check') {
      const h = new Date(Date.now() - 36e5).toISOString();
      const [fr, sh, cl, lg, su] = await Promise.all([
        sb.from('friendships').select('addressee,accepted,created_at').gt('created_at', h),
        sb.from('routine_shares').select('recipient,created_at').gt('created_at', h),
        sb.from('friend_claps').select('recipient,seen,created_at').gt('created_at', h),
        sb.from('notification_log').select('ref,sent_at').gt('sent_at', h),
        sb.from('push_subscriptions').select('user_id'),
      ]);
      const ago = (x: string) => Math.round((Date.now() - Date.parse(x)) / 6e4);
      const subs = (u: string) => (su.data || []).filter((s: any) => s.user_id === u).length;
      return json({
        err: [fr, sh, cl, lg, su].map((q) => q.error?.message || 0),
        fr: (fr.data || []).map((r: any) => [ago(r.created_at), r.accepted, subs(r.addressee)]),
        sh: (sh.data || []).map((r: any) => [ago(r.created_at), subs(r.recipient)]),
        cl: (cl.data || []).map((r: any) => [ago(r.created_at), r.seen, subs(r.recipient)]),
        log: (lg.data || []).map((r: any) => [String(r.ref).split(':')[0].slice(0, 2), ago(r.sent_at)]),
      });
    }
    if (body.action === 'social') { await runSocial(); return json({ ok: true }); }
    await runSocial().catch((e) => console.error('social', e)); // buradaki bir hata hatırlatıcıları durdurmasın
    return json(await runReminders());
  } catch (e: any) {
    console.error(e);
    return json({ error: String(e?.message || e) }, 500);
  }
});

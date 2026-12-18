// Web Push bildirim aboneliği
import { CONFIG } from './config.js';
import * as auth from './auth.js';
import * as store from './store.js';
import { t } from './i18n.js';

const fnUrl = () => `${CONFIG.supabaseUrl}/functions/v1/reminders`;

export function status() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  return Notification.permission; // default | granted | denied
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function enable() {
  if (status() === 'unsupported') return { message: t('notifUnsupported') };
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return { message: perm };
  store.saveProfile({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (!CONFIG.supabaseUrl || !auth.client()) return { message: t('notifNeedServer') };
  try {
    const reg = await navigator.serviceWorker.ready;
    const res = await fetch(fnUrl(), { headers: { apikey: CONFIG.supabaseKey } });
    const { publicKey } = await res.json();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
    const j = sub.toJSON();
    const { error } = await auth.client().rpc('register_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    if (error) throw error;
    return { ok: true, message: t('notifOn') };
  } catch (e) {
    console.error(e);
    return { message: String(e.message || e) };
  }
}

export async function test() {
  const reg = await navigator.serviceWorker.ready;
  if (CONFIG.supabaseUrl && auth.client()) {
    // Önce aboneliğin sunucuda kayıtlı olduğundan emin ol, sonra sunucudan gerçek bir bildirim iste
    const r = await enable();
    if (!r.ok) return r;
    const sub = await reg.pushManager.getSubscription();
    const res = await fetch(fnUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabaseKey },
      body: JSON.stringify({ action: 'test', endpoint: sub.endpoint }),
    }).then((x) => x.json()).catch((e) => ({ error: String(e) }));
    return res.ok ? { ok: true } : { message: res.error || t('notifTestFail') };
  }
  reg.showNotification('GlowUp', { body: t('notifOn'), icon: 'icons/icon-192.png', badge: 'icons/badge.png' });
  return { ok: true };
}

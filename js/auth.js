import { icon } from './icons.js';
import { logoHtml } from './logo.js';
// Supabase hesap sistemi ve bulut eşitleme adaptörü (CONFIG doluysa çalışır)
import { CONFIG } from './config.js';
import * as store from './store.js';
import { t, setLang } from './i18n.js';
import { esc } from './util.js';

let sb = null;
let user = null;
// E-postadaki linkten gelindiyse: 'recovery' (yeni şifre belirlenecek) ya da 'expired' (link geçersiz)
let linkState = '';
export const fromLink = () => linkState;

export function client() {
  return sb;
}
export function email() {
  return user?.email || '';
}
export function currentUser() {
  return user;
}

export async function init() {
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  // Supabase adresteki bilgiyi okuyup silmeden önce bak
  const h = new URLSearchParams(location.hash.replace(/^#/, ''));
  linkState = h.get('error_code') || h.get('error') ? 'expired' : h.get('type') === 'recovery' && h.get('access_token') ? 'recovery' : '';
  sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  if (linkState) history.replaceState(null, '', location.pathname);
  if (linkState === 'recovery' && !user) linkState = 'expired';
  if (user) {
    store.setRemote({
      async push(batch) {
        const rows = batch.map((b) => ({ user_id: user.id, kind: b.kind, id: b.id, data: b.data, updated_at: new Date().toISOString() }));
        for (let i = 0; i < rows.length; i += 200) {
          const { error } = await sb.from('records').upsert(rows.slice(i, i + 200), { onConflict: 'user_id,kind,id' });
          if (error) throw error;
        }
      },
      async pull(since) {
        const out = [];
        for (let from = 0; ; from += 1000) {
          let q = sb.from('records').select('kind,id,data,updated_at').order('updated_at', { ascending: true }).range(from, from + 999);
          if (since) q = q.gt('updated_at', since);
          const { data, error } = await q;
          if (error) throw error;
          out.push(...data);
          if (data.length < 1000) break;
        }
        return out;
      },
    });
  }
  return user;
}

export async function signOut() {
  await sb?.auth.signOut();
  location.hash = '#/today';
  location.reload();
}

// Karşılama ekranındaki form buradan giriş/kayıt yapar.
// Giriş: kullanıcı adı ya da e-posta. Kullanıcı adı sunucuda e-postaya çevrilir (e-posta tarayıcıya hiç gelmez).
export async function submit(mode, { id, email, password, username }) {
  if (mode === 'signup') {
    const { data: free, error: e1 } = await sb.rpc('username_available', { u: username });
    if (!e1 && free === false) return { error: { message: 'username_taken' } };
    return sb.auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: location.origin + location.pathname } });
  }
  if (id.includes('@')) return sb.auth.signInWithPassword({ email: id, password });
  const { data, error } = await sb.functions.invoke('reminders', { body: { action: 'login', username: id, password } });
  if (error || !data?.access_token) return { error: { message: data?.error === 'not_confirmed' ? 'Email not confirmed' : 'Invalid login credentials' } };
  return sb.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
}
// Şifre sıfırlama: mail iste, linkten dönünce yeni şifreyi kaydet
export const requestReset = (email) => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
export const setPassword = (password) => sb.auth.updateUser({ password });
// Profilde ad değişince giriş kullanıcı adı da değişir; alınmışsa false
export async function setUsername(u) {
  if (!sb || !user) return true;
  const { data, error } = await sb.rpc('set_username', { u });
  return error ? true : data !== false;
}
const PENDING = 'glowup:pending';
export function savePending(p) { try { localStorage.setItem(PENDING, JSON.stringify(p)); } catch {} }
export function takePending() {
  try { const p = JSON.parse(localStorage.getItem(PENDING) || 'null'); localStorage.removeItem(PENDING); return p; } catch { return null; }
}

export function renderLogin(root, onDone) {
  setLang('tr');
  let mode = 'signin';
  const draw = (msg = '') => {
    root.innerHTML = `<div class="welcome">
      <h1 class="auth-logo">${logoHtml()}</h1><p class="muted">${t('welcomeText')}</p>
      <form class="card form" id="lf">
        <label class="field"><span>${t('email')}</span><input type="email" name="email" autocomplete="email" required></label>
        <label class="field"><span>${t('password')}</span><input type="password" name="password" autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}" minlength="6" required></label>
        ${msg ? `<p class="small warn">${esc(msg)}</p>` : ''}
        <button class="btn primary block" type="submit">${mode === 'signin' ? t('signIn') : t('signUp')}</button>
        <button class="link block center-text" type="button" id="sw">${mode === 'signin' ? t('noAccount') : t('haveAccount')}</button>
      </form></div>`;
    root.querySelector('#sw').onclick = () => { mode = mode === 'signin' ? 'signup' : 'signin'; draw(); };
    root.querySelector('#lf').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const creds = { email: String(fd.get('email')).trim(), password: String(fd.get('password')) };
      const btn = e.target.querySelector('[type=submit]');
      btn.disabled = true;
      const res = mode === 'signin'
        ? await sb.auth.signInWithPassword(creds)
        : await sb.auth.signUp({ ...creds, options: { emailRedirectTo: location.origin + location.pathname } });
      btn.disabled = false;
      if (res.error) return draw(res.error.message);
      if (!res.data.session) return draw(t('checkEmail'));
      onDone();
    };
  };
  draw();
}

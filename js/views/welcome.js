// İlk açılış: hareketli ışıklar, büyük başlık, akan kelimeler, tek satırlık giriş
import { icon } from '../icons.js';
import * as store from '../store.js';
import { t, setLang, getLang } from '../i18n.js';
import { loadSample } from '../sample.js';
import { render } from '../app.js';
import { logoHtml } from '../logo.js';
import * as auth from '../auth.js';
import { esc } from '../util.js';


// withAuth: Supabase açıksa giriş/kayıt da bu ekranda yapılır (ayrı giriş ekranı yok)
let authMode = 'signup';
let authMsg = '';
// modlar: signup, signin, forgot (mail iste), newpw (mailden gelindi), pwdone (şifre değişti)
export function setAuthMode(m, msg = '') { authMode = m; authMsg = msg; }
const AUTH_ERR = [[/sending|not authorized/i, 'errMail'], [/different from the old/i, 'errSamePw'], [/invalid login/i, 'errLogin'], [/already registered|already exists/i, 'errExists'], [/not confirmed/i, 'errConfirm'], [/password.*(6|short|least)/i, 'errPassword'], [/rate limit|too many|security purposes/i, 'errRate'], [/username_taken|database error saving/i, 'errUsername']];
const authError = (m) => { const hit = AUTH_ERR.find(([re]) => re.test(m || '')); return hit ? t(hit[1]) : m; };
export function welcomeView({ withAuth = false } = {}) {
  const lang = getLang();
  const up = authMode === 'signup';
  const go = `<button class="wl-go" id="go" type="submit" aria-label="${t('getStarted')}">${icon('right', 20)}</button>`;
  const msg = authMsg ? `<p class="wl-msg" role="status">${esc(authMsg)}</p>` : '';
  const back = `<div class="wl-row"><button type="button" class="wl-sw-mode" data-mode="signin">${t('backToSignIn')}</button></div>`;
  const special = {
    forgot: () => `<p class="wl-note">${t('forgotHint')}</p>
        <label class="wl-field"><span>${t('email')}</span><input id="email" type="email" autocomplete="email" required placeholder="ornek@mail.com" enterkeyhint="send">${go}</label>${msg}${back}`,
    newpw: () => `<p class="wl-note">${t('newPwHint')}</p>
        <label class="wl-field"><span>${t('newPassword')}</span><input id="pw" type="password" minlength="6" required autocomplete="new-password" placeholder="••••••" enterkeyhint="go">${go}</label>${msg}`,
    pwdone: () => `<p class="wl-note">${t('pwDone')}</p><button class="btn primary block" type="submit" id="go">${t('pwDoneGo')}</button>`,
  };
  const form = withAuth && special[authMode] ? special[authMode]() : withAuth
    ? `${up ? `<label class="wl-field"><span>${t('username')}</span><input id="name" autocomplete="nickname" required maxlength="24" placeholder="${t('wlNamePh')}"></label>` : ''}
        ${up ? `<label class="wl-field"><span>${t('email')}</span><input id="email" type="email" autocomplete="email" required placeholder="ornek@mail.com"></label>`
          : `<label class="wl-field"><span>${t('userOrEmail')}</span><input id="email" autocomplete="username" autocapitalize="none" required placeholder="${t('userOrEmailPh')}"></label>`}
        <label class="wl-field"><span>${t('password')}</span><input id="pw" type="password" minlength="6" required autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="••••••" enterkeyhint="go">${go}</label>
        ${msg}
        <div class="wl-row">${up ? `<label class="wl-tg"><input type="checkbox" id="sample" checked><span class="wl-sw"></span>${t('wlSample')}</label>` : ''}
        <button type="button" class="wl-sw-mode" id="mode">${up ? t('haveAccount') : t('noAccount')}</button>${up ? '' : `<button type="button" class="wl-sw-mode" data-mode="forgot">${t('forgotPw')}</button>`}</div>`
    : `<label class="wl-field"><span>${t('username')}</span><input id="name" autocomplete="nickname" maxlength="24" placeholder="${t('wlNamePh')}" enterkeyhint="go">${go}</label>
        <label class="wl-tg"><input type="checkbox" id="sample" checked><span class="wl-sw"></span>${t('wlSample')}</label>`;
  const words = [
    ['wl-dot', '●', t('wlPlan')],
    ['wl-chk', '✓', t('wlTrack')],
    ['wl-spk', '✦', t('wlGlow')],
  ];
  return {
    html: `<div class="wl">
      <div class="wl-bg" aria-hidden="true"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>
      <div class="wl-grain" aria-hidden="true"></div>
      <div class="wl-top">
        <div class="wl-logo">${logoHtml()}</div>
        <div class="wl-lang"><button data-l="tr" class="${lang === 'tr' ? 'on' : ''}">TR</button><button data-l="en" class="${lang === 'en' ? 'on' : ''}">EN</button></div>
      </div>
      <div class="wl-hero">
        <h1 class="wl-big">${t('wlL1')}<br><span class="o">${t('wlL2')}</span><br>${t('wlL3')}</h1>
        <div class="wl-q">${t('wlQ')}</div>
        <div class="wl-rot" aria-label="${words.map((w) => w[2]).join(', ')}"><div>
          ${[...words, words[0]].map(([c, s, w]) => `<span><i class="${c}">${s}</i>${w}</span>`).join('')}
        </div></div>
      </div>
      <form class="wl-login${withAuth ? ' wl-auth' : ''}" id="wf">
        ${form}
      </form>
      <p class="wl-by">created by elfcy</p>
    </div>`,
    mount(root) {
      const val = (id) => root.querySelector('#' + id)?.value ?? '';
      root.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
        const keep = { name: val('name'), email: val('email') };
        setLang(b.dataset.l); store.saveProfile({ lang: b.dataset.l }); rerender();
        for (const [k, v] of Object.entries(keep)) { const n = document.querySelector('#' + k); if (n) n.value = v; }
      }));
      const rerender = () => { const v = welcomeView({ withAuth }); root.innerHTML = v.html; v.mount(root); };
      root.querySelector('#mode')?.addEventListener('click', () => {
        const keep = { name: val('name'), email: val('email') };
        authMode = authMode === 'signup' ? 'signin' : 'signup'; authMsg = '';
        rerender();
        for (const [k, v] of Object.entries(keep)) { const n = root.querySelector('#' + k); if (n) n.value = v; }
      });
      root.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => {
        const mail = val('email'); setAuthMode(b.dataset.mode); rerender();
        const n = root.querySelector('#email'); if (n && (authMode !== 'forgot' || mail.includes('@'))) n.value = mail;
      }));
      root.querySelector('#wf').onsubmit = async (e) => {
        e.preventDefault();
        if (withAuth && authMode === 'pwdone') return location.reload();
        if (withAuth && (authMode === 'forgot' || authMode === 'newpw')) {
          const btn = root.querySelector('#go'), mail = val('email').trim();
          btn.disabled = true;
          const res = await (authMode === 'forgot' ? auth.requestReset(mail) : auth.setPassword(val('pw'))).catch((x) => ({ error: x }));
          if (res.error) authMsg = authError(res.error.message);
          else if (authMode === 'forgot') authMsg = t('resetSent');
          else setAuthMode('pwdone');
          rerender();
          const n = root.querySelector('#email'); if (n) n.value = mail;
          return;
        }
        const sample = !!root.querySelector('#sample')?.checked;
        if (withAuth) {
          const btn = root.querySelector('#go');
          btn.disabled = true;
          // Ad ve örnek plan tercihi, e-posta onayından sonra da uygulanabilsin diye saklanır
          if (authMode === 'signup') auth.savePending({ name: val('name').trim(), sample, lang: getLang() });
          const res = await auth.submit(authMode, { id: val('email').trim(), email: val('email').trim(), password: val('pw'), username: val('name').trim() });
          btn.disabled = false;
          const keep = { name: val('name'), email: val('email') };
          if (res.error) authMsg = authError(res.error.message);
          else if (!res.data.session) { authMsg = t('checkEmail'); authMode = 'signin'; }
          else { location.reload(); return; }
          rerender();
          for (const [k, v] of Object.entries(keep)) { const n = root.querySelector('#' + k); if (n) n.value = v; }
          return;
        }
        if (sample) loadSample();
        store.saveProfile({ name: val('name').trim(), lang: getLang(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, onboarded: true });
        location.hash = '#/today';
        render();
      };
    },
  };
}

// İlk açılış: hareketli ışıklar, büyük başlık, akan kelimeler, tek satırlık giriş
import { icon } from '../icons.js';
import * as store from '../store.js';
import { t, setLang, getLang } from '../i18n.js';
import { loadSample } from '../sample.js';
import { render } from '../app.js';
import { logoHtml } from '../logo.js';


export function welcomeView() {
  const lang = getLang();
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
      <form class="wl-login" id="wf">
        <label class="wl-field"><span>${t('name')}</span><input id="name" autocomplete="given-name" placeholder="${t('wlNamePh')}" enterkeyhint="go">
          <button class="wl-go" id="go" type="submit" aria-label="${t('getStarted')}">${icon('right', 20)}</button></label>
        <label class="wl-tg"><input type="checkbox" id="sample" checked><span class="wl-sw"></span>${t('wlSample')}</label>
      </form>
    </div>`,
    mount(root) {
      root.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
        const name = root.querySelector('#name').value;
        setLang(b.dataset.l); store.saveProfile({ lang: b.dataset.l }); render();
        const n = document.querySelector('#name'); if (n) n.value = name;
      }));
      root.querySelector('#wf').onsubmit = (e) => {
        e.preventDefault();
        if (root.querySelector('#sample').checked) loadSample();
        store.saveProfile({ name: root.querySelector('#name').value.trim(), lang: getLang(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, onboarded: true });
        location.hash = '#/today';
        render();
      };
    },
  };
}

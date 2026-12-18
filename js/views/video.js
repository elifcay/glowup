// Hareket videosu: antrenmandan çıkmadan bakmak için alt panelde oynatır
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { openSheet } from '../ui.js';
import { icon } from '../icons.js';

// Video yoksa hareket adıyla YouTube araması
// Sadece http(s): başkasından gelen planda zararlı bağlantı olamaz
export const videoUrl = (url, name) => (/^https?:\/\//i.test(url || '') ? url : '') || (name ? `https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' form')}` : '');

export function ytId(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/);
      if (m) return m[1];
    }
  } catch {}
  return null;
}

export function playVideo(url, name) {
  const link = videoUrl(url, name);
  if (!link) return;
  const id = ytId(link);
  if (!id) { window.open(link, '_blank', 'noopener'); return; }
  openSheet(
    `<h3>${esc(name || '')}</h3>
     <div class="vid-frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?playsinline=1&rel=0" title="${esc(name || 'video')}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
     <a class="btn ghost block" href="${esc(link)}" target="_blank" rel="noopener">${icon('play', 14)} ${t('openYoutube')}</a>
     <button class="btn primary block" data-close>${t('close')}</button>`
  );
}

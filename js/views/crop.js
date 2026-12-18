// Profil fotoğrafını ayarla: ızgara üstünde sürükle, iki parmakla / çubukla / tekerlekle yakınlaştır
import { t } from '../i18n.js';
import { openSheet } from '../ui.js';

const MAX = 5;
// { im, sx, sy, s } döndürür: fotoğrafın seçilen karesi (asıl piksellerle). Vazgeçilirse null. Fotoğraf açılamazsa hata verir.
export async function cropSheet(file) {
  const src = URL.createObjectURL(file);
  const im = new Image();
  im.src = src;
  try { await im.decode(); } catch (e) { URL.revokeObjectURL(src); throw e; }
  const W = im.naturalWidth, H = im.naturalHeight;
  return new Promise((resolve) => {
    let result = null;
    openSheet(
      `<h3>${t('phAdjust')}</h3>
       <div class="crop" id="crop" tabindex="0" role="group" aria-label="${t('phAdjust')}"><div class="crop-grid"></div></div>
       <p class="small muted center-text">${t('phHint')}</p>
       <input type="range" class="crop-zoom" id="cz" min="0" max="100" step="1" value="0" aria-label="${t('phZoom')}">
       <div class="row gap"><button class="btn ghost grow" data-close>${t('cancel')}</button><button class="btn primary grow" id="use">${t('phUse')}</button></div>`,
      (el, close) => {
        const box = el.querySelector('#crop'), range = el.querySelector('#cz');
        im.alt = '';
        im.draggable = false;
        box.prepend(im);
        // Görünen karenin ortası (cx, cy) ve kenarı (s), fotoğrafın kendi pikselleriyle
        const full = Math.min(W, H);
        let z = 1, cx = W / 2, cy = H / 2;
        const size = () => full / z;
        const draw = () => {
          const s = size(), k = box.clientWidth / s;
          cx = Math.min(W - s / 2, Math.max(s / 2, cx));
          cy = Math.min(H - s / 2, Math.max(s / 2, cy));
          im.style.width = `${W * k}px`;
          im.style.height = `${H * k}px`;
          im.style.transform = `translate(${-(cx - s / 2) * k}px, ${-(cy - s / 2) * k}px)`;
        };
        // (px, py): parmağın karedeki yeri; o nokta yakınlaştırırken yerinde kalır
        const zoomTo = (next, px = box.clientWidth / 2, py = box.clientWidth / 2) => {
          const w = box.clientWidth, fx = px / w - 0.5, fy = py / w - 0.5, before = size();
          z = Math.min(MAX, Math.max(1, next));
          cx += fx * (before - size());
          cy += fy * (before - size());
          range.value = Math.round((Math.log(z) / Math.log(MAX)) * 100);
          draw();
        };
        const pts = new Map();
        const view = () => {
          const r = box.getBoundingClientRect(), p = [...pts.values()];
          const x = p.reduce((a, b) => a + b.x, 0) / p.length - r.left, y = p.reduce((a, b) => a + b.y, 0) / p.length - r.top;
          return { x, y, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
        };
        box.onpointerdown = (e) => {
          if (pts.size >= 2) return;
          try { box.setPointerCapture(e.pointerId); } catch {}
          pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        };
        box.onpointermove = (e) => {
          if (!pts.has(e.pointerId)) return;
          const a = view();
          pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const b = view(), k = size() / box.clientWidth;
          cx -= (b.x - a.x) * k;
          cy -= (b.y - a.y) * k;
          if (a.d && b.d) zoomTo((z * b.d) / a.d, b.x, b.y);
          else draw();
        };
        box.onpointerup = box.onpointercancel = (e) => pts.delete(e.pointerId);
        box.addEventListener('wheel', (e) => {
          e.preventDefault();
          const r = box.getBoundingClientRect();
          zoomTo(z * Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top);
        }, { passive: false });
        box.onkeydown = (e) => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!d) return;
          e.preventDefault();
          cx += (d[0] * size()) / 20;
          cy += (d[1] * size()) / 20;
          draw();
        };
        range.oninput = () => zoomTo(MAX ** (range.value / 100));
        el.querySelector('#use').onclick = () => {
          const s = size();
          result = { im, sx: cx - s / 2, sy: cy - s / 2, s };
          close();
        };
        draw();
        if (window.ResizeObserver) new ResizeObserver(() => box.clientWidth && draw()).observe(box); // telefon çevrilince
      },
      () => { URL.revokeObjectURL(src); resolve(result); }
    );
  });
}

// Kutlama efektleri: rutin bitince düğmeden konfeti, günün tamamı bitince büyük gösteri
import * as M from './model.js';
import { t } from './i18n.js';
import { dayKey } from './util.js';

const COLORS = ['#c443ad', '#e2450f', '#cfe56e', '#ffc53d', '#9a2ab6', '#2fd6b5', '#f3f3f1'];
const GOLD = ['#ffc53d', '#ffe08a', '#fff6d6', '#cfe56e'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

let cv = null, g = null, parts = [], last = 0, timers = [], banner = null;

function stage() {
  if (cv) return;
  cv = document.createElement('canvas');
  cv.className = 'fx';
  cv.setAttribute('aria-hidden', 'true');
  const k = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * k;
  cv.height = innerHeight * k;
  g = cv.getContext('2d');
  g.scale(k, k);
  document.body.append(cv);
  last = performance.now();
  requestAnimationFrame(frame);
}

// p: x, y, vx, vy, size, color, shape, life (sn), grav, drag
function add(p) {
  parts.push({ rot: rnd(0, 6.3), vr: rnd(-9, 9), flip: rnd(0, 6.3), age: 0, grav: 900, drag: 1.6, shape: pick(['rect', 'rect', 'dot', 'strip']), ...p });
}

function star(r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, d = i % 2 ? r * 0.35 : r; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  g.fill();
}

function frame(now) {
  if (!cv) return;
  const real = Math.max(0, (now - last) / 1000), dt = Math.min(0.033, real); // ömür gerçek zamanla: yavaş telefonda da vaktinde biter
  last = now;
  g.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => (p.age += real) < p.life && p.y < innerHeight + 40);
  for (const p of parts) {
    const f = Math.exp(-p.drag * dt);
    p.vx *= f;
    p.vy = p.vy * f + p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    g.save();
    g.globalAlpha = Math.min(1, (p.life - p.age) / 0.5);
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.fillStyle = p.color;
    const s = p.size;
    if (p.shape === 'star') star(s);
    else if (p.shape === 'dot') { g.beginPath(); g.arc(0, 0, s * 0.45, 0, 7); g.fill(); }
    else { g.scale(1, Math.cos(p.flip + p.age * 8)); if (p.shape === 'strip') g.fillRect(-s * 0.2, -s, s * 0.4, s * 2); else g.fillRect(-s / 2, -s * 0.35, s, s * 0.7); }
    g.restore();
  }
  if (parts.length || timers.length) return requestAnimationFrame(frame);
  cv.remove();
  cv = g = null;
}

// Seviye 1: düğmenin olduğu yerden küçük patlama
function pop(rect) {
  try { navigator.vibrate?.(25); } catch {}
  if (calm()) return;
  const x = rect ? rect.left + rect.width / 2 : innerWidth / 2, y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
  for (let i = 0; i < 38; i++) {
    const a = rnd(-Math.PI, 0), v = rnd(140, 620);
    add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(6, 11), color: pick(COLORS), life: rnd(0.9, 1.6) });
  }
  stage();
}

// Seviye 2: iki köşeden konfeti topları, havai fişekler, altın yağmuru ve başlık
function grand(day) {
  timers.forEach(clearTimeout);
  timers = [];
  banner?.remove();
  try { navigator.vibrate?.([40, 60, 40, 60, 120]); } catch {}
  const n = day === dayKey() ? M.streak() : 0;
  const el = (banner = document.createElement('div'));
  el.className = 'fx-win';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="fx-rays"></span><div class="fx-crown">👑</div><b>${t('fxWin')}</b>${n ? `<span class="fx-streak">🔥 ${t('fxStreak').replace('{n}', n)}</span>` : ''}`;
  document.body.append(el);
  setTimeout(() => el.remove(), 4200);
  if (calm()) return;
  const W = innerWidth, H = innerHeight;
  const at = (ms, fn) => { const id = setTimeout(() => { timers = timers.filter((x) => x !== id); fn(); }, ms); timers.push(id); };
  const cannons = () => {
    for (const side of [0, 1]) for (let i = 0; i < 42; i++) {
      const a = rnd(0.95, 1.45), v = H * rnd(0.9, 2.1);
      add({ x: side ? W + 8 : -8, y: H * 0.92, vx: Math.cos(a) * v * (side ? -1 : 1) * 0.8, vy: -Math.sin(a) * v, size: rnd(8, 14), color: pick(COLORS), life: rnd(2.4, 3.6), grav: 760, drag: 1.3 });
    }
  };
  const firework = () => {
    const x = rnd(W * 0.15, W * 0.85), y = rnd(H * 0.12, H * 0.42), c = pick(COLORS);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * 6.283, v = i % 2 ? rnd(300, 380) : rnd(150, 230);
      add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(4, 8), color: i % 3 ? c : pick(GOLD), shape: i % 2 ? 'star' : 'dot', life: rnd(0.9, 1.5), grav: 160, drag: 2.2 });
    }
  };
  [0, 380, 820].forEach((ms) => at(ms, cannons));
  [450, 800, 1150, 1500, 1900].forEach((ms) => at(ms, firework));
  for (let i = 0; i < 12; i++) at(1300 + i * 110, () => { for (let k = 0; k < 5; k++) add({ x: rnd(0, W), y: -12, vx: rnd(-30, 30), vy: rnd(60, 160), size: rnd(4, 8), color: pick(GOLD), shape: pick(['star', 'dot']), life: 3, grav: 170, drag: 0.5 }); });
  stage();
}

// Bir değişikliği uygula; yeni bir iş bittiyse kutla. always: plansız antrenman gibi sayılmayan işler için de kutla
export function withFx(day, el, change, always = false) {
  const rect = el?.getBoundingClientRect?.();
  const count = () => { const u = M.dayUnits(day); return [u.filter((x) => x.done).length, u.length]; };
  const [before] = count();
  change();
  const [after, total] = count();
  if (after > before && after === total) grand(day);
  else if (after > before || always) pop(rect);
}

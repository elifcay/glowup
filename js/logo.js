// GlowUp işareti: büyük beyaz + küçük lime iğne kollu parıltı (I5)
const star = (x, y, R, c = 0.12, w = 0.003) => {
  const P = (dx, dy) => `${(x + dx * R).toFixed(1)} ${(y + dy * R).toFixed(1)}`;
  return `M${P(-w, -1)}L${P(w, -1)}C${P(0.012, -c)} ${P(c, -0.012)} ${P(1, -w)}L${P(1, w)}C${P(c, 0.012)} ${P(0.012, c)} ${P(w, 1)}L${P(-w, 1)}C${P(-0.012, c)} ${P(-c, 0.012)} ${P(-1, w)}L${P(-1, -w)}C${P(-c, -0.012)} ${P(-0.012, -c)} ${P(-w, -1)}Z`;
};
const BIG = star(90, 92, 84);
const SMALL = star(140, 134, 46);

export const markSvg = (big = '#fff', small = '#d8f45a') =>
  `<svg class="gu-mark" viewBox="0 0 200 200" aria-hidden="true"><path d="${BIG}" fill="${big}"/><path d="${SMALL}" fill="${small}"/></svg>`;

// GLOWUP yazısı, işaret P'nin sağ üstünde
export const logoHtml = (cls = '') =>
  `<span class="gu-logo ${cls}" aria-label="GlowUp">GLOWUP${markSvg()}</span>`;

// Basit bölümler (antrenman ayrı modülde). Metinler i18n anahtarlarıdır.
// Kullanıcının eklediği bölümler 'section' kaydı olarak saklanır (ad, renk, ikon).
import * as store from './store.js';
import { t } from './i18n.js';

export const SECTIONS = {
  face_yoga: {
    color: '#b8399f',
    rowsKey: 'rows_face_yoga',
    cols: [
      { k: 'name', l: 'col_exercise' },
      { k: 'duration', l: 'col_duration', ph: '60 sn' },
    ],
    fields: [],
    defaults: { times: ['08:30'] },
  },
  skincare: {
    color: '#cde36b',
    rowsKey: 'rows_skincare',
    cols: [
      { k: 'name', l: 'col_step' },
      { k: 'note', l: 'col_note', ph: '2-3 damla' },
    ],
    fields: [],
    defaults: { times: ['22:30'] },
  },
  supplement: {
    color: '#8f4fc4',
    rowsKey: null,
    cols: [],
    fields: [
      { k: 'dose', l: 'f_dose', ph: 'ph_dose' },
      { k: 'usage', l: 'f_usage', ph: 'ph_usage' },
    ],
    defaults: { times: ['09:00'] },
  },
  skill: {
    color: '#e0913a',
    rowsKey: null,
    cols: [],
    fields: [
      { k: 'target', l: 'f_target', type: 'number', ph: '15' },
      { k: 'unit', l: 'f_unit', ph: 'ph_unit', list: ['dk', 'sayfa', 'kelime', 'min', 'pages', 'words'] },
    ],
    defaults: { times: ['20:00'] },
  },
};
export const SECTION_KEYS = Object.keys(SECTIONS);
export const WORKOUT_META = { color: '#d8452a' };

// Özel bölümler
export const CUSTOM_COLORS = ['#c443ad', '#9a2ab6', '#e2450f', '#d03b3a', '#cfe56e', '#38d9c0', '#4f8cff', '#f2b84b'];
export const CUSTOM_ICONS = ['sparkle', 'heart', 'book', 'leaf', 'drop', 'music', 'sun', 'moon', 'flame', 'coffee'];
const CUSTOM_BASE = {
  rowsKey: 'rows_custom',
  cols: [
    { k: 'name', l: 'col_step' },
    { k: 'note', l: 'col_note' },
  ],
  fields: [],
  defaults: { times: ['09:00'] },
};
export const customSections = () => store.all('section').sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
// Her bölüm için tek kaynak: renk, ikon, ad, satır sütunları
export function secMeta(key) {
  if (BUILTIN.includes(key)) {
    const e = store.profile().secEdits?.[key] || {}; // kullanıcının verdiği ad, renk, ikon
    const base = key === 'workout' ? { ...WORKOUT_META, cols: [], fields: [] } : SECTIONS[key];
    return { ...base, color: e.color || base.color, icon: e.icon || key, label: e.name || t('sec_' + key) };
  }
  const c = store.get('section', key);
  if (!c) return null;
  return { ...CUSTOM_BASE, color: c.color || CUSTOM_COLORS[0], icon: c.icon || 'sparkle', label: c.name || '?', custom: true };
}
export const secLabel = (key) => secMeta(key)?.label || key;
export const secColor = (key) => secMeta(key)?.color || '#888';
export const secIcon = (key) => secMeta(key)?.icon || 'sparkle';
export const sectionKeys = () => [...SECTION_KEYS, ...customSections().map((s) => s.id)];

// Hazır bölümler kaldırılabilir (profile.hidden). İçine sonradan kayıt gelirse (arkadaştan, içe aktarmadan) bölüm yine görünür.
export const BUILTIN = [...SECTION_KEYS, 'workout'];
export const BUILTIN_COLORS = { ...Object.fromEntries(SECTION_KEYS.map((k) => [k, SECTIONS[k].color])), workout: WORKOUT_META.color };
export function isRemoved(key) {
  if (!store.profile().hidden?.includes(key)) return false;
  return key === 'workout' ? !store.all('workout').length : !store.all('item').some((i) => i.section === key);
}
export const removedSections = () => BUILTIN.filter(isRemoved);
export const visibleSections = () => sectionKeys().filter((k) => !isRemoved(k));
export function restoreSection(key) {
  store.saveProfile({ hidden: (store.profile().hidden || []).filter((k) => k !== key) });
}
// Yalnızca hazır halinden farklı olanlar saklanır; ad boşsa ya da aynıysa dile göre hazır ad kullanılır
export function editSection(key, { name, color, icon }) {
  const base = key === 'workout' ? WORKOUT_META : SECTIONS[key];
  const e = { ...(name && name !== t('sec_' + key) ? { name } : {}), ...(color !== base.color ? { color } : {}), ...(icon !== key ? { icon } : {}) };
  store.saveProfile({ secEdits: { ...(store.profile().secEdits || {}), [key]: e } });
}
// Bölümü ve planını siler; yapılmış kayıtlar (log, antrenman geçmişi, rekorlar) kalır.
export function removeSection(key) {
  const kind = key === 'workout' ? 'workout' : 'item';
  const ids = store.all(kind).filter((r) => kind === 'workout' || r.section === key).map((r) => r.id);
  store.removeMany('move', store.all('move').filter((m) => m.type === kind && ids.includes(m.ref)).map((m) => m.id));
  store.removeMany(kind, ids);
  if (kind === 'workout') store.setActive(null);
  store.saveProfile({ hidden: [...new Set([...(store.profile().hidden || []), key])], ...(kind === 'workout' ? { program: null } : {}) });
}

// Beceride hızlı ekleme butonları
export function quickSteps(unit = '', target = 0) {
  const u = unit.toLowerCase();
  if (/dk|min/.test(u)) return [5, 10, 15];
  if (/sayfa|page/.test(u)) return [5, 10, 25];
  if (target >= 100) return [10, 25, 50];
  if (target >= 20) return [5, 10];
  return [1, 5];
}

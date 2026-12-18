// Basit bölümler (antrenman ayrı modülde). Metinler i18n anahtarlarıdır.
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

// Beceride hızlı ekleme butonları
export function quickSteps(unit = '', target = 0) {
  const u = unit.toLowerCase();
  if (/dk|min/.test(u)) return [5, 10, 15];
  if (/sayfa|page/.test(u)) return [5, 10, 25];
  if (target >= 100) return [10, 25, 50];
  if (target >= 20) return [5, 10];
  return [1, 5];
}

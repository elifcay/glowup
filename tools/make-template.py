# Excel şablonlarını üretir: python3 tools/make-template.py
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation

T = {
  'tr': dict(
    file='templates/glowup-sablon.xlsx',
    how='Nasıl kullanılır', rout='Rutinler', work='Antrenmanlar', prog='Program',
    rh=['Bölüm', 'Başlık', 'Günler', 'Saatler', 'Adım', 'Süre / Not', 'Doz', 'Kullanım', 'Hedef', 'Birim', 'Hatırlatma (dk önce)', 'Notlar'],
    wh=['Antrenman', 'Günler', 'Saat', 'Tür', 'Hareket', 'Kas', 'Set', 'Tekrar', 'Ağırlık (kg)', 'Süre (sn)', 'Dinlenme (sn)', 'Haftalık hedef', 'Video', 'Not', 'Hatırlatma (dk önce)'],
    ph=['Program adı', 'Hafta', 'Başlangıç'],
    sections=['Yüz yogası', 'Cilt bakımı', 'Takviye', 'Beceri'], kinds=['Kuvvet', 'Mobilite', 'Kardiyo'],
    rows=[
      ['Yüz yogası', 'Sabah yüz yogası', 'Her gün', '08:30', 'Alın düzleştirme', '60 sn', '', '', '', '', 30, 'Temiz yüzle, yavaş hareketler'],
      ['', '', '', '', 'Çene hattı germe', '60 sn'],
      ['', '', '', '', 'Balık yüzü', '30 sn'],
      ['Cilt bakımı', 'Akşam bakımı', 'Pzt, Çar, Cum', '22:30', 'Temizleyici', '', '', '', '', '', 'yok'],
      ['', '', '', '', 'Retinol', 'Bezelye kadar'],
      ['', '', '', '', 'Nemlendirici', ''],
      ['Takviye', 'Omega-3', 'Her gün', '09:00, 20:00', '', '', '1 kapsül', 'Yemekle'],
      ['Beceri', 'Kitap okuma', 'Her gün', '22:00', '', '', '', '', 30, 'sayfa'],
    ],
    wrows=[
      ['Push', 'Pzt', '18:00', 'Kuvvet', 'Isınma: koşu bandı', '', '', '', '', 300],
      ['', '', '', '', 'Bench Press', 'Göğüs', 4, '6-8', 60, '', 120, '6,6,7,7,8,8,6,5', '', 'Kürek kemiklerini sık'],
      ['', '', '', '', 'Lateral Raise', 'Omuz', 3, '12-15', 8, '', 60],
      ['', '', '', '', 'Plank', 'Karın', 3, '', '', 60, 45],
      ['', '', '', '', 'Soğuma: göğüs esnetme', '', '', '', '', 240],
      ['Pull', 'Çar', '18:00', 'Kuvvet', 'Lat Pulldown', 'Sırt', 4, '8-10', 55, '', 90],
    ],
    prow=['Güç bloğu 1', 8, ''],
    help=[
      'GlowUp Excel şablonu',
      '',
      '1) Rutinler sayfası: yüz yogası, cilt bakımı, takviye ve beceri rutinleri.',
      '   Bir rutinin her adımı ayrı satır. Bölüm ve Başlık sadece ilk satırda yeterli; altındaki boş satırlar aynı rutine eklenir.',
      '   Günler: "Her gün" ya da "Pzt, Çar, Cum". Saatler: "08:00" ya da "09:00, 20:00".',
      '   Takviyede Doz ve Kullanım, beceride Hedef ve Birim doldurulur.',
      '   Hatırlatma: boş = tam saatinde, 30 = 30 dk önce, "yok" = hatırlatma kapalı.',
      '2) Antrenmanlar sayfası: her hareket ayrı satır. Antrenman adı sadece ilk satırda yeterli.',
      '   Süreli hareketlerde (plank gibi) Tekrar boş, Süre (sn) dolu olur.',
      '   Isınma ve soğuma için hareket adını "Isınma: ..." ya da "Soğuma: ..." diye başlat.',
      '   Haftalık hedef: programın her haftası için tekrar, virgülle (ör. 6,6,7,7,8,8,6,5).',
      '3) Program sayfası (isteğe bağlı): program adı, kaç hafta, başlangıç tarihi (boşsa bu hafta).',
      '',
      'Örnek satırları silip kendi planını yaz. Sonra uygulamada Profil > Plan yükle > Dosya seç.',
    ]),
  'en': dict(
    file='templates/glowup-template.xlsx',
    how='How to use', rout='Routines', work='Workouts', prog='Program',
    rh=['Section', 'Title', 'Days', 'Times', 'Step', 'Duration / Note', 'Dose', 'Usage', 'Target', 'Unit', 'Reminder (min before)', 'Notes'],
    wh=['Workout', 'Days', 'Time', 'Type', 'Exercise', 'Muscle', 'Sets', 'Reps', 'Weight (kg)', 'Duration (s)', 'Rest (s)', 'Weekly targets', 'Video', 'Note', 'Reminder (min before)'],
    ph=['Program name', 'Weeks', 'Start'],
    sections=['Face yoga', 'Skincare', 'Supplement', 'Skill'], kinds=['Strength', 'Mobility', 'Cardio'],
    rows=[
      ['Face yoga', 'Morning face yoga', 'Every day', '08:30', 'Forehead smoother', '60 s', '', '', '', '', 30, 'Clean face, slow moves'],
      ['', '', '', '', 'Jawline lift', '60 s'],
      ['Skincare', 'Evening skincare', 'Mon, Wed, Fri', '22:30', 'Cleanser', '', '', '', '', '', 'no'],
      ['', '', '', '', 'Retinol', 'Pea-sized'],
      ['Supplement', 'Omega-3', 'Every day', '09:00, 20:00', '', '', '1 capsule', 'With food'],
      ['Skill', 'Reading', 'Every day', '22:00', '', '', '', '', 30, 'pages'],
    ],
    wrows=[
      ['Push', 'Mon', '18:00', 'Strength', 'Warm-up: treadmill', '', '', '', '', 300],
      ['', '', '', '', 'Bench Press', 'Chest', 4, '6-8', 60, '', 120, '6,6,7,7,8,8,6,5', '', 'Squeeze shoulder blades'],
      ['', '', '', '', 'Plank', 'Core', 3, '', '', 60, 45],
      ['', '', '', '', 'Cool-down: chest stretch', '', '', '', '', 240],
    ],
    prow=['Strength block 1', 8, ''],
    help=[
      'GlowUp Excel template',
      '',
      '1) Routines sheet: face yoga, skincare, supplements and skills.',
      '   Each step of a routine is its own row. Section and Title only on the first row; blank rows below belong to the same routine.',
      '   Days: "Every day" or "Mon, Wed, Fri". Times: "08:00" or "09:00, 20:00".',
      '   Supplements use Dose and Usage; skills use Target and Unit.',
      '   Reminder: blank = at the time, 30 = 30 min before, "no" = reminders off.',
      '2) Workouts sheet: one row per exercise. Workout name only on the first row.',
      '   Timed moves (like plank): leave Reps blank and fill Duration (s).',
      '   Start a row with "Warm-up: ..." or "Cool-down: ..." for warm-up and cool-down.',
      '   Weekly targets: reps for each program week, comma separated (e.g. 6,6,7,7,8,8,6,5).',
      '3) Program sheet (optional): name, number of weeks, start date (blank = this week).',
      '',
      'Delete the example rows and write your plan. Then in the app: Profile > Load plan > Choose file.',
    ]),
}
HEAD = PatternFill('solid', fgColor='9A2AB6')
for lang, d in T.items():
    wb = Workbook()
    h = wb.active; h.title = d['how']
    for i, line in enumerate(d['help'], 1):
        h.cell(i, 1, line)
    h['A1'].font = Font(bold=True, size=14, color='9A2AB6'); h.column_dimensions['A'].width = 120
    def sheet(name, head, rows, widths):
        ws = wb.create_sheet(name)
        ws.append(head)
        for c in ws[1]:
            c.font = Font(bold=True, color='FFFFFF'); c.fill = HEAD; c.alignment = Alignment(vertical='center')
        for r in rows: ws.append(r)
        ws.freeze_panes = 'A2'
        for i, w in enumerate(widths): ws.column_dimensions[chr(65 + i)].width = w
        return ws
    r = sheet(d['rout'], d['rh'], d['rows'], [14, 24, 16, 14, 26, 16, 12, 18, 8, 8, 14, 30])
    dv = DataValidation(type='list', formula1='"' + ','.join(d['sections']) + '"', allow_blank=True); r.add_data_validation(dv); dv.add('A2:A500')
    w = sheet(d['work'], d['wh'], d['wrows'], [14, 14, 8, 12, 26, 12, 6, 8, 11, 11, 13, 18, 22, 28, 14])
    dv2 = DataValidation(type='list', formula1='"' + ','.join(d['kinds']) + '"', allow_blank=True); w.add_data_validation(dv2); dv2.add('D2:D500')
    sheet(d['prog'], d['ph'], [d['prow']], [24, 8, 14])
    wb.save(d['file'])
    print('wrote', d['file'])

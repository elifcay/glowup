// Türkçe / İngilizce metinler
const dict = {
  tr: {
    appName: 'GlowUp',
    tabToday: 'Bugün', tabSections: 'Rutinler', tabWorkout: 'Antrenman', tabProgress: 'İlerleme', tabProfile: 'Profil',
    today: 'Bugün', yesterday: 'Dün', tomorrow: 'Yarın',
    dayDone: 'tamamlandı', nothingToday: 'Bu gün için planlı bir şey yok.',
    restDay: 'Dinlenme günü', startWorkout: 'Antrenmanı başlat', resumeWorkout: 'Antrenmana devam et',
    workoutDoneToday: 'Bugünkü antrenman tamamlandı',
    add: 'Ekle', save: 'Kaydet', cancel: 'Vazgeç', delete: 'Sil', edit: 'Düzenle', back: 'Geri', close: 'Kapat', done: 'Tamam',
    confirmDelete: 'Silinsin mi?', saved: 'Kaydedildi', deleted: 'Silindi',
    title: 'Ad', notes: 'Notlar', days: 'Günler', times: 'Saatler', addTime: 'Saat ekle', remind: 'Hatırlatıcı', active: 'Aktif',
    everyDay: 'Her gün', noTime: 'Saat yok', newRoutine: 'Yeni rutin', routines: 'rutin', noRoutines: 'Henüz rutin yok.',
    addRow: 'Satır ekle', inactive: 'Pasif',
    sec_face_yoga: 'Yüz Yogası', sec_skincare: 'Cilt Bakımı', sec_supplement: 'Takviyeler', sec_skill: 'Yeni Beceri', sec_workout: 'Antrenman',
    rows_face_yoga: 'Egzersizler', rows_skincare: 'Adımlar', n_face_yoga: 'egzersiz', n_skincare: 'adım', n_moves: 'hareket',
    col_exercise: 'Egzersiz', col_duration: 'Süre', col_step: 'Adım / ürün', col_note: 'Not',
    f_dose: 'Doz', f_usage: 'Kullanım şekli', f_target: 'Günlük hedef', f_unit: 'Birim',
    ph_dose: '1 kapsül / 1000 IU', ph_usage: 'Kahvaltıyla, tok karnına', ph_unit: 'dk, sayfa, kelime…',
    morning: 'Sabah', noon: 'Öğle', evening: 'Akşam', night: 'Gece',
    hiMorning: 'Günaydın', hiDay: 'İyi günler', hiEvening: 'İyi akşamlar', hiNight: 'İyi geceler',
    glowScore: 'Glow skoru', upNext: 'Sıradaki', iDidIt: 'Yaptım', allDoneTitle: 'Bugün parladın!', allDoneText: 'Tüm rutinlerini tamamladın.',
    mot0: 'Küçük adımlar, büyük parıltı. Başlayalım!', mot1: 'Güzel başlangıç, devam et!', mot2: 'Yarıyı geçtin, harika gidiyorsun.', mot3: 'Az kaldı, son düzlük!', mot4: 'Bugün parladın!',
    glowTime: 'parlama zamanı!', nRoutines: 'rutin', hello: 'Selam', body: 'Vücut', bodySub: 'Kilo ve ölçüler', doneTotal: 'tamamlanan', workoutsTotal: 'antrenman', activeDays: 'aktif gün', last30: 'son 30 gün', editProfile: 'Profili düzenle', demoBadge: 'Deneme modu', general: 'Genel', dataSec: 'Veriler', account: 'Hesap', loadPlan: 'Plan yükle', loadPlanSub: 'JSON veya Claude çıktısı', shareRoutines: 'Rutinleri paylaş', shareRoutinesSub: 'Arkadaşına şablon', backup: 'Yedek al', backupSub: 'Tüm verilerin', goalsHeight: 'Hedefler ve boy', noBodyYet: 'Henüz ölçü yok. İlk ölçünü ekle.', measureNow: 'Ölçü ekle', notifStatusOn: 'Açık', notifStatusOff: 'Kapalı', welcomeName: 'Hoş geldin, {n}', welcomeNo: 'Hoş geldin', todayPlan: 'Bugün {n} işin var', monthSum: '<b>{d}</b> tam gün · ortalama <b>%{p}</b>', tapDay: 'Bir güne dokun, o günü aç', glowHead: 'Bugün <span class="mg">%{p}</span><br>parladın', congrats: 'Tebrikler!', glowStart: 'Parlamaya<br><span class="mg">hazır mısın?</span>', finished: 'Bitti', doneShort: 'tamam', todayList: 'Günün listesi', dailyGlow: 'Günün notu', streakLabel: 'gün seri', dayView: 'Gün', 
    custom: 'Özel', all: 'Tümü', showAll: 'Tümünü göster', anytime: 'Gün içinde', doneOf: 'tamamlandı', addRoutine: 'Rutin ekle', showMonth: 'Ayı göster', showWeek: 'Haftayı göster', goToday: 'Bugüne dön', amount: 'Miktar', target: 'Hedef',
    // Antrenman
    program: 'Program', calendar: 'Takvim', history: 'Geçmiş', exercises: 'Hareketler', records: 'Rekorlar',
    weeklyProgram: 'Haftalık program', newWorkout: 'Yeni antrenman', workoutName: 'Antrenman adı', noWorkouts: 'Henüz antrenman yok. Haftalık programını oluştur.',
    addExercise: 'Hareket ekle', exercise: 'Hareket', exerciseName: 'Hareket adı', muscle: 'Kas grubu', type: 'Tür',
    typeReps: 'Tekrar', typeTime: 'Süre', sets: 'Set', reps: 'Tekrar', weight: 'Ağırlık', rest: 'Dinlenme', duration: 'Süre',
    kg: 'kg', sec: 'sn', min: 'dk', restSec: 'Dinlenme (sn)', durationSec: 'Süre (sn)',
    lastTime: 'Geçen sefer', set: 'Set', finish: 'Bitir', finishWorkout: 'Antrenmanı bitir', discardWorkout: 'Antrenmanı iptal et',
    confirmDiscard: 'Antrenman kaydedilmeden silinsin mi?', confirmFinishEmpty: 'Hiç set işaretlenmedi. Yine de bitirilsin mi?',
    restTimer: 'Dinlenme', skip: 'Geç', addSet: 'Set ekle', removeSet: 'Set sil', skipExercise: 'Hareketi atla', next: 'Sonraki', prev: 'Önceki',
    summary: 'Özet', totalTime: 'Toplam süre', volume: 'Hacim', setsDone: 'Tamamlanan set', newPRs: 'Yeni rekorlar', difficulty: 'Zorluk (1-10)',
    workoutSaved: 'Antrenman kaydedildi', emptyWorkout: 'Boş antrenman başlat', noSessions: 'Henüz kayıtlı antrenman yok.',
    bestWeight: 'En yüksek ağırlık', est1rm: 'Tahmini 1RM', progressFor: 'Gelişim', pickExercise: 'Hareket seç', search: 'Ara',
    newExercise: 'Yeni hareket', library: 'Hareket kütüphanesi', trainingDays: 'Antrenman günleri', evenWeeks: 'Çift haftalarda farklı günler', next7days: 'Önümüzdeki 7 gün', evenWeeksDays: 'Çift haftaların günleri', evenWeeksShort: 'çift hafta', evenWeeksHint: 'Programın 2., 4., 6. haftalarında bu günler geçerli olur.', moveUp: 'Yukarı', moveDown: 'Aşağı',
    thisMonth: 'Bu ay', workoutsCount: 'antrenman', viewSession: 'Antrenman detayı',
    // İlerleme
    last4weeks: 'Son 4 hafta', streak: 'Seri', streakDays: 'gün', thisWeek: 'Bu hafta', completion: 'Tamamlanma',
    // Profil
    profile: 'Profil', measurements: 'Ölçüler', addMeasurement: 'Ölçü ekle', bodyFat: 'Yağ oranı (%)', height: 'Boy (cm)',
    m_weight: 'Kilo', m_bodyFat: 'Yağ %', m_waist: 'Bel', m_hip: 'Kalça', m_chest: 'Göğüs', m_arm: 'Kol', m_thigh: 'Bacak', m_neck: 'Boyun',
    goals: 'Hedefler', goal: 'Hedef', toGoal: 'hedefe', start: 'Başlangıç', change30: 'Son 30 gün', changeAll: 'Başlangıçtan beri',
    trackedMeasures: 'Takip edilen ölçüler', noMeasurements: 'Henüz ölçü yok.', date: 'Tarih', measureReminder: 'Ölçüm hatırlatıcısı',
    settings: 'Ayarlar', name: 'Adın', language: 'Dil', timezone: 'Saat dilimi', notifications: 'Bildirimler',
    enableNotifications: 'Bildirimleri aç', testNotification: 'Test bildirimi gönder', notifOn: 'Bildirimler açık', notifUnsupported: 'Bu tarayıcı bildirimleri desteklemiyor.',
    notifNeedServer: 'Hatırlatıcı bildirimleri hesap açıldıktan sonra (Supabase bağlanınca) çalışır.',
    iosInstall: 'iPhone\'da bildirim için: Safari\'de Paylaş düğmesine dokun → "Ana Ekrana Ekle" → uygulamayı ana ekrandan aç.',
    importExport: 'İçe / dışa aktar', importTitle: 'İçe aktar', exportAll: 'Tümünü dışa aktar (yedek)', exportSection: 'Rutinlerimi şablon olarak paylaş',
    importHint: 'Excel şablonunu doldurup seç, Claude\'un verdiği kodu (GU1. ile başlar) yapıştır ya da .json dosyası seç.', chooseFile: 'Dosya seç (Excel, CSV, JSON)', pasteHere: 'Kodu ya da JSON metnini buraya yapıştır', downloadXlsx: 'Excel şablonunu indir',
    importModeUpdate: 'Aynı isimlileri güncelle, yenileri ekle', tagUpdate: 'güncellenecek', tagNew: 'yeni', importModeAdd: 'Hepsini yeni olarak ekle', importModeReplace: 'İlgili bölümleri değiştir', preview: 'Önizle', importNow: 'Yükle', importDone: 'İçe aktarıldı',
    importInvalid: 'Dosya okunamadı. Geçerli bir GlowUp JSON\'u olmalı.', willImport: 'Yüklenecekler',
    signOut: 'Çıkış yap', demoMode: 'Deneme modu: veriler sadece bu cihazda saklanır.', resetDemo: 'Tüm verileri sil', confirmReset: 'Bu cihazdaki tüm veriler silinsin mi?',
    addSample: 'Örnek planı yükle', addSampleAsk: 'Örnek rutinler ve antrenmanlar planına eklensin mi? Kendi rutinlerin ve kayıtların değişmez.', addSampleOk: 'Ekle', sampleAdded: 'Örnek plan eklendi', sampleExists: 'Örnek plan zaten ekli',
    loadSample: 'Örnek verileri yükle', welcome: 'GlowUp\'a hoş geldin', welcomeText: 'Kendi glow up rutinlerini kur, hatırlatıcılarla takip et.', getStarted: 'Başla',
    email: 'E-posta', password: 'Şifre', signIn: 'Giriş yap', signUp: 'Kayıt ol', haveAccount: 'Hesabın var mı? Giriş yap', noAccount: 'Hesabın yok mu? Kayıt ol',
    editSection: 'Bölümü düzenle', newSection: 'Yeni bölüm', newSectionHint: 'Kendi rutin grubunu oluştur: adını, rengini, ikonunu seç', sectionName: 'Bölüm adı', sectionNamePh: 'ör. Saç bakımı, Meditasyon', color: 'Renk', iconLabel: 'İkon', deleteSection: 'Bölümü sil', deleteSectionConfirm: 'Bu bölüm silinsin mi?', deleteSectionConfirmN: 'Bölüm ve içindeki {n} rutin silinsin mi?', rows_custom: 'Adımlar', n_custom: 'adım', notifTestFail: 'Test bildirimi gönderilemedi.', errLogin: 'Kullanıcı adı, e-posta ya da şifre hatalı.', errUsername: 'Bu kullanıcı adı alınmış, başka bir tane dene.', userOrEmail: 'Kullanıcı adı veya e-posta', userOrEmailPh: 'kullanıcı adın', errExists: 'Bu e-postayla zaten bir hesap var. Giriş yap.', errConfirm: 'E-postanı henüz onaylamadın. Gelen kutundaki linke tıkla.', errPassword: 'Şifre en az 6 karakter olmalı.', errRate: 'Çok fazla deneme oldu, birkaç dakika sonra tekrar dene.', checkEmail: 'E-postana gelen doğrulama linkine tıkla, sonra giriş yap.', syncing: 'Eşitleniyor…', offline: 'Çevrimdışı',
    // REP özellikleri
    wlL1: 'Kendi', wlL2: 'ritmini', wlL3: 'bulmaya', wlQ: 'hazır mısın?', wlPlan: 'Planla', wlTrack: 'Takip et', wlGlow: 'Parla', username: 'Kullanıcı adı', wlNamePh: 'Sana nasıl hitap edelim?', wlSample: 'Örnek planla başla',
    workoutsTab: 'Antrenmanlar', openYoutube: "YouTube'da aç", removeFromWorkout: 'Antrenmandan çıkar',
    focusMode: 'Odak', listMode: 'Liste', skipped: 'atlandı', warmup: 'Isınma', cooldown: 'Soğuma', warmupPh: 'ör. 10 dk yürüyüş + dinamik esneme', cooldownPh: 'ör. Esneme', watchVideo: 'Videoyu izle',
    stepWord: 'Adım', allSetsDone: 'Tüm setler bitti', greatJob: 'Harika iş!', undoStep: 'Geri al', stop: 'Durdur', startTimer: 'Sayacı başlat',
    weekWord: 'hafta', weekTarget: 'hedefi', completeSet: 'Seti tamamla', nextUp: 'Sıradaki',
    moveTo: 'Başka güne taşı', otherDay: 'Başka tarih', moveBtn: 'Taşı', moveBack: 'Asıl gününe geri al', removeExtra: 'Ekstrayı kaldır',
    restWarn: 'Komşu günde de kuvvet antrenmanı var. Kaslarına en az 1 gün dinlenme ver.', moved: 'Taşındı', addExtra: 'Ekstra antrenman ekle', options: 'Seçenekler',
    noProgram: 'Program yok', programDone: 'Program tamamlandı', programNotStarted: 'Henüz başlamadı', noProgramHint: 'Hafta hedeflerini takip etmek için bir program başlat',
    thisWeekWorkouts: 'bu hafta antrenman', minShort: 'dk', last8weeks: 'Son 8 hafta', programName: 'Program adı', programPh: 'Güç bloğu 1',
    weeksCount: 'Hafta sayısı', startDate: 'Başlangıç', progHint: 'Program bitince arşivle, yenisine temiz başla. Geçmiş seansların silinmez.',
    newProgram: 'Yeni program', archive: 'Arşiv', restore: 'Geri yükle', confirmNewProgram: 'Şu anki program arşivlenip antrenman listesi boşaltılacak. Devam?',
    programArchived: 'Program arşivlendi', confirmRestore: 'Arşivdeki program geri yüklensin mi? Şu anki antrenmanlar onunla değişir.',
    planned: 'Planlı', missed: 'Kaçırıldı', tapToMove: 'Güne dokun: taşı / ekle', movedFrom: 'taşındı:', extra: 'ekstra', view: 'Gör',
    videoPh: 'YouTube linki', formNote: 'Form notu', progPh: 'Haftalık: 8,8,10,10,12', weeklyTargets: 'Haftalık hedef', videoAndNote: 'Video ve not', optional: 'isteğe bağlı',
    workoutKind: 'Antrenman türü', kindStrength: 'Kuvvet', kindMobility: 'Mobilite', kindCardio: 'Kardiyo', remindWhen: 'Hatırlatma zamanı', categoryPh: 'Kategori (ör. Vertical Pull)', warmupSets: 'Isınma seti', warmupSetsShort: 'ısınma seti', repsOrTime: 'Tekrar / süre', durationMin: 'Süre (dk)', workoutNamePh: 'Antrenman adı (ör. Upper Body)', pasteRows: 'Tablodan yapıştır', pasteRowsHint: 'Excel ya da Google E-Tablolar\'dan satırları kopyalayıp yapıştır. Sütun sırası: Kategori, Hareket, Isınma seti, Set, Dinlenme, RIR, Tekrar. Her satır bir hareket.', editTable: 'Tablo olarak düzenle', iDidIt: 'Yaptım', doneToday: 'Bugün yapıldı', noMoves: 'Henüz hareket yok.', addMove: 'Hareket ekle', moveName: 'Hareket adı', moveNamePh: 'Alın düzleştirme', removeMove: 'Hareketi çıkar', routineSettings: 'Rutin ayarları', routineVideo: 'Rutin videosu (isteğe bağlı)', onTime: 'Tam saatinde', minBefore: '{n} dk önce', progEditorHint: 'Haftalık hedef yazarsan, programın o haftasındaki tekrar otomatik gelir.',
    type_full: 'Tam', type_partial: 'Kısmi', type_short: 'Kısa',
  },
  en: {
    appName: 'GlowUp',
    tabToday: 'Today', tabSections: 'Routines', tabWorkout: 'Workout', tabProgress: 'Progress', tabProfile: 'Profile',
    today: 'Today', yesterday: 'Yesterday', tomorrow: 'Tomorrow',
    dayDone: 'done', nothingToday: 'Nothing planned for this day.',
    restDay: 'Rest day', startWorkout: 'Start workout', resumeWorkout: 'Resume workout',
    workoutDoneToday: 'Today\'s workout is done',
    add: 'Add', save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', back: 'Back', close: 'Close', done: 'Done',
    confirmDelete: 'Delete this?', saved: 'Saved', deleted: 'Deleted',
    title: 'Name', notes: 'Notes', days: 'Days', times: 'Times', addTime: 'Add time', remind: 'Reminder', active: 'Active',
    everyDay: 'Every day', noTime: 'No time', newRoutine: 'New routine', routines: 'routines', noRoutines: 'No routines yet.',
    addRow: 'Add row', inactive: 'Inactive',
    sec_face_yoga: 'Face Yoga', sec_skincare: 'Skincare', sec_supplement: 'Supplements', sec_skill: 'New Skill', sec_workout: 'Workout',
    rows_face_yoga: 'Exercises', rows_skincare: 'Steps', n_face_yoga: 'exercises', n_skincare: 'steps', n_moves: 'exercises',
    col_exercise: 'Exercise', col_duration: 'Duration', col_step: 'Step / product', col_note: 'Note',
    f_dose: 'Dose', f_usage: 'How to take', f_target: 'Daily goal', f_unit: 'Unit',
    ph_dose: '1 capsule / 1000 IU', ph_usage: 'With breakfast', ph_unit: 'min, pages, words…',
    morning: 'Morning', noon: 'Afternoon', evening: 'Evening', night: 'Night',
    hiMorning: 'Good morning', hiDay: 'Good afternoon', hiEvening: 'Good evening', hiNight: 'Good night',
    glowScore: 'Glow score', upNext: 'Up next', iDidIt: 'Done', allDoneTitle: 'You glowed today!', allDoneText: 'Every routine is complete.',
    mot0: 'Small steps, big glow. Let\'s go!', mot1: 'Great start, keep going!', mot2: 'Past halfway, you\'re doing great.', mot3: 'Almost there, final stretch!', mot4: 'You glowed today!',
    glowTime: 'glow time!', nRoutines: 'routines', hello: 'Hi', body: 'Body', bodySub: 'Weight and measurements', doneTotal: 'completed', workoutsTotal: 'workouts', activeDays: 'active days', last30: 'last 30 days', editProfile: 'Edit profile', demoBadge: 'Demo mode', general: 'General', dataSec: 'Data', account: 'Account', loadPlan: 'Load a plan', loadPlanSub: 'JSON or Claude output', shareRoutines: 'Share routines', shareRoutinesSub: 'Template for a friend', backup: 'Back up', backupSub: 'All your data', goalsHeight: 'Goals and height', noBodyYet: 'No measurements yet. Add your first.', measureNow: 'Add measurement', notifStatusOn: 'On', notifStatusOff: 'Off', welcomeName: 'Welcome back, {n}', welcomeNo: 'Welcome back', todayPlan: '{n} things on today', monthSum: '<b>{d}</b> perfect days · avg <b>{p}%</b>', tapDay: 'Tap a day to open it', glowHead: 'You are <span class="mg">{p}%</span><br>aglow today', congrats: 'Congrats!', glowStart: 'Ready to<br><span class="mg">glow?</span>', finished: 'Done', doneShort: 'done', todayList: 'Today\'s list', dailyGlow: 'Note of the day', streakLabel: 'day streak', dayView: 'Day',
    custom: 'Custom', all: 'All', showAll: 'Show all', anytime: 'Anytime', doneOf: 'done', addRoutine: 'Add routine', showMonth: 'Show month', showWeek: 'Show week', goToday: 'Back to today', amount: 'Amount', target: 'Goal',
    program: 'Program', calendar: 'Calendar', history: 'History', exercises: 'Exercises', records: 'Records',
    weeklyProgram: 'Weekly program', newWorkout: 'New workout', workoutName: 'Workout name', noWorkouts: 'No workouts yet. Build your weekly program.',
    addExercise: 'Add exercise', exercise: 'Exercise', exerciseName: 'Exercise name', muscle: 'Muscle group', type: 'Type',
    typeReps: 'Reps', typeTime: 'Time', sets: 'Sets', reps: 'Reps', weight: 'Weight', rest: 'Rest', duration: 'Duration',
    kg: 'kg', sec: 's', min: 'min', restSec: 'Rest (s)', durationSec: 'Duration (s)',
    lastTime: 'Last time', set: 'Set', finish: 'Finish', finishWorkout: 'Finish workout', discardWorkout: 'Discard workout',
    confirmDiscard: 'Discard this workout without saving?', confirmFinishEmpty: 'No sets checked. Finish anyway?',
    restTimer: 'Rest', skip: 'Skip', addSet: 'Add set', removeSet: 'Remove set', skipExercise: 'Skip exercise', next: 'Next', prev: 'Previous',
    summary: 'Summary', totalTime: 'Total time', volume: 'Volume', setsDone: 'Sets done', newPRs: 'New records', difficulty: 'Difficulty (1-10)',
    workoutSaved: 'Workout saved', emptyWorkout: 'Start empty workout', noSessions: 'No workouts logged yet.',
    bestWeight: 'Best weight', est1rm: 'Est. 1RM', progressFor: 'Progress', pickExercise: 'Pick exercise', search: 'Search',
    newExercise: 'New exercise', library: 'Exercise library', trainingDays: 'Training days', evenWeeks: 'Different days in even weeks', next7days: 'Next 7 days', evenWeeksDays: 'Days in even weeks', evenWeeksShort: 'even weeks', evenWeeksHint: 'Used in weeks 2, 4, 6… of your program.', moveUp: 'Up', moveDown: 'Down',
    thisMonth: 'This month', workoutsCount: 'workouts', viewSession: 'Workout details',
    last4weeks: 'Last 4 weeks', streak: 'Streak', streakDays: 'days', thisWeek: 'This week', completion: 'Completion',
    profile: 'Profile', measurements: 'Measurements', addMeasurement: 'Add measurement', bodyFat: 'Body fat (%)', height: 'Height (cm)',
    m_weight: 'Weight', m_bodyFat: 'Body fat %', m_waist: 'Waist', m_hip: 'Hips', m_chest: 'Chest', m_arm: 'Arm', m_thigh: 'Thigh', m_neck: 'Neck',
    goals: 'Goals', goal: 'Goal', toGoal: 'to goal', start: 'Start', change30: 'Last 30 days', changeAll: 'Since start',
    trackedMeasures: 'Tracked measurements', noMeasurements: 'No measurements yet.', date: 'Date', measureReminder: 'Measurement reminder',
    settings: 'Settings', name: 'Your name', language: 'Language', timezone: 'Time zone', notifications: 'Notifications',
    enableNotifications: 'Enable notifications', testNotification: 'Send test notification', notifOn: 'Notifications on', notifUnsupported: 'This browser does not support notifications.',
    notifNeedServer: 'Reminder notifications work once accounts are set up (Supabase connected).',
    iosInstall: 'For notifications on iPhone: tap Share in Safari → "Add to Home Screen" → open the app from your home screen.',
    importExport: 'Import / export', importTitle: 'Import', exportAll: 'Export everything (backup)', exportSection: 'Share my routines as a template',
    importHint: 'Fill in the Excel template and pick it, paste the code Claude gave you (starts with GU1.), or pick a .json file.', chooseFile: 'Choose file (Excel, CSV, JSON)', pasteHere: 'Paste the code or JSON here', downloadXlsx: 'Download Excel template',
    importModeUpdate: 'Update same-named, add new ones', tagUpdate: 'will update', tagNew: 'new', importModeAdd: 'Add all as new', importModeReplace: 'Replace matching sections', preview: 'Preview', importNow: 'Import', importDone: 'Imported',
    importInvalid: 'Could not read the file. It must be a valid GlowUp JSON.', willImport: 'Will import',
    signOut: 'Sign out', demoMode: 'Demo mode: data is stored on this device only.', resetDemo: 'Delete all data', confirmReset: 'Delete all data on this device?',
    addSample: 'Load sample plan', addSampleAsk: 'Add the sample routines and workouts to your plan? Your own routines and history stay as they are.', addSampleOk: 'Add', sampleAdded: 'Sample plan added', sampleExists: 'Sample plan is already added',
    loadSample: 'Load sample data', welcome: 'Welcome to GlowUp', welcomeText: 'Build your glow-up routines and track them with reminders.', getStarted: 'Get started',
    email: 'Email', password: 'Password', signIn: 'Sign in', signUp: 'Sign up', haveAccount: 'Have an account? Sign in', noAccount: 'No account? Sign up',
    editSection: 'Edit section', newSection: 'New section', newSectionHint: 'Create your own routine group: pick a name, colour and icon', sectionName: 'Section name', sectionNamePh: 'e.g. Hair care, Meditation', color: 'Colour', iconLabel: 'Icon', deleteSection: 'Delete section', deleteSectionConfirm: 'Delete this section?', deleteSectionConfirmN: 'Delete the section and its {n} routines?', rows_custom: 'Steps', n_custom: 'steps', notifTestFail: 'Could not send the test notification.', errLogin: 'Wrong username, email or password.', errUsername: 'This username is taken, try another one.', userOrEmail: 'Username or email', userOrEmailPh: 'your username', errExists: 'An account with this email already exists. Sign in.', errConfirm: 'You have not confirmed your email yet. Click the link in your inbox.', errPassword: 'Password must be at least 6 characters.', errRate: 'Too many attempts, try again in a few minutes.', checkEmail: 'Click the confirmation link in your email, then sign in.', syncing: 'Syncing…', offline: 'Offline',
    // REP features
    wlL1: 'Ready to', wlL2: 'find your', wlL3: 'rhythm?', wlQ: 'your pace, your glow', wlPlan: 'Plan', wlTrack: 'Track', wlGlow: 'Glow', username: 'Username', wlNamePh: 'What should we call you?', wlSample: 'Start with a sample plan',
    workoutsTab: 'Workouts', openYoutube: 'Open in YouTube', removeFromWorkout: 'Remove from workout',
    focusMode: 'Focus', listMode: 'List', skipped: 'skipped', warmup: 'Warm-up', cooldown: 'Cool-down', warmupPh: 'e.g. 10 min walk + dynamic stretches', cooldownPh: 'e.g. Stretching', watchVideo: 'Watch video',
    stepWord: 'Step', allSetsDone: 'All sets done', greatJob: 'Great job!', undoStep: 'Undo', stop: 'Stop', startTimer: 'Start timer',
    weekWord: 'week', weekTarget: 'target', completeSet: 'Complete set', nextUp: 'Next up',
    moveTo: 'Move to another day', otherDay: 'Other date', moveBtn: 'Move', moveBack: 'Back to its own day', removeExtra: 'Remove extra',
    restWarn: 'There is strength training on a neighbouring day too. Give your muscles at least 1 rest day.', moved: 'Moved', addExtra: 'Add extra workout', options: 'Options',
    noProgram: 'No program', programDone: 'Program complete', programNotStarted: 'Not started yet', noProgramHint: 'Start a program to track weekly targets',
    thisWeekWorkouts: 'workouts this week', minShort: 'min', last8weeks: 'Last 8 weeks', programName: 'Program name', programPh: 'Strength block 1',
    weeksCount: 'Weeks', startDate: 'Start', progHint: 'Archive it when done and start fresh. Past sessions are kept.',
    newProgram: 'New program', archive: 'Archive', restore: 'Restore', confirmNewProgram: 'The current program will be archived and the workout list cleared. Continue?',
    programArchived: 'Program archived', confirmRestore: 'Restore this program? It replaces your current workouts.',
    planned: 'Planned', missed: 'Missed', tapToMove: 'Tap a day: move / add', movedFrom: 'moved from', extra: 'extra', view: 'View',
    videoPh: 'YouTube link', formNote: 'Form note', progPh: 'Weekly: 8,8,10,10,12', weeklyTargets: 'Weekly target', videoAndNote: 'Video & note', optional: 'optional',
    workoutKind: 'Workout type', kindStrength: 'Strength', kindMobility: 'Mobility', kindCardio: 'Cardio', remindWhen: 'Remind me', categoryPh: 'Category (e.g. Vertical Pull)', warmupSets: 'Warm-up sets', warmupSetsShort: 'warm-up sets', repsOrTime: 'Reps / time', durationMin: 'Duration (min)', workoutNamePh: 'Workout name (e.g. Upper Body)', pasteRows: 'Paste from sheet', pasteRowsHint: 'Copy rows from Excel or Google Sheets and paste. Column order: Category, Exercise, Warm-up sets, Sets, Rest, RIR, Reps. One exercise per row.', editTable: 'Edit as table', iDidIt: 'I did it', doneToday: 'Done today', noMoves: 'No moves yet.', addMove: 'Add move', moveName: 'Move name', moveNamePh: 'Forehead smoother', removeMove: 'Remove move', routineSettings: 'Routine settings', routineVideo: 'Routine video (optional)', onTime: 'At the time', minBefore: '{n} min before', progEditorHint: 'Add weekly targets and that week\'s reps are filled in automatically.',
    type_full: 'Full', type_partial: 'Partial', type_short: 'Short',
  },
};

export const AFFIRMATIONS = {
  tr: ['Kendine ayırdığın her dakika bir yatırım.', 'Mükemmel değil, istikrarlı ol.', 'Bugünün sen\'i, dünkünden bir adım önde.', 'Parlamak için önce kendine iyi bak.', 'Disiplin, kendine verdiğin sözü tutmaktır.', 'Su iç, nefes al, devam et.', 'Yavaş ilerlemek de ilerlemektir.', 'Bedenine teşekkür et; seni her gün taşıyor.', 'Alışkanlıklar seni, sen geleceğini şekillendirirsin.', 'Bugün kendin için bir şey yap.'],
  en: ['Every minute you give yourself is an investment.', 'Be consistent, not perfect.', 'Today\'s you is one step ahead of yesterday\'s.', 'To glow, take care of yourself first.', 'Discipline is keeping a promise to yourself.', 'Drink water, breathe, keep going.', 'Slow progress is still progress.', 'Thank your body; it carries you every day.', 'Your habits shape you, you shape your future.', 'Do one thing for yourself today.'],
};

export const DAY_SHORT = {
  tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
export const DAY_LONG = {
  tr: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
export const MONTHS = {
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
// Pazartesi ile başlayan görüntüleme sırası (getDay: 0 = Pazar)
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

let lang = 'tr';
export function setLang(l) {
  lang = dict[l] ? l : 'tr';
  document.documentElement.lang = lang;
}
export function getLang() {
  return lang;
}
export function detectLang() {
  return (navigator.language || 'tr').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}
export function t(key) {
  return dict[lang][key] ?? dict.tr[key] ?? key;
}
export const dayShort = (d) => DAY_SHORT[lang][d];
export const dayLong = (d) => DAY_LONG[lang][d];
export const monthName = (m) => MONTHS[lang][m];

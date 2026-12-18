# GlowUp içe aktarma formatı (v1)

Bu dosya, Claude'un (ya da herhangi birinin) bir antrenman programını, takviye listesini veya rutini GlowUp'a yüklenebilir hale getirmesi için kullandığı formattır. Uygulamada **Profil → İçe aktar** ekranından dosya seçilir ya da metin yapıştırılır.

## Claude için talimat

Kullanıcı bir PDF, fotoğraf veya metin gönderip "bunu GlowUp'a yükle" dediğinde:

Kaynak bir **Excel/Google Sheets tablosu** ya da **ekran görüntüsü/fotoğraf** olabilir (ör. bir koçun gönderdiği program tablosu). Tablolarda genelde bir sayfa ya da sütun grubu = bir antrenman günüdür; satırlar hareketlerdir. "3x8-10", "4 x 6" gibi yazımları `sets` ve `reps` olarak ayır; "Hafta 1 … Hafta 8" sütunları varsa onları `prog` alanına virgülle yaz.

1. İçeriği oku ve aşağıdaki JSON yapısına dönüştür. Sadece kaynakta yazanı kullan; saat veya gün yazmıyorsa kullanıcıya sor ya da makul varsayımı açıkça söyle.
2. Kullanıcı "değiştir" dediyse `"mode": "replace"`, "ekle" dediyse `"mode": "add"` kullan.
3. Sonucu `.json` dosyası olarak ver ve kısa, okunabilir bir özetini yaz.

## Yapı

```json
{
  "glowup": 1,
  "mode": "add",
  "program": { ... },
  "items": [ ... ],
  "workouts": [ ... ],
  "exercises": [ ... ],
  "measurements": [ ... ]
}
```

Hepsi isteğe bağlıdır; en az biri dolu olmalıdır.

- `mode`: `"add"` mevcutlara ekler. `"replace"`, dosyada geçen bölümlerin mevcut rutinlerini siler ve yenilerini yükler. `workouts` varsa tüm antrenman programı değişir; geçmiş antrenman kayıtları silinmez.

### Günler ve saatler

- `days`: `["Pzt","Çar","Cum"]`, `["Mon","Wed"]`, `[1,3,5]` (0 = Pazar, 1 = Pazartesi … 6 = Cumartesi) ya da `"all"`. Boşsa her gün.
- `times`: `["08:00","21:30"]` (24 saat). Her saat için ayrı hatırlatma ve ayrı işaretleme olur.

### items: yüz yogası, cilt bakımı, takviyeler, yeni beceri

| Alan | Açıklama |
| --- | --- |
| `section` | `face_yoga`, `skincare`, `supplement`, `skill` |
| `title` | Rutinin adı |
| `days`, `times` | Yukarıya bakın |
| `notes` | Serbest not (isteğe bağlı) |
| `remind` | Hatırlatıcı; varsayılan `true` |
| `data.rows` | `face_yoga`: `[{"name":"Alın düzleştirme","duration":"60 sn"}]`; `skincare`: `[{"name":"C vitamini serum","note":"3 damla"}]` |
| `data.dose`, `data.usage` | `supplement`: doz ve kullanım şekli |
| `data.target`, `data.unit` | `skill`: günlük hedef sayısı ve birimi (`dk`, `sayfa`, `kelime`…) |

Örnek:

```json
{ "section": "supplement", "title": "Omega-3", "days": "all", "times": ["09:00", "20:00"],
  "data": { "dose": "1 kapsül", "usage": "Yemekle" } }
```

### workouts: haftalık antrenman programı

| Alan | Açıklama |
| --- | --- |
| `name` | Antrenman adı (Push, Bacak günü…) |
| `days` | Hangi günler yapılacağı |
| `daysEven` | İsteğe bağlı: programın çift haftalarında (2, 4, 6…) `days` yerine geçecek günler. Haftadan haftaya yer değiştiren A/B antrenmanları için; `program` gerekir |
| `time` | Hatırlatma saati, örn. `"18:00"` |
| `notes` | İsteğe bağlı |
| `kind` | `"strength"` (kuvvet, varsayılan) ya da `"mobility"` (mobilite: süreli setler kendiliğinden başlar, ardışık kuvvet günü uyarısına sayılmaz) |
| `warmup`, `cooldown` | Isınma / soğuma: `{"name":"Koşu bandı","sec":300,"video":"https://…"}` ya da kısaca `"5 dk koşu bandı"` |
| `exercises` | Sıralı hareket listesi |

Her hareket:

| Alan | Açıklama |
| --- | --- |
| `name` | Hareket adı; aynı adlı hareket kütüphanede varsa ona bağlanır |
| `muscle` | Kas grubu (isteğe bağlı) |
| `type` | `"reps"` (tekrar, varsayılan) ya da `"time"` (süreli: plank, koşu) |
| `sets` | Set sayısı |
| `reps` | Tekrar ya da aralık: `"8-10"` |
| `weight` | kg (isteğe bağlı) |
| `duration` | Süreli hareketlerde saniye |
| `rest` | Setler arası dinlenme, saniye (varsayılan 90) |
| `note` | Form / teknik notu (isteğe bağlı); antrenman sırasında hareketin altında görünür |
| `video` | Form videosu linki (YouTube vb.), isteğe bağlı |
| `prog` | Program haftalarına göre hedef: `"8,8,10,10,12"` → 1. hafta 8 tekrar … 5. hafta 12. Süreli harekette saniye. Boşsa `reps`/`duration` kullanılır |

```json
{ "name": "Push", "days": ["Pzt"], "time": "18:00", "kind": "strength",
  "warmup": { "name": "Koşu bandı + omuz çevirme", "sec": 300 },
  "cooldown": "4 dk göğüs esnetme",
  "exercises": [
  { "name": "Bench Press", "muscle": "Göğüs", "sets": 4, "reps": "6-8", "weight": 60, "rest": 120,
    "prog": "6,6,7,7,8,8,6,5", "video": "https://www.youtube.com/results?search_query=bench+press+form",
    "note": "Kürek kemiklerini sık, ayaklar yerde." },
  { "name": "Plank", "type": "time", "sets": 3, "duration": 60, "rest": 45, "prog": "45,50,55,60" }
] }
```

### program: çok haftalı blok (isteğe bağlı)

`{ "name": "Güç bloğu 1", "weeks": 8, "start": "2026-12-21" }`. `start` verilmezse bu haftanın pazartesisi. Uygulama hafta numarasını başlangıç tarihinden hesaplar ve her hareketin `prog` değerinden o haftanın hedefini getirir. Program bitince Antrenman → Program kartından arşivlenip yenisine başlanır.

### Uygulamada elle düzenleme

Her şey uygulamada da değiştirilebilir: Antrenman → bir antrenmana dokun → Düzenle. Hareket ekle/çıkar, sırasını değiştir, set/tekrar/kg/dinlenme, video, form notu, haftalık hedef, ısınma/soğuma ve antrenman türü oradan ayarlanır. Takvimde bir güne ya da Bugün ekranında bir rutinin kapsülüne dokunup **Başka güne taşı** seçilebilir.

### measurements: kilo ve ölçüler

`[{ "day": "2026-12-14", "weight": 71.2, "bodyFat": 23, "waist": 80, "hip": 96, "chest": 92, "arm": 29, "thigh": 55, "neck": 33 }]` (kg, %, cm)

## Örnek dosyalar

`examples/` klasöründe hazır örnekler var.

## Yeni program yükleme yolları (Aralık 2026)

1. **Excel şablonu (kendi başına):** Uygulamada Profil > Plan yükle > "Excel şablonunu indir". Şablonu doldur, aynı ekrandan "Dosya seç" ile yükle. Önizleme çıkar, "İçe aktar" de.
   Şablonlar: `templates/glowup-sablon.xlsx` (TR), `templates/glowup-template.xlsx` (EN). Yeniden üretmek için `python3 tools/make-template.py`.
   Sayfalar: Rutinler (her adım bir satır), Antrenmanlar (her hareket bir satır; "Isınma: ..." / "Soğuma: ..." satırları), Program (ad, hafta, başlangıç).
2. **Claude'dan kod / link:** PDF, Excel ya da fotoğrafı Claude'a gönder. Claude planı JSON'a çevirip `node tools/plan-link.mjs plan.json [uygulama-adresi]` ile bir kod (GU1. ile başlar) ve link üretir.
   Kodu Plan yükle ekranındaki kutuya yapıştır, ya da linke dokun: `<uygulama-adresi>/#/import?d=GU1....` önizlemeyi doğrudan açar.
3. **JSON dosyası:** Eskisi gibi .json seçmek ya da metni yapıştırmak da çalışır.

Antrenman türleri: Kuvvet (strength), Mobilite (mobility), Kardiyo (cardio).
